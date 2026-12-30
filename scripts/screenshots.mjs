// 生成 README 使用的 4 张截图：模板列表、设计器、规则面板、书写模式预览。
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { close, click, launchEdge, openPage, screenshot, waitFor } from './cdp.mjs'

const DEMO_URL = (process.env.DEMO_URL ?? 'http://127.0.0.1:4173').replace(/\/$/, '')
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = resolve(ROOT, 'docs/screenshots')

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function main() {
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })
  const cdp = await launchEdge()
  try {
    await openPage(cdp, `${DEMO_URL}/#/`)
    await waitFor(cdp, `document.querySelectorAll('[data-testid="template-card"]').length === 3`, 30000)
    await sleep(500)
    await screenshot(cdp, resolve(OUT_DIR, '01-template-list.png'))
    console.log('已截图 01-template-list.png')

    await click(cdp, '[data-testid="template-open-1"]')
    await waitFor(
      cdp,
      `!!document.querySelector('.designer-page .paper') && document.querySelectorAll('[data-testid^="designer-el-"]').length > 0`,
      30000
    )
    // 先选中表格元素，再点击表格内的绑定字段，让右侧属性台展示字段属性
    const nameField = '[data-testid="designer-cell-field-onboardingForm-0-1-employeeName"]'
    await click(cdp, nameField)
    await sleep(200)
    await click(cdp, nameField)
    await waitFor(
      cdp,
      `document.querySelector('[data-testid="selected-field-code"]')?.textContent === 'employeeName'`,
      15000
    )
    await sleep(500)
    await screenshot(cdp, resolve(OUT_DIR, '02-designer.png'))
    console.log('已截图 02-designer.png')

    await click(cdp, '[data-testid="prop-tab-rules"]')
    await waitFor(cdp, `!!document.querySelector('[data-testid="rules-panel"]')`, 15000)
    await sleep(500)
    await screenshot(cdp, resolve(OUT_DIR, '03-rules.png'))
    console.log('已截图 03-rules.png')

    await click(cdp, '[data-testid="header-preview"]')
    await waitFor(cdp, `!!document.querySelector('[data-testid="preview-panel"]')`, 15000)
    await click(cdp, '[data-testid="preview-mode-edit"]')
    await sleep(400)
    await screenshot(cdp, resolve(OUT_DIR, '04-preview.png'))
    console.log('已截图 04-preview.png')

    const errors = cdp.errors
    if (errors.length > 0) {
      console.error('控制台错误:', errors)
      process.exitCode = 1
    }
  } finally {
    await close(cdp)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
