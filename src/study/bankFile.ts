import type { Attempt, Bank, DraftQuestion, Session, StudyData } from './model'

export type StudyRecords = Pick<StudyData, 'sessions' | 'attempts' | 'favorites' | 'notes'>

interface BankRecords {
  questionIds: string[]
  sessions: Omit<Session, 'bankId'>[]
  attempts: Omit<Attempt, 'bankId'>[]
  favorites: string[]
  notes: Record<string, string>
}

interface BankFile {
  format: 'tijing-bank'
  version: 1 | 2
  name: string
  questions: DraftQuestion[]
  records?: BankRecords
}

export function serializeBank(bank: Bank, study?: StudyRecords) {
  const file: BankFile = {
    format: 'tijing-bank',
    version: study ? 2 : 1,
    name: bank.name,
    questions: bank.questions.map(({ kind, prompt, choices, answer, explanation }) => ({
      kind, prompt, choices, answer, explanation,
    })),
  }
  if (study) {
    const questionIds = bank.questions.map(question => question.id)
    const ids = new Set(questionIds)
    file.records = {
      questionIds,
      sessions: study.sessions.filter(session => session.bankId === bank.id).map(({ bankId: _, ...session }) => session),
      attempts: study.attempts.filter(attempt => attempt.bankId === bank.id).map(({ bankId: _, ...attempt }) => attempt),
      favorites: study.favorites.filter(id => ids.has(id)),
      notes: Object.fromEntries(Object.entries(study.notes).filter(([id]) => ids.has(id))),
    }
  }
  return JSON.stringify(file, null, 2)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string')

function readQuestion(value: unknown): DraftQuestion {
  if (!isRecord(value)) throw new Error('题库文件中的题目格式不正确。')
  const { kind, prompt, choices, answer, explanation } = value
  const validKind = kind === 'single' || kind === 'multiple' || kind === 'boolean' || kind === 'text'
  if (!validKind || typeof prompt !== 'string' || !prompt.trim() || typeof explanation !== 'string' ||
      !Array.isArray(choices) || !strings(answer)) {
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

function readRecords(value: unknown, questionCount: number): BankRecords {
  const invalid = '题库文件中的练习记录格式不正确。'
  if (!isRecord(value) || !strings(value.questionIds) || value.questionIds.length !== questionCount ||
      !Array.isArray(value.sessions) || !Array.isArray(value.attempts) || !strings(value.favorites) || !isRecord(value.notes)) {
    throw new Error(invalid)
  }
  const ids = new Set(value.questionIds)
  if (ids.size !== questionCount || !value.favorites.every(id => ids.has(id))) throw new Error(invalid)
  const notes = Object.entries(value.notes).map(([id, note]) => {
    if (!ids.has(id) || typeof note !== 'string') throw new Error(invalid)
    return [id, note] as const
  })
  const sessions = value.sessions.map((session: unknown) => {
    if (!isRecord(session)) throw new Error(invalid)
    const { id, mode, order, position, draft, finished, updatedAt, retrying, kind, parked } = session
    if (typeof id !== 'string' || (mode !== 'ordered' && mode !== 'shuffle' && mode !== 'draw' && mode !== 'wrong') ||
        !strings(order) || new Set(order).size !== order.length || !order.every(id => ids.has(id)) ||
        typeof position !== 'number' || !Number.isInteger(position) || position < 0 || position >= order.length ||
        !strings(draft) || typeof finished !== 'boolean' || typeof updatedAt !== 'number' || !Number.isFinite(updatedAt) ||
        (retrying !== undefined && typeof retrying !== 'boolean') ||
        (kind !== undefined && kind !== 'single' && kind !== 'multiple' && kind !== 'boolean' && kind !== 'text') ||
        (parked !== undefined && !isRecord(parked))) {
      throw new Error(invalid)
    }
    const pending = parked && Object.fromEntries(Object.entries(parked).map(([questionId, answer]) => {
      if (!order.includes(questionId) || questionId === order[position] || !isRecord(answer) || !strings(answer.draft) ||
          (answer.retrying !== undefined && typeof answer.retrying !== 'boolean')) throw new Error(invalid)
      return [questionId, { draft: answer.draft, retrying: answer.retrying }] as const
    }))
    return { id, mode, order, position, draft, finished, updatedAt, ...(retrying && { retrying }),
      ...(kind && { kind }), ...(pending && { parked: pending }) } satisfies Omit<Session, 'bankId'>
  })
  const attempts = value.attempts.map((attempt: unknown) => {
    if (!isRecord(attempt)) throw new Error(invalid)
    const { sessionId, questionId, response, outcome, at } = attempt
    if (typeof sessionId !== 'string' || typeof questionId !== 'string' || !ids.has(questionId) || !strings(response) ||
        (outcome !== 'correct' && outcome !== 'wrong' && outcome !== 'ungraded') || typeof at !== 'number' || !Number.isFinite(at)) {
      throw new Error(invalid)
    }
    return { sessionId, questionId, response, outcome, at } satisfies Omit<Attempt, 'bankId'>
  })
  return { questionIds: value.questionIds, sessions, attempts, favorites: value.favorites, notes: Object.fromEntries(notes) }
}

export function deserializeBank(text: string) {
  let value: unknown
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('该文件无法读取，请选择题境导出的 JSON 文件。')
  }
  if (!isRecord(value) || value.format !== 'tijing-bank' || (value.version !== 1 && value.version !== 2) ||
      typeof value.name !== 'string' || !value.name.trim() || !Array.isArray(value.questions) || !value.questions.length) {
    throw new Error('请选择题境导出的题库文件。')
  }
  const questions = value.questions.map(readQuestion)
  const records = value.version === 2 ? readRecords(value.records, questions.length) : undefined
  return { name: value.name, questions, records }
}

export function restoreBankRecords(
  records: BankRecords, bankId: string, questionIds: ReadonlyMap<string, string>, newId: () => string,
): StudyRecords {
  const sessionIds = new Map<string, string>()
  function sessionId(original: string) {
    let id = sessionIds.get(original)
    if (id === undefined) {
      id = newId()
      sessionIds.set(original, id)
    }
    return id
  }
  const mapped = (ids: string[]) => ids.flatMap(id => {
    const next = questionIds.get(id)
    return next === undefined ? [] : [next]
  })

  const sessions = records.sessions.flatMap(session => {
    const order = mapped(session.order)
    if (!order.length) return []
    const offset = mapped(session.order.slice(0, session.position)).length
    const position = Math.min(offset, order.length - 1)
    const sameQuestion = questionIds.has(session.order[session.position])
    const parked = session.parked && Object.fromEntries(Object.entries(session.parked).flatMap(([oldId, answer]) => {
      const id = questionIds.get(oldId)
      return id === undefined ? [] : [[id, answer] as const]
    }))
    const pending = parked?.[order[position]]
    if (parked) delete parked[order[position]]
    return [{
      ...session,
      id: sessionId(session.id), bankId, order,
      position, finished: session.finished || offset === order.length,
      draft: sameQuestion ? session.draft : pending?.draft ?? [],
      ...(!sameQuestion && (session.retrying || pending?.retrying) && { retrying: Boolean(pending?.retrying) }),
      ...(parked && { parked }),
    }]
  })
  const attempts = records.attempts.flatMap(attempt => {
    const questionId = questionIds.get(attempt.questionId)
    return questionId === undefined ? [] : [{ ...attempt, sessionId: sessionId(attempt.sessionId), bankId, questionId }]
  })
  const notes = Object.entries(records.notes).flatMap(([oldId, note]) => {
    const id = questionIds.get(oldId)
    return id === undefined ? [] : [[id, note] as const]
  })
  return { sessions, attempts, favorites: mapped(records.favorites), notes: Object.fromEntries(notes) }
}
