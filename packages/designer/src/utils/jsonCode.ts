const JSON_TOKEN =
  /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** JSON 文本高亮（输出已转义的安全 HTML，供代码块渲染） */
export function highlightJson(value: string): string {
  const escaped = escapeHtml(value)
  return escaped.replace(JSON_TOKEN, (match) => {
    let cls = 'json-number'
    if (match.startsWith('"')) cls = /:\s*$/.test(match) ? 'json-key' : 'json-string'
    else if (match === 'true' || match === 'false' || match === 'null') cls = 'json-literal'
    return `<span class="${cls}">${match}</span>`
  })
}
