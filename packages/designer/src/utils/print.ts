function collectStyleText(): string {
  const parts: string[] = []
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules
      if (!rules) continue
      for (const rule of Array.from(rules)) parts.push(rule.cssText)
    } catch {
      // cross-origin stylesheet: skip
    }
  }
  return parts.join('\n')
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export interface PrintPageSize {
  widthMm: number
  heightMm: number
}

/** 在本地打印窗口中打印纸张 DOM，不发起任何网络请求 */
export function printPaper(paperEl: Element, page: PrintPageSize, title: string): void {
  try {
    const styles = collectStyleText()
    const win = window.open('', '_blank')
    if (!win) {
      window.print()
      return
    }
    const doc = win.document
    doc.open()
    doc.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${styles}\n@page { size: ${page.widthMm}mm ${page.heightMm}mm; margin: 0 }\nbody { margin: 0; background: #fff }\n.pf-paper { box-shadow: none; margin: 0 }</style></head><body></body></html>`
    )
    doc.close()
    const clone = paperEl.cloneNode(true) as HTMLElement
    doc.body.appendChild(clone)
    const finish = () => {
      try {
        win.focus()
        win.print()
      } catch {
        window.print()
      }
    }
    if (doc.readyState === 'complete') {
      window.setTimeout(finish, 0)
    } else {
      win.addEventListener('load', finish, { once: true })
    }
  } catch {
    window.print()
  }
}
