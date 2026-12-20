import type { Bank, DraftQuestion } from './model'

interface BankFile {
  format: 'tijing-bank'
  version: 1
  name: string
  questions: DraftQuestion[]
}

export function serializeBank(bank: Bank, notes: Record<string, string>) {
  const file: BankFile = {
    format: 'tijing-bank',
    version: 1,
    name: bank.name,
    questions: bank.questions.map(({ kind, prompt, choices, answer, explanation, id }) => ({
      kind, prompt, choices, answer, explanation: explanation || notes[id] || '',
    })),
  }
  return JSON.stringify(file, null, 2)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function readQuestion(value: unknown): DraftQuestion {
  if (!isRecord(value)) throw new Error('题库文件中的题目格式不正确。')
  const { kind, prompt, choices, answer, explanation } = value
  const validKind = kind === 'single' || kind === 'multiple' || kind === 'boolean' || kind === 'text'
  if (!validKind || typeof prompt !== 'string' || !prompt.trim() || typeof explanation !== 'string' ||
      !Array.isArray(choices) || !Array.isArray(answer) || !answer.every(key => typeof key === 'string')) {
    throw new Error('题库文件中的题目格式不正确。')
  }
  const options = choices.map(option => {
    if (!isRecord(option) || typeof option.key !== 'string' || typeof option.text !== 'string' || !option.text.trim()) {
      throw new Error('题库文件中的选项格式不正确。')
    }
    return { key: option.key, text: option.text }
  })
  const keys = options.map(option => option.key)
  const validChoices = kind === 'text' ? keys.length === 0
    : kind === 'boolean' ? keys.join('') === 'TF'
    : keys.length >= 2 && keys.every(key => /^[A-H]$/.test(key))
  if (!validChoices || new Set(keys).size !== keys.length || new Set(answer).size !== answer.length ||
      (kind !== 'multiple' && answer.length > 1) || (kind !== 'text' && !answer.every(key => keys.includes(key)))) {
    throw new Error('题库文件中的答案或选项不完整。')
  }
  return { kind, prompt, choices: options, answer, explanation }
}

export function deserializeBank(text: string) {
  let value: unknown
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('该文件无法读取，请选择题境导出的 JSON 文件。')
  }
  if (!isRecord(value) || value.format !== 'tijing-bank' || value.version !== 1 ||
      typeof value.name !== 'string' || !value.name.trim() || !Array.isArray(value.questions) || !value.questions.length) {
    throw new Error('请选择题境导出的题库文件。')
  }
  return { name: value.name, questions: value.questions.map(readQuestion) }
}
