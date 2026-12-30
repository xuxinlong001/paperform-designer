// 无头 Edge 冒烟测试：覆盖模板列表、设计器保存、规则面板、预览模式、新建/删除、导出/导入、重置。
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { close, click, evaluate, launchEdge, openPage, waitFor } from './cdp.mjs'

const DEMO_URL = (process.env.DEMO_URL ?? 'http://127.0.0.1:4173').replace(/\/$/, '')
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const TMP_DIR = resolve(ROOT, 'scripts/.tmp')
const DOWNLOAD_DIR = resolve(TMP_DIR, 'downloads')
const IMPORT_FILE = resolve(TMP_DIR, 'import.json')

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

function assert(condition, message) {
  if (!condition) throw new Error(`断言失败: ${message}`)
}

async function cardCount(cdp) {
  return evaluate(cdp, `document.querySelectorAll('[data-testid="template-card"]').length`)
}

async function waitCards(cdp, count, timeoutMs = 20000) {
  await waitFor(
    cdp,
    `document.querySelectorAll('[data-testid="template-card"]').length === ${count}`,
    timeoutMs,
    `模板卡片数量为 ${count}`
  )
}

async function main() {
  rmSync(TMP_DIR, { recursive: true, force: true })
  mkdirSync(DOWNLOAD_DIR, { recursive: true })

  const cdp = await launchEdge()
  try {
    // 1. 模板列表
    await openPage(cdp, `${DEMO_URL}/#/`)
    await waitCards(cdp, 3)
    assert((await cardCount(cdp)) === 3, '初始应显示 3 个模板卡片')
    console.log('PASS 1 模板列表 3 张卡片')

    // 2. 打开模板 1
    await click(cdp, '[data-testid="template-open-1"]')
    await waitFor(
      cdp,
      `!!document.querySelector('.designer-page .paper') && document.querySelectorAll('[data-testid^="designer-el-"]').length > 0`,
      30000,
      '设计器画布渲染'
    )
    const titleText = await evaluate(cdp, `document.body.innerText`)
    assert(titleText.includes('员工入职登记表'), '设计器标题应包含“员工入职登记表”')
    console.log('PASS 2 模板 1 打开且标题正确')

    // 3. 保存 → v2 → 刷新仍是 v2
    await click(cdp, '[data-testid="header-save"]')
    await waitFor(
      cdp,
      `(document.querySelector('[data-testid="header-version"]')?.textContent || '').trim() === 'v2'`,
      15000,
      '版本标签为 v2'
    )
    await cdp.send('Page.reload')
    await waitFor(cdp, `!!document.querySelector('.designer-page .paper')`, 30000, '刷新后画布渲染')
    await waitFor(
      cdp,
      `(document.querySelector('[data-testid="header-version"]')?.textContent || '').trim() === 'v2'`,
      15000,
      '刷新后版本仍为 v2'
    )
    console.log('PASS 3 保存后版本 v2 且刷新后保持')

    // 3b. 版本冲突：保存失败时触发 error 事件，且不覆盖存储中的较新版本
    await evaluate(
      cdp,
      `(() => {
        const raw = localStorage.getItem('paperform-designer:db:v1')
        const db = JSON.parse(raw)
        db.templates['1'].templateVersion = 99
        localStorage.setItem('paperform-designer:db:v1', JSON.stringify(db))
        return true
      })()`
    )
    await click(cdp, '[data-testid="header-save"]')
    await waitFor(
      cdp,
      `(document.querySelector('[data-last-error]')?.getAttribute('data-last-error') || '').includes('版本冲突')`,
      15000,
      '保存冲突触发 error 事件'
    )
    const versionAfterConflict = await evaluate(
      cdp,
      `(document.querySelector('[data-testid="header-version"]')?.textContent || '').trim()`
    )
    assert(versionAfterConflict === 'v2', '冲突后本地版本仍为 v2')
    await evaluate(
      cdp,
      `(() => {
        const raw = localStorage.getItem('paperform-designer:db:v1')
        const db = JSON.parse(raw)
        db.templates['1'].templateVersion = 2
        localStorage.setItem('paperform-designer:db:v1', JSON.stringify(db))
        return true
      })()`
    )
    await cdp.send('Page.reload')
    await waitFor(cdp, `!!document.querySelector('.designer-page .paper')`, 30000, '冲突恢复后画布渲染')
    await waitFor(
      cdp,
      `(document.querySelector('[data-testid="header-version"]')?.textContent || '').trim() === 'v2'`,
      15000,
      '冲突恢复后版本 v2'
    )
    console.log('PASS 3b 保存冲突触发 error 事件且不覆盖版本')

    // 4. 规则面板
    await click(cdp, '[data-testid="prop-tab-rules"]')
    await waitFor(cdp, `!!document.querySelector('[data-testid="rules-panel"]')`, 15000, '规则面板')
    console.log('PASS 4 规则面板可见')

    // 5. 预览与书写模式
    await click(cdp, '[data-testid="header-preview"]')
    await waitFor(cdp, `!!document.querySelector('[data-testid="preview-panel"]')`, 15000, '预览面板')
    await click(cdp, '[data-testid="preview-mode-edit"]')
    await waitFor(
      cdp,
      `!!document.querySelector('[data-testid="preview-body"] input')`,
      15000,
      '书写模式输入框'
    )
    const edited = await evaluate(
      cdp,
      `(() => {
        const inputs = Array.from(document.querySelectorAll('[data-testid="preview-body"] input'))
        const visible = inputs.find((el) => {
          const r = el.getBoundingClientRect()
          const type = (el.getAttribute('type') || 'text').toLowerCase()
          return r.width > 0 && r.height > 0 && el.offsetParent !== null && ['text', 'search', 'email', 'tel', 'url', 'number', 'date'].includes(type)
        })
        if (!visible) return false
        visible.focus()
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
        setter.call(visible, 'smoke-edit')
        visible.dispatchEvent(new Event('input', { bubbles: true }))
        visible.dispatchEvent(new Event('change', { bubbles: true }))
        return visible.value
      })()`
    )
    assert(edited === 'smoke-edit', '书写模式输入应更新为 smoke-edit')
    await waitFor(
      cdp,
      `(() => {
        const inputs = Array.from(document.querySelectorAll('[data-testid="preview-body"] input'))
        return inputs.some((el) => el.value === 'smoke-edit')
      })()`,
      5000,
      '输入值已生效'
    )
    await click(cdp, '[data-testid="preview-reset"]')
    await waitFor(
      cdp,
      `(() => {
        const inputs = Array.from(document.querySelectorAll('[data-testid="preview-body"] input'))
        return !inputs.some((el) => el.value === 'smoke-edit')
      })()`,
      5000,
      '重置后输入值恢复'
    )
    await click(cdp, '[data-testid="preview-close"]')
    await waitFor(cdp, `!document.querySelector('[data-testid="preview-panel"]')`, 5000, '预览面板关闭')
    const dirtyAfterPreview = await evaluate(
      cdp,
      `!!document.querySelector('[data-testid="header-dirty"]')`
    )
    assert(!dirtyAfterPreview, '关闭预览后不应出现未保存标记')
    console.log('PASS 5 预览书写模式/重置/关闭不污染模板')

    // 6. 新建模板
    await evaluate(cdp, `location.hash = '#/'`)
    await waitCards(cdp, 3)
    await click(cdp, '[data-testid="new-template"]')
    await waitFor(cdp, `!!document.querySelector('[data-testid="new-template-name"]')`, 5000, '新建弹层')
    await evaluate(
      cdp,
      `(() => {
        const nameInput = document.querySelector('[data-testid="new-template-name"]')
        const nameSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
        nameSetter.call(nameInput, '冒烟模板')
        nameInput.dispatchEvent(new Event('input', { bubbles: true }))
        const select = document.querySelector('[data-testid="new-template-category"]')
        select.value = '1'
        select.dispatchEvent(new Event('change', { bubbles: true }))
        return true
      })()`
    )
    await click(cdp, '[data-testid="new-template-submit"]')
    await waitFor(
      cdp,
      `!!document.querySelector('.designer-page .paper') && document.body.innerText.includes('冒烟模板')`,
      30000,
      '新建模板进入设计器'
    )
    console.log('PASS 6 新建模板并进入设计器')

    // 7. 删除模板 4
    await evaluate(cdp, `location.hash = '#/'`)
    await waitCards(cdp, 4)
    await evaluate(cdp, `window.confirm = () => true`)
    await click(cdp, '[data-testid="template-delete-4"]')
    await waitFor(
      cdp,
      `document.querySelectorAll('[data-testid="template-card"]').length === 3`,
      15000,
      '删除后卡片回到 3'
    )
    console.log('PASS 7 删除模板后卡片回到 3')

    // 8. 导出 JSON
    await cdp.send('Browser.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: DOWNLOAD_DIR
    })
    await click(cdp, '[data-testid="template-export-1"]')
    const deadline = Date.now() + 15000
    let exported = null
    while (Date.now() < deadline) {
      const files = readdirSync(DOWNLOAD_DIR).filter((f) => f.endsWith('.json'))
      if (files.length > 0) {
        const content = readFileSync(resolve(DOWNLOAD_DIR, files[0]), 'utf8')
        try {
          const parsed = JSON.parse(content)
          if (Array.isArray(parsed.elements)) {
            exported = parsed
            break
          }
        } catch {
          /* 等待写入完成 */
        }
      }
      await sleep(200)
    }
    assert(exported !== null, '导出文件应包含 elements 数组')
    console.log('PASS 8 导出 JSON 可解析')

    // 9. 导入 JSON（先验证非法 JSON 被拒绝）
    const INVALID_IMPORT_FILE = resolve(TMP_DIR, 'import-invalid.json')
    writeFileSync(
      INVALID_IMPORT_FILE,
      JSON.stringify({ templateJson: { elements: 'x', fields: [] } }),
      'utf8'
    )
    const findImportInput = async () => {
      const dom = await cdp.send('DOM.getDocument', { depth: -1 })
      const found = await cdp.send('DOM.querySelector', {
        nodeId: dom.root.nodeId,
        selector: 'input[data-testid="template-import-input"]'
      })
      if (!found.nodeId) throw new Error('未找到导入文件输入框')
      return found.nodeId
    }
    await cdp.send('DOM.setFileInputFiles', {
      nodeId: await findImportInput(),
      files: [INVALID_IMPORT_FILE]
    })
    await waitFor(
      cdp,
      `Array.from(document.querySelectorAll('.el-message')).some((el) => (el.textContent || '').includes('JSON 格式无效'))`,
      10000,
      '非法 JSON 导入提示'
    )
    assert((await cardCount(cdp)) === 3, '非法 JSON 不应新增模板')
    const a4Page = {
      widthMm: 210,
      heightMm: 297,
      paperSize: 'A4',
      orientation: 'portrait',
      margins: { top: 15, right: 15, bottom: 15, left: 15 },
      background: '#ffffff'
    }
    writeFileSync(
      IMPORT_FILE,
      JSON.stringify(
        {
          name: '导入模板',
          page: a4Page,
          elements: [],
          fields: {},
          logic: { rules: [] }
        },
        null,
        2
      ),
      'utf8'
    )
    await cdp.send('DOM.setFileInputFiles', {
      nodeId: await findImportInput(),
      files: [IMPORT_FILE]
    })
    // 导入成功后演示应用自动跳转到设计器页
    await waitFor(cdp, `location.hash.startsWith('#/designer/')`, 20000, '导入后跳转设计器')
    await waitFor(
      cdp,
      `!!document.querySelector('.designer-page .paper') && document.body.innerText.includes('导入模板')`,
      30000,
      '导入模板在设计器打开'
    )
    await evaluate(cdp, `location.hash = '#/'`)
    await waitFor(
      cdp,
      `document.querySelectorAll('[data-testid="template-card"]').length === 4 && document.body.innerText.includes('导入模板')`,
      20000,
      '导入后卡片为 4 且出现导入模板'
    )
    console.log('PASS 9 导入 JSON 成功')

    // 10. 重置演示数据
    await evaluate(cdp, `window.confirm = () => true`)
    await click(cdp, '[data-testid="reset-demo"]')
    await waitFor(cdp, `!!document.querySelector('[data-testid="template-card"]')`, 30000, '重置后卡片出现')
    await waitCards(cdp, 3)
    console.log('PASS 10 重置演示数据后卡片回到 3')

    // 11. 控制台错误
    const errors = cdp.errors
    assert(errors.length === 0, `控制台存在错误: ${JSON.stringify(errors)}`)
    console.log('PASS 11 无控制台错误')

    console.log('冒烟测试全部通过')
  } finally {
    await close(cdp)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
