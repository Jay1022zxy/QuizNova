import type { Bank } from '../study/model'
import { deserializeBank } from '../study/bankFile'

export type DocumentType = Exclude<Bank['source'], 'sample'>

function fileType(file: File): DocumentType {
  const extension = file.name.split('.').at(-1)?.toLowerCase()
  if (extension === 'pdf' || extension === 'docx') return extension
  if (extension === 'json') return 'tijing'
  if (extension === 'doc') throw new Error('请在 Word 中将 .doc 文件另存为 .docx 后导入。')
  throw new Error('请选择 PDF、Word（.docx）或题境题库文件。')
}

async function readPdf(bytes: ArrayBuffer, onProgress: (text: string) => void) {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const assets = new URL('pdfjs/', document.baseURI).href
  const task = pdfjs.getDocument({
    data: bytes, cMapUrl: assets + 'cmaps/', cMapPacked: true,
    standardFontDataUrl: assets + 'standard_fonts/', wasmUrl: assets + 'wasm/',
  })

  const lines: string[] = []
  try {
    const pdf = await task.promise
    for (let index = 1; index <= pdf.numPages; index++) {
      onProgress('正在读取第 ' + index + ' / ' + pdf.numPages + ' 页…')
      const page = await pdf.getPage(index)
      const { items } = await page.getTextContent()
      let line = ''
      let previous: { baseline: number; end: number; height: number } | undefined
      for (const item of items) {
        if (!('str' in item)) continue
        const x = item.transform[4]
        const y = item.transform[5]
        const height = Math.abs(item.height) || Math.abs(item.transform[3]) || 10
        if (line && previous && Math.abs(previous.baseline - y) > Math.max(3, Math.min(previous.height, height) * 0.65)) {
          lines.push(line)
          line = ''
        }
        if (line && previous && x - previous.end > Math.max(2, height * 0.16)) line += ' '
        line += item.str
        previous = { baseline: y, end: x + item.width, height }
        if (item.hasEOL) {
          if (line.trim()) lines.push(line)
          line = ''
          previous = undefined
        }
      }
      if (line.trim()) lines.push(line)
      page.cleanup()
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'PasswordException') {
      throw new Error('请先解锁 PDF，再导入可以读取的副本。')
    }
    throw new Error('PDF 读取失败。请确认文件可以正常打开。')
  } finally {
    await task.destroy()
  }
  return lines.join('\n')
}

function inlineText(node: Node): string {
  if (node.nodeName === 'BR') return '\n'
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
  return Array.from(node.childNodes, inlineText).join('')
}

function wordLines(element: Element, depth = 0): string[] {
  if (element.matches('ol, ul')) {
    const first = Number(element.getAttribute('start') ?? '1')
    return Array.from(element.children).flatMap((item, index) => {
      const content = Array.from(item.childNodes)
        .filter(node => node.nodeName !== 'OL' && node.nodeName !== 'UL')
        .map(node => inlineText(node).trim()).filter(Boolean).join('\n')
      const label = depth ? String.fromCharCode(65 + index) + '. ' : (first + index) + '. '
      const prefix = element.matches('ol') && !/^(?:\d+[.．、)）]|[A-H][.．、)）])/.test(content) ? label : ''
      const sublists = Array.from(item.children)
        .filter(child => child.matches('ol, ul'))
        .flatMap(child => wordLines(child, depth + 1))
      return [prefix + content, ...sublists]
    })
  }
  if (element.matches('p, h1, h2, h3, h4, h5, h6')) return [inlineText(element)]
  if (element.matches('tr')) {
    const cells = Array.from(element.children, cell => wordLines(cell, depth).join('\n').trim())
    if (/^\d+$/.test(cells[0] ?? '') && cells.length > 1) return [cells[0] + '. ' + cells.slice(1).join('\n')]
    return cells
  }
  return Array.from(element.children).flatMap(child => wordLines(child, depth))
}

async function readWord(bytes: ArrayBuffer) {
  try {
    const { default: mammoth } = await import('mammoth')
    const { value } = await mammoth.convertToHtml({ arrayBuffer: bytes })
    const layout = new DOMParser().parseFromString(value, 'text/html')
    return wordLines(layout.body).join('\n')
  } catch {
    throw new Error('Word 文件读取失败。请确认文件格式为 .docx 且可以正常打开。')
  }
}

export async function readDocument(file: File, onProgress: (text: string) => void) {
  const type = fileType(file)
  if (type === 'tijing') return { type, ...deserializeBank(await file.text()) }
  const bytes = await file.arrayBuffer()
  const raw = type === 'pdf' ? await readPdf(bytes, onProgress) : await readWord(bytes)
  const text = raw.trim()
  if (!text) throw new Error('文件中没有读到文字。扫描件可以先用 OCR 转成带文字层的 PDF。')
  return { type, text, name: file.name.replace(/\.[^.]+$/, '') }
}
