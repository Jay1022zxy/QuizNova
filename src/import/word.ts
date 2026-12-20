const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

function child(element: Element | undefined, name: string) {
  return Array.from(element?.children ?? []).find(item => item.namespaceURI === wordNamespace && item.localName === name)
}

function attribute(element: Element | undefined, name = 'val') {
  return element?.getAttributeNS(wordNamespace, name) ?? undefined
}

function elements(root: Document | Element | undefined, name: string) {
  return Array.from(root?.getElementsByTagNameNS(wordNamespace, name) ?? [])
}

function inlineText(element: Element): string {
  if (element.namespaceURI === wordNamespace) {
    if (element.localName === 't') return element.textContent ?? ''
    if (element.localName === 'br' || element.localName === 'cr') return '\n'
    if (element.localName === 'tab') return ' '
  }
  return Array.from(element.children, inlineText).join('')
}

function letter(value: number): string {
  return value <= 26 ? String.fromCharCode(64 + value) : letter(Math.floor((value - 1) / 26)) + letter((value - 1) % 26 + 1)
}

export async function readWord(bytes: ArrayBuffer) {
  try {
    const { default: JSZip } = await import('jszip')
    const zip = await JSZip.loadAsync(bytes)
    async function xml(path: string) {
      const file = zip.file(path)
      return file ? new DOMParser().parseFromString(await file.async('string'), 'application/xml') : undefined
    }
    const [document, numbering, styles] = await Promise.all([
      xml('word/document.xml'), xml('word/numbering.xml'), xml('word/styles.xml'),
    ])
    const body = elements(document, 'body')[0]
    if (!body) throw new Error('Missing Word content')
    const listInstances = new Map(elements(numbering, 'num').map(element => [attribute(element, 'numId'), element]))
    const listDefinitions = new Map(elements(numbering, 'abstractNum').map(element => [attribute(element, 'abstractNumId'), element]))
    const paragraphStyles = new Map(elements(styles, 'style').map(element => [attribute(element, 'styleId'), element]))
    const counters = new Map<string, number>()

    function listPrefix(paragraph: Element, text: string) {
      const properties = child(paragraph, 'pPr')
      const style = paragraphStyles.get(attribute(child(properties, 'pStyle')))
      const list = child(properties, 'numPr') ?? child(child(style, 'pPr'), 'numPr')
      const id = attribute(child(list, 'numId'))
      if (!id || id === '0') return ''
      const level = attribute(child(list, 'ilvl')) ?? '0'
      const instance = listInstances.get(id)
      const definition = listDefinitions.get(attribute(child(instance, 'abstractNumId')))
      const override = elements(instance, 'lvlOverride').find(item => attribute(item, 'ilvl') === level)
      const spec = child(override, 'lvl') ?? elements(definition, 'lvl').find(item => attribute(item, 'ilvl') === level)
      const format = attribute(child(spec, 'numFmt'))
      if (!format || format === 'bullet' || format === 'none') return ''

      const start = Number(attribute(child(override, 'startOverride')) ?? attribute(child(spec, 'start')) ?? '1')
      const key = id + ':' + level
      const number = (counters.get(key) ?? (start - 1)) + 1
      counters.set(key, number)
      if (/^\s*(?:\d{1,4}|[A-H])[.．、)）:：]/i.test(text)) return ''
      const label = format === 'upperLetter' && number > 0 ? letter(number)
        : format === 'lowerLetter' && number > 0 ? letter(number).toLowerCase()
        : format === 'decimalZero' ? String(number).padStart(2, '0') : String(number)
      return label + '. '
    }

    function lines(element: Element): string[] {
      if (element.namespaceURI === wordNamespace && element.localName === 'p') {
        const text = inlineText(element)
        return [listPrefix(element, text) + text]
      }
      if (element.namespaceURI === wordNamespace && element.localName === 'tr') {
        const cells = Array.from(element.children, item => lines(item).join('\n').trim())
        if (/^\d+$/.test(cells[0] ?? '') && cells.length > 1) return [cells[0] + '. ' + cells.slice(1).join('\n')]
        return cells
      }
      return Array.from(element.children).flatMap(lines)
    }
    return lines(body).join('\n')
  } catch {
    throw new Error('Word 文件读取失败。请确认文件格式为 .docx 且可以正常打开。')
  }
}
