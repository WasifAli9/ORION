function inline(text, key) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={`${key}-${index}`}>{part.slice(2, -2)}</strong>
    }
    return <span key={`${key}-${index}`}>{part}</span>
  })
}

function table(lines, key) {
  const rows = lines
    .filter((line) => !/^\s*\|?\s*:?-{3,}/.test(line))
    .map((line) => line.split('|').map((cell) => cell.trim()).filter((cell, index, all) => cell || (index > 0 && index < all.length - 1)))
  if (!rows.length) return null
  const [head, ...body] = rows
  return (
    <table key={key} className="my-2 w-full border-collapse text-left text-xs">
      <thead>
        <tr>{head.map((cell) => <th key={cell} className="border-b border-current/20 px-1 py-1">{cell}</th>)}</tr>
      </thead>
      <tbody>
        {body.map((row) => (
          <tr key={row.join('|')}>
            {row.map((cell) => <td key={cell} className="border-b border-current/10 px-1 py-1">{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function ChatText({ text }) {
  const lines = String(text || '').split('\n')
  const blocks = []
  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    if (!line.trim()) {
      index += 1
      continue
    }
    if (line.trim().startsWith('|')) {
      const group = []
      while (index < lines.length && lines[index].trim().startsWith('|')) {
        group.push(lines[index])
        index += 1
      }
      blocks.push(table(group, `t-${index}`))
      continue
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items = []
      while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*]\s+/, ''))
        index += 1
      }
      blocks.push(
        <ul key={`l-${index}`} className="my-1 list-disc ps-4">
          {items.map((item) => <li key={item}>{inline(item, item)}</li>)}
        </ul>,
      )
      continue
    }
    blocks.push(<p key={`p-${index}`} className="whitespace-pre-wrap">{inline(line, `p-${index}`)}</p>)
    index += 1
  }
  return <div className="space-y-1">{blocks}</div>
}
