export interface PdfTextItem {
  str: string
  transform: number[]
  width: number
  height: number
  hasEOL: boolean
}

interface Line {
  text: string
  y: number
}

const x = (item: PdfTextItem) => item.transform[4]
const y = (item: PdfTextItem) => item.transform[5]

function textLines(items: PdfTextItem[]): Line[] {
  const lines: Line[] = []
  let text = ''
  let baseline = 0
  let previous: { end: number; y: number; height: number } | undefined
  function endLine() {
    if (text.trim()) lines.push({ text: text.trim(), y: baseline })
    text = ''
    previous = undefined
  }
  for (const item of items) {
    const height = Math.abs(item.height) || Math.abs(item.transform[3]) || 10
    if (text && previous && Math.abs(previous.y - y(item)) > Math.max(3, Math.min(previous.height, height) * 0.65)) endLine()
    if (text && previous && x(item) - previous.end > Math.max(2, height * 0.16)) text += ' '
    if (!text) baseline = y(item)
    text += item.str
    previous = { y: y(item), end: x(item) + item.width, height }
    if (item.hasEOL) endLine()
  }
  endLine()
  return lines
}

function matchingTable(items: PdfTextItem[], bottom: number) {
  const term = items.find(item => item.str.trim() === '词条')
  if (!term) return
  const headerY = y(term)
  const heading = (text: string) => items.find(item => item.str.trim() === text && Math.abs(y(item) - headerY) <= 2)
  const answer = heading('答案')
  const explanation = heading('讲解')
  if (!answer || !explanation || x(term) >= x(answer) || x(answer) >= x(explanation)) return
  const answerX = x(answer) - 2
  const explanationX = x(explanation) - 2
  const contents = items.filter(item => y(item) < headerY - 2 && y(item) > bottom + 28 && item.str.trim())
  const starts = contents.filter(item => x(item) < answerX && /^左\s*\d+\b/.test(item.str.trim()))
    .sort((a, b) => y(b) - y(a))
  if (!starts.length) return

  const lines = textLines(items.filter(item => y(item) > headerY + 2))
  for (const [index, start] of starts.entries()) {
    const high = y(start) + 3
    const low = starts[index + 1] ? y(starts[index + 1]) + 3 : bottom + 28
    const row = contents.filter(item => y(item) <= high && y(item) > low)
    const termText = textLines(row.filter(item => x(item) < answerX)).map(line => line.text).join(' ')
    const answerText = textLines(row.filter(item => x(item) >= answerX && x(item) < explanationX)).map(line => line.text).join(' ')
    const comment = textLines(row.filter(item => x(item) >= explanationX)).map(line => line.text).join('\n')
    lines.push({ text: termText.replace(/^左\s*(\d+)\s*/, '$1. '), y: y(start) })
    if (answerText) lines.push({ text: '答案：' + answerText.replace(/^右\s*\d+\s*[·•]?\s*/, ''), y: y(start) })
    if (comment) lines.push({ text: '讲解：' + comment, y: y(start) })
  }
  return lines
}

export interface PdfPageText {
  lines: Line[]
  top: number
  bottom: number
}

export function readPageText(items: PdfTextItem[], top: number, bottom: number): PdfPageText {
  return { lines: matchingTable(items, bottom) ?? textLines(items), top, bottom }
}

export function joinPdfPages(pages: PdfPageText[]) {
  const headers = new Map<string, number>()
  for (const page of pages) {
    const margin = new Set(page.lines.filter(line => page.top - line.y <= 42).map(line => line.text))
    for (const text of margin) headers.set(text, (headers.get(text) ?? 0) + 1)
  }
  return pages.flatMap((page, index) => page.lines.filter(line => {
    if (page.top - line.y <= 42 && (headers.get(line.text) ?? 0) > 1) return false
    return !(line.y - page.bottom <= 36 && line.text === String(index + 1))
  }).map(line => line.text)).join('\n')
}
