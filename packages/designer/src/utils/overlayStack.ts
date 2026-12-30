interface OverlayEntry {
  id: symbol
  onEscape: () => void
}

const stack: OverlayEntry[] = []
let listening = false

function handleKeydown(ev: KeyboardEvent) {
  if (ev.key !== 'Escape' || stack.length === 0) return
  const top = stack[stack.length - 1]
  ev.stopPropagation()
  top.onEscape()
}

/** 注册浮层到最上层栈，Esc 仅关闭最上层浮层。返回注销函数。 */
export function pushOverlay(onEscape: () => void): () => void {
  const entry: OverlayEntry = { id: Symbol('overlay'), onEscape }
  stack.push(entry)
  if (!listening) {
    window.addEventListener('keydown', handleKeydown, true)
    listening = true
  }
  return () => {
    const index = stack.indexOf(entry)
    if (index >= 0) stack.splice(index, 1)
    if (stack.length === 0 && listening) {
      window.removeEventListener('keydown', handleKeydown, true)
      listening = false
    }
  }
}
