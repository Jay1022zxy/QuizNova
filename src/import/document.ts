import type { TextContent } from 'pdfjs-dist/types/src/display/api'
import type { Bank } from '../study/model'
import { readTijingFile } from '../study/bankFile'
import { joinPdfPages, readPageText, type PdfPageText, type PdfTextItem } from './pdfLayout'
import { readWord } from './word'

export type DocumentType = Exclude<Bank['source'], 'sample'>

function fileType(file: File): DocumentType {
  const extension = file.name.slice(file.name.lastIndexOf('.') + 1).toLowerCase()
  if (extension === 'pdf' || extension === 'docx') return extension
  if (extension === 'json') return 'tijing'
  if (extension === 'doc') throw new Error('请在 Word 中将 .doc 文件另存为 .docx 后导入。')
  throw new Error('请选择 PDF、Word（.docx）或题境题库文件。')
}

async function readPdf(bytes: ArrayBuffer, onProgress: (text: string) => void) {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const assets = new URL('pdfjs/', document.baseURI).href
  const task = pdfjs.getDocument({
    data: bytes, cMapUrl: assets + 'cmaps/', cMapPacked: true,
    standardFontDataUrl: assets + 'standard_fonts/', wasmUrl: assets + 'wasm/',
  })

  const pages: PdfPageText[] = []
  try {
    const pdf = await task.promise
    for (let index = 1; index <= pdf.numPages; index++) {
      onProgress('正在读取第 ' + index + ' / ' + pdf.numPages + ' 页…')
      const page = await pdf.getPage(index)
      // Some WebViews support stream readers without async iteration.
      const stream: ReadableStream<TextContent> = page.streamTextContent()
      const reader = stream.getReader()
      const items: PdfTextItem[] = []
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          items.push(...value.items.filter(item => 'str' in item))
        }
      } finally {
        reader.releaseLock()
      }
      pages.push(readPageText(items, page.view[3], page.view[1]))
      page.cleanup()
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'PasswordException') {
      throw new Error('请先解锁 PDF，再导入可以读取的副本。')
    }
    if (error instanceof pdfjs.InvalidPDFException) {
      throw new Error('PDF 文件无法打开，请检查文件是否完整。')
    }
    const detail = error instanceof Error ? error.message : String(error)
    throw new Error('PDF 读取失败。' + (detail ? '错误详情：' + detail : ''), { cause: error })
  } finally {
    await task.destroy()
  }
  return joinPdfPages(pages)
}

export async function readDocument(file: File, onProgress: (text: string) => void) {
  const type = fileType(file)
  if (type === 'tijing') return readTijingFile(await file.text())
  const bytes = await file.arrayBuffer()
  const raw = type === 'pdf' ? await readPdf(bytes, onProgress) : await readWord(bytes)
  const text = raw.trim()
  if (!text) throw new Error('文件中没有读到文字。扫描件可以先用 OCR 转成带文字层的 PDF。')
  return { type, text, name: file.name.replace(/\.[^.]+$/, '') }
}
