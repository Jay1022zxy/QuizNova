import type { Choice, DraftQuestion, QuestionKind } from '../study/model'

type Field = 'body' | 'answer' | 'explanation'

interface Entry {
  number: string
  kind?: QuestionKind
  body: string[]
  answer: string[]
  explanation: string[]
  field: Field
}

const kindNames = /单项选择题|单选题|不定项选择题|多项选择题|多选题|判断题|填空题|简答题|问答题|解答题|计算题|选择题/
const numberStart = /^(?:(?:Question|Q|题目)\s*)?(?:第\s*)?(\d{1,4})\s*(?:[.．](?!\d)|[、)）:：]|题\s*[\s.．、:：]*)\s*(.*)$/i
const spacedNumber = /^(\d{1,4})\s+(\D.*)$|^(0\d{1,3})$/
const unitStart = /^Unit\s*\d+\s*[\u3400-\u9fff]+(?:\s+|(?=[A-Z])|$)(.*)$/i
const markup = /[【\[]\s*(答案解析|参考答案|正确答案|参考解答|标准答案|答案|解析|讲解|解答|详解|Answer|Explanation)\s*[】\]]\s*[:：]?|(?:答案解析|参考答案|正确答案|参考解答|标准答案|答案|解析|讲解|解答|详解|Answer|Explanation)\s*[:：]|(?:^|(?<=\s))(参考答案|正确答案|标准答案|答案|解析|讲解|详解)(?=\s|$)\s*/gi
const choices = /(^|[\s;；]|(?<=[\u3400-\u9fff]))(?:[(（]([A-H])[)）]|([A-H])\s*[.．、)）:：])\s*/gi
const answerInStem = /[（(]\s*([A-H](?:[\s、,，]*[A-H])*|√|×|正确|错误|对|错)\s*[）)]/i

function kindFor(label: string): QuestionKind {
  if (/多|不定项/.test(label)) return 'multiple'
  if (label === '判断题') return 'boolean'
  return /选择|单选/.test(label) ? 'single' : 'text'
}

function heading(line: string) {
  const title = line
    .replace(/^(?:#{1,6}\s*|[一二三四五六七八九十\d]+[、.．]\s*)/, '')
    .replace(/\s*[（(][^）)]*[）)]\s*$/, '')
    .replace(/[:：]\s*$/, '').replace(/^[【\[]|[】\]]$/g, '').trim()
  if (/^(?:(?:参考|正确|标准)?答案(?:[及与和、]?解析)?|参考解答|Answer\s*Key|Answers)$/i.test(title)) {
    return { appendix: true }
  }
  const type = title.match(new RegExp('^(' + kindNames.source + ')\\s*((?:参考|正确|标准)?答案(?:[及与和、]?解析)?)?$'))
  if (type) return { appendix: Boolean(type[2]), kind: kindFor(type[1]) }
}

function numbered(line: string, kind?: QuestionKind) {
  const match = line.match(numberStart)
  const spaced = match ? null : line.match(spacedNumber)
  const number = match?.[1] ?? spaced?.[1] ?? spaced?.[3]
  if (!number) return
  const rawStem = match?.[2] ?? spaced?.[2] ?? ''
  const stem = rawStem.match(unitStart)?.[1] ?? rawStem
  const stemType = stem.match(new RegExp('^[【\\[(（]\\s*(' + kindNames.source + ')\\s*[】\\])）]\\s*'))
  return {
    number: String(Number(number)),
    kind: stemType ? kindFor(stemType[1]) : kind,
    text: stemType ? stem.slice(stemType[0].length) : stem,
  }
}

function appendLine(entry: Entry, line: string) {
  let cursor = 0
  for (const match of line.matchAll(markup)) {
    const text = line.slice(cursor, match.index).trim()
    if (text) entry[entry.field].push(text)
    entry.field = /解析|讲解|详解|^解答|explanation/i.test(match[1] ?? match[2] ?? match[0]) ? 'explanation' : 'answer'
    cursor = match.index + match[0].length
  }
  const rest = line.slice(cursor).trim()
  if (rest) entry[entry.field].push(rest)
}

function entryFor(number: string, kind: QuestionKind | undefined): Entry {
  return { number, kind, body: [], answer: [], explanation: [], field: 'body' }
}

function compactAnswers(line: string) {
  const keyPattern = /(?:^|[\s,，;；])(\d{1,4})\s*(?:[.．、)）:：]\s*|\s+)([A-H]{1,8}|[√×✓✗]|正确|错误|对|错)(?=$|[\s,，;；。])/gi
  const matches = [...line.matchAll(keyPattern)]
  if (!matches.length || line.replace(keyPattern, '').replace(/[\s,，;；。]/g, '')) return []
  return matches.map(match => {
    const entry = entryFor(String(Number(match[1])), undefined)
    entry.answer.push(match[2])
    return entry
  })
}

function extractChoices(lines: string[]) {
  const prompt: string[] = []
  const options: Choice[] = []
  let option: Choice | undefined
  for (const line of lines) {
    const marks = [...line.matchAll(choices)]
    const prefix = line.slice(0, marks[0]?.index ?? line.length).trim()
    if (prefix) {
      if (option) option.text += '\n' + prefix
      else prompt.push(prefix)
    }
    for (const [index, mark] of marks.entries()) {
      const key = (mark[2] ?? mark[3]).toUpperCase()
      const text = line.slice(mark.index + mark[0].length, marks[index + 1]?.index).trim()
      option = { key, text }
      options.push(option)
    }
  }
  if (options.length < 2 || new Set(options.map(item => item.key)).size !== options.length) {
    return { prompt: lines.join('\n'), options: [] }
  }
  return { prompt: prompt.join('\n'), options }
}

function truthKey(value: string) {
  const annotation = value.trim().match(/^([TF])\s*[（(]\s*(?:正确|错误|对|错)\s*[）)]$/i)
  const token = annotation?.[1] ?? value.trim().replace(/^[（(【\[]|[）)】\].。]$/g, '').trim()
  if (/^(?:√|✓|✔|正确|对|是|true|t)$/i.test(token)) return 'T'
  if (/^(?:×|✗|✘|错误|错|否|false|f|x)$/i.test(token)) return 'F'
}

function choiceKeys(value: string, options: Choice[]) {
  const token = value.trim().toUpperCase()
    .replace(/^[（(【\[]\s*|\s*[）)】\]]$/g, '')
  const exact = token.match(/^[A-H](?:[\s、,，/]*[A-H])*[.。]?$/)
  const letters = exact ? exact[0].match(/[A-H]/g) : token.match(/^([A-H])[.．、:：)）]\s*\S/)?.slice(1)
  return letters?.every(key => options.some(option => option.key === key)) ? [...new Set(letters)] : []
}

function toQuestion(entry: Entry, appendix?: Entry): DraftQuestion | undefined {
  let { prompt, options } = extractChoices(entry.body)
  let rawAnswer = entry.answer.join('\n')
  if (entry.body.length) {
    const first = entry.body[0]
    const inline = first.match(new RegExp('^' + answerInStem.source + '|(?<![a-z0-9_])' + answerInStem.source + '\\s*[.。]?\\s*$', 'i'))
    if (inline) {
      const index = inline.index ?? 0
      const stem = first.slice(0, index) + first.slice(index + inline[0].length)
      const extracted = extractChoices([stem.trim(), ...entry.body.slice(1)])
      if (extracted.options.length || entry.kind === 'boolean' || truthKey(inline[1] ?? inline[2])) {
        rawAnswer ||= inline[1] ?? inline[2]
        prompt = extracted.prompt
        options = extracted.options
      }
    }
  }
  rawAnswer ||= appendix?.answer.join('\n') ?? ''
  if (!prompt.trim()) return

  let kind = entry.kind
  let answer: string[]
  if (kind === 'boolean' || (!kind && !options.length && truthKey(rawAnswer))) {
    kind = 'boolean'
    const choice = options.find(option => option.key === rawAnswer.trim().toUpperCase())
    const truth = truthKey(rawAnswer) ?? (choice ? truthKey(choice.text) : undefined)
    options = [{ key: 'T', text: '正确' }, { key: 'F', text: '错误' }]
    answer = truth ? [truth] : []
  } else if (options.length) {
    const keys = choiceKeys(rawAnswer, options)
    kind = kind === 'multiple' || keys.length > 1 ? 'multiple' : 'single'
    answer = keys
  } else {
    kind = 'text'
    answer = rawAnswer.trim() ? [rawAnswer.trim()] : []
  }

  return {
    prompt: prompt.trim(), kind, choices: options, answer,
    explanation: (entry.explanation.length ? entry.explanation : appendix?.explanation)?.join('\n') ?? '',
  }
}

export function parseQuestions(text: string): DraftQuestion[] {
  const questions: Entry[] = []
  const answers: Entry[] = []
  let current: Entry | undefined
  let kind: QuestionKind | undefined
  let appendix = false

  const lines = text.split(/\r?\n/).map(line => line
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, char => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
    .replace(/[\u00a0\u3000]/g, ' ').trim())
    .filter(line => line && !/^(?:第\s*\d+\s*页(?:[ /，,]*共\s*\d+\s*页)?|[-–—]\s*\d+\s*[-–—])$/.test(line))

  for (const [index, line] of lines.entries()) {
    const title = heading(line)
    if (title) {
      const next = lines[index + 1] ?? ''
      if (!appendix && current && /^(?:参考|正确|标准)?答案$/.test(line) &&
        (truthKey(next) || /^[A-H]{1,8}$/i.test(next))) {
        current.field = 'answer'
        continue
      }
      appendix ||= title.appendix
      kind = title.kind
      current = undefined
      continue
    }

    const answerRow = line.match(/^(?:参考答案|答案|Answer\s*Key)\s*[:：]\s*(.+)$/i)
    if (appendix || answerRow) {
      const compact = compactAnswers(answerRow?.[1] ?? line)
      if (compact.length) {
        if (answerRow && !appendix) { appendix = true; kind = undefined }
        for (const answer of compact) answers.push({ ...answer, kind })
        current = answers.at(-1)
        if (current) current.field = 'explanation'
        continue
      }
    }

    const unit = appendix ? null : line.match(unitStart)
    const start = unit ? { number: '@' + index, kind: undefined, text: unit[1] } : numbered(line, kind)
    if (start) {
      current = entryFor(start.number, start.kind)
      if (appendix) current.field = 'answer'
      appendLine(current, start.text)
      if (appendix) answers.push(current)
      else questions.push(current)
    } else if (current) {
      appendLine(current, line)
    }
  }

  const questionsByNumber = new Map<string, Entry[]>()
  for (const question of questions) {
    const peers = questionsByNumber.get(question.number) ?? []
    peers.push(question)
    questionsByNumber.set(question.number, peers)
  }
  const indexed = new Map<Entry, Entry>()
  for (const answer of answers) {
    const peers = questionsByNumber.get(answer.number) ?? []
    const matches = answer.kind
      ? peers.filter(question => question.kind === answer.kind || (peers.length === 1 && question.kind === undefined))
      : peers
    if (matches.length !== 1) continue
    const question = matches[0]
    const previous = indexed.get(question)
    if (previous) {
      indexed.set(question, {
        ...previous,
        answer: previous.answer.length ? previous.answer : answer.answer,
        explanation: [...previous.explanation, ...answer.explanation],
      })
    } else indexed.set(question, answer)
  }
  return questions.flatMap(entry => {
    const question = toQuestion(entry, indexed.get(entry))
    return question ? [question] : []
  })
}
