// 最小 Chrome DevTools Protocol 客户端：启动无头 Edge/Chrome，暴露页面操作辅助函数。
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, promises as fsPromises, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'

const BROWSER_CANDIDATES = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'
].filter(Boolean)

function findBrowser() {
  for (const candidate of BROWSER_CANDIDATES) {
    if (existsSync(candidate)) return candidate
  }
  throw new Error(
    '未找到 Edge/Chrome 可执行文件，请设置 EDGE_PATH 环境变量指向 msedge.exe 或 chrome.exe'
  )
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function httpJson(url, method = 'GET') {
  return fetch(url, { method }).then(async (res) => ({
    status: res.status,
    body: await res.text()
  }))
}

async function waitForDevtools(port, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const res = await httpJson(`http://127.0.0.1:${port}/json/version`)
      if (res.status === 200) return
    } catch {
      /* 尚未监听 */
    }
    await sleep(200)
  }
  throw new Error(`等待远程调试端口 ${port} 超时`)
}

async function createPageTarget(port) {
  const created = await httpJson(`http://127.0.0.1:${port}/json/new?url=about:blank`, 'PUT')
  if (created.status === 200) {
    try {
      const target = JSON.parse(created.body)
      if (target && target.webSocketDebuggerUrl) return target
    } catch {
      /* 回退到 /json/list */
    }
  }
  const list = await httpJson(`http://127.0.0.1:${port}/json/list`)
  const targets = JSON.parse(list.body)
  const page = targets.find((t) => t.type === 'page')
  if (!page) throw new Error('未找到可用的页面目标')
  return page
}

export async function launchEdge(options = {}) {
  const browserPath = options.browserPath ?? findBrowser()
  const profileDir = mkdtempSync(join(tmpdir(), 'paperform-cdp-'))
  const size = options.windowSize ?? '1440,900'
  let port = options.port ?? 9222
  let child = null

  for (let attempt = 0; attempt < 5; attempt += 1) {
    child = spawn(
      browserPath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${profileDir}`,
        `--window-size=${size}`,
        'about:blank'
      ],
      { stdio: 'ignore', windowsHide: true }
    )
    try {
      await waitForDevtools(port, 20000)
      break
    } catch (err) {
      child.kill()
      child = null
      port += 1
      if (attempt === 4) {
        rmSync(profileDir, { recursive: true, force: true })
        throw err
      }
    }
  }

  const target = await createPageTarget(port)
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true })
    ws.addEventListener('error', () => reject(new Error('CDP WebSocket 连接失败')), { once: true })
  })

  let nextId = 1
  const pending = new Map()
  const errors = []

  ws.addEventListener('message', (event) => {
    let msg
    try {
      msg = JSON.parse(event.data)
    } catch {
      return
    }
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) reject(new Error(msg.error.message || 'CDP 错误'))
      else resolve(msg.result)
      return
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const details = msg.params?.exceptionDetails
      errors.push(details?.exception?.description || details?.text || '未捕获异常')
    } else if (msg.method === 'Log.entryAdded') {
      const entry = msg.params?.entry
      // 忽略浏览器静默请求 favicon.ico 产生的 404
      if (entry && entry.level === 'error' && !String(entry.url || '').endsWith('/favicon.ico')) {
        errors.push(entry.text || 'console error')
      }
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      if (msg.params?.type === 'error') {
        const text = (msg.params.args || [])
          .map((arg) => arg.value ?? arg.description ?? '')
          .join(' ')
        errors.push(text || 'console.error')
      }
    }
  })

  const cdp = {
    port,
    browserPath,
    child,
    ws,
    profileDir,
    errors,
    send(method, params = {}) {
      const id = nextId
      nextId += 1
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        ws.send(JSON.stringify({ id, method, params }))
      })
    }
  }

  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Log.enable')
  await cdp.send('DOM.enable')
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false
  })
  return cdp
}

export async function openPage(cdp, url) {
  await cdp.send('Page.navigate', { url })
  await waitFor(cdp, 'document.readyState !== "loading"', 30000)
}

export async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true
  })
  if (result.exceptionDetails) {
    throw new Error(
      '页面脚本执行失败: ' +
        (result.exceptionDetails.exception?.description || result.exceptionDetails.text)
    )
  }
  return result.result?.value
}

export async function waitFor(cdp, expression, timeoutMs = 15000, label = expression) {
  const deadline = Date.now() + timeoutMs
  let last = null
  while (Date.now() < deadline) {
    try {
      last = await evaluate(cdp, expression)
      if (last) return last
    } catch (err) {
      last = err
    }
    await sleep(100)
  }
  throw new Error(`等待超时: ${label}`)
}

export async function click(cdp, selector) {
  const ok = await evaluate(
    cdp,
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true })()`
  )
  if (!ok) throw new Error(`未找到可点击元素: ${selector}`)
}

export async function screenshot(cdp, filePath) {
  const result = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  await fsPromises.mkdir(dirname(filePath), { recursive: true })
  await fsPromises.writeFile(filePath, Buffer.from(result.data, 'base64'))
}

export function consoleErrors(cdp) {
  return cdp.errors.slice()
}

export async function close(cdp) {
  try {
    cdp.ws.close()
  } catch {
    /* ignore */
  }
  try {
    cdp.child?.kill()
  } catch {
    /* ignore */
  }
  await sleep(200)
  try {
    rmSync(cdp.profileDir, { recursive: true, force: true })
  } catch {
    /* ignore */
  }
}
