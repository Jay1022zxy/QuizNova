import type { AiExplanation, ApiUsage, Attempt, Bank, DraftQuestion, Session, StudyData } from './model'

export type StudyRecords = Pick<StudyData, 'sessions' | 'attempts' | 'favorites' | 'notes'> & Partial<Pick<StudyData, 'unsure'>>

interface BankRecords {
  questionIds: string[]
  sessions: Omit<Session, 'bankId'>[]
  attempts: Omit<Attempt, 'bankId'>[]
  favorites: string[]
  unsure?: string[]
  notes: Record<string, string>
}

interface BankFile {
  format: 'tijing-bank'
  version: 1 | 2
  name: string
  questions: DraftQuestion[]
  records?: BankRecords
}

function bankFile(bank: Bank, study?: StudyRecords) {
  const file: BankFile = {
    format: 'tijing-bank',
    version: study ? 2 : 1,
    name: bank.name,
    questions: bank.questions.map(({ kind, prompt, choices, answer, explanation, chapter }) => ({
      kind, prompt, choices, answer, explanation, ...(chapter && { chapter }),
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
      ...(study.unsure?.length && { unsure: study.unsure.filter(id => ids.has(id)) }),
      notes: Object.fromEntries(Object.entries(study.notes).filter(([id]) => ids.has(id))),
    }
  }
  return file
}

export function serializeBank(bank: Bank, study?: StudyRecords) {
  return JSON.stringify(bankFile(bank, study), null, 2)
}

export function serializeBackup(study: StudyData, includeRecords = true) {
  const records: StudyRecords = includeRecords ? study : { sessions: [], attempts: [], favorites: [], notes: {} }
  return JSON.stringify({
    format: 'tijing-backup', version: 1,
    banks: study.banks.map(bank => ({ source: bank.source, file: bankFile(bank, records) })),
    sessions: records.sessions.filter(session => session.bankId === null).map(({ bankId: _, ...session }) => session),
    aiExplanations: includeRecords ? study.aiExplanations : {},
    apiUsage: includeRecords ? study.apiUsage : [],
  }, null, 2)
}

export function usageFromCachedExplanations(explanations: Record<string, AiExplanation>): ApiUsage[] {
  return Object.entries(explanations).map(([id, explanation]) => ({ id: `explanation:${id}`, kind: 'explanation', cost: explanation.cost }))
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string')

function readQuestion(value: unknown): DraftQuestion {
  if (!isRecord(value)) throw new Error('题库文件中的题目格式不正确。')
  const { kind, prompt, choices, answer, explanation, chapter } = value
  const validKind = kind === 'single' || kind === 'multiple' || kind === 'boolean' || kind === 'text'
  if (!validKind || typeof prompt !== 'string' || !prompt.trim() || typeof explanation !== 'string' ||
      !Array.isArray(choices) || !strings(answer) || (chapter != null && typeof chapter !== 'string')) {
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
  return { kind, prompt, choices: options, answer, explanation, ...(chapter?.trim() && { chapter: chapter.trim() }) }
}

function readRecords(value: unknown, questionCount: number): BankRecords {
  const invalid = '题库文件中的练习记录格式不正确。'
  if (!isRecord(value) || !strings(value.questionIds) || value.questionIds.length !== questionCount ||
      !Array.isArray(value.sessions) || !Array.isArray(value.attempts) || !strings(value.favorites) || !isRecord(value.notes)) {
    throw new Error(invalid)
  }
  const ids = new Set(value.questionIds)
  const unsure = value.unsure
  if (ids.size !== questionCount || !value.favorites.every(id => ids.has(id)) ||
      (unsure !== undefined && (!strings(unsure) || !unsure.every(id => ids.has(id))))) throw new Error(invalid)
  const notes = Object.entries(value.notes).map(([id, note]) => {
    if (!ids.has(id) || typeof note !== 'string') throw new Error(invalid)
    return [id, note] as const
  })
  const sessions = value.sessions.map((session: unknown) => {
    if (!isRecord(session)) throw new Error(invalid)
    const { id, mode, order, position, draft, finished, updatedAt, retrying, kind, parked, optionOrder, chapter, unansweredOnly, maxAccuracy, exam, answersHidden, view } = session
    if (typeof id !== 'string' || (mode !== 'ordered' && mode !== 'shuffle' && mode !== 'draw' && mode !== 'weak' && mode !== 'wrong' &&
        mode !== 'favorite' && mode !== 'unsure' && mode !== 'exam' && mode !== 'memorize') ||
        (mode === 'weak' && (typeof maxAccuracy !== 'number' || maxAccuracy <= 0 || maxAccuracy > 100)) ||
        !strings(order) || new Set(order).size !== order.length || !order.every(id => ids.has(id)) ||
        typeof position !== 'number' || !Number.isInteger(position) || position < 0 || position >= order.length ||
        !strings(draft) || typeof finished !== 'boolean' || typeof updatedAt !== 'number' || !Number.isFinite(updatedAt) ||
        (retrying !== undefined && typeof retrying !== 'boolean') ||
        (kind !== undefined && kind !== 'single' && kind !== 'multiple' && kind !== 'boolean' && kind !== 'text') ||
        (parked !== undefined && !isRecord(parked)) || (chapter !== undefined && typeof chapter !== 'string') ||
        (unansweredOnly !== undefined && typeof unansweredOnly !== 'boolean') ||
        (answersHidden !== undefined && typeof answersHidden !== 'boolean') ||
        (view !== undefined && view !== 'answer' && view !== 'memorize')) {
      throw new Error(invalid)
    }
    const pending = parked && Object.fromEntries(Object.entries(parked).map(([questionId, answer]) => {
      if (!order.includes(questionId) || questionId === order[position] || !isRecord(answer) || !strings(answer.draft) ||
          (answer.retrying !== undefined && typeof answer.retrying !== 'boolean')) throw new Error(invalid)
      return [questionId, { draft: answer.draft, retrying: answer.retrying }] as const
    }))
    let savedOptionOrder: Session['optionOrder']
    if (optionOrder !== undefined) {
      if ((mode !== 'shuffle' && mode !== 'draw') || !isRecord(optionOrder)) throw new Error(invalid)
      const questionIds = new Set(order)
      savedOptionOrder = Object.fromEntries(Object.entries(optionOrder).map(([questionId, keys]) => {
        if (!questionIds.has(questionId) || !strings(keys) || new Set(keys).size !== keys.length ||
            !keys.every(key => /^[A-H]$/.test(key))) throw new Error(invalid)
        return [questionId, keys] as const
      }))
    }
    let timing: Session['exam']
    if (mode === 'exam') {
      if (!isRecord(exam) || typeof exam.endsAt !== 'number' || !Number.isFinite(exam.endsAt) || !isRecord(exam.responses)) throw new Error(invalid)
      const responses = Object.entries(exam.responses).map(([questionId, response]) => {
        if (!order.includes(questionId) || !strings(response)) throw new Error(invalid)
        return [questionId, response] as const
      })
      timing = { endsAt: exam.endsAt, responses: Object.fromEntries(responses) }
    }
    return { id, mode, order, position, draft, finished, updatedAt, ...(retrying && { retrying }),
      ...(mode === 'weak' && typeof maxAccuracy === 'number' && { maxAccuracy }),
      ...(kind && { kind }), ...(chapter && { chapter }), ...(unansweredOnly && { unansweredOnly }),
      ...(answersHidden && { answersHidden }), ...(view && { view }),
      ...(savedOptionOrder && { optionOrder: savedOptionOrder }),
      ...(pending && { parked: pending }), ...(timing && { exam: timing }) } satisfies Omit<Session, 'bankId'>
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
  return { questionIds: value.questionIds, sessions, attempts, favorites: value.favorites, notes: Object.fromEntries(notes), ...(unsure && { unsure }) }
}

function readJson(text: string): unknown {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('该文件无法读取，请选择题境导出的 JSON 文件。')
  }
}

function readBank(value: unknown) {
  if (!isRecord(value) || value.format !== 'tijing-bank' || (value.version !== 1 && value.version !== 2) ||
      typeof value.name !== 'string' || !value.name.trim() || !Array.isArray(value.questions) || !value.questions.length) {
    throw new Error('请选择题境导出的题库文件。')
  }
  const questions = value.questions.map(readQuestion)
  const records = value.version === 2 ? readRecords(value.records, questions.length) : undefined
  return { name: value.name, questions, records }
}

export function deserializeBank(text: string) {
  return readBank(readJson(text))
}

export function readTijingFile(text: string) {
  const value = readJson(text)
  if (!isRecord(value) || value.format !== 'tijing-backup') return { type: 'tijing' as const, ...readBank(value) }
  if (value.version !== 1 || !Array.isArray(value.banks) || !value.banks.length) throw new Error('请选择有效的题境全量备份。')
  const banks = value.banks.map((item: unknown) => {
    if (!isRecord(item)) throw new Error('备份中的题库格式不正确。')
    const bank = readBank(item.file)
    const source: Bank['source'] = item.source === 'sample' || item.source === 'pdf' || item.source === 'docx' ? item.source : 'tijing'
    if (!bank.records) throw new Error('备份缺少题库记录。')
    return { ...bank, source, records: bank.records }
  })
  const questionIds = banks.flatMap(bank => bank.records.questionIds)
  const sessions = readRecords({ questionIds, sessions: value.sessions, attempts: [], favorites: [], notes: {} }, questionIds.length).sessions
  if (sessions.some(session => session.mode === 'exam')) throw new Error('备份中的模拟考试缺少所属题库。')
  const aiExplanations = Object.fromEntries(Object.entries(isRecord(value.aiExplanations) ? value.aiExplanations : {}).flatMap(([id, item]) =>
    isRecord(item) && typeof item.text === 'string' && (item.cost === null || typeof item.cost === 'number' && Number.isFinite(item.cost))
      ? [[id, { text: item.text, cost: item.cost }] as const] : []))
  const apiUsage = value.apiUsage === undefined ? usageFromCachedExplanations(aiExplanations)
    : Array.isArray(value.apiUsage) ? value.apiUsage.map((entry: unknown): ApiUsage => {
      if (!isRecord(entry) || typeof entry.id !== 'string' || (entry.kind !== 'import' && entry.kind !== 'explanation') ||
          (entry.cost !== null && (typeof entry.cost !== 'number' || !Number.isFinite(entry.cost) || entry.cost < 0))) {
        throw new Error('备份中的 API 费用记录格式不正确。')
      }
      return { id: entry.id, kind: entry.kind, cost: entry.cost }
    }) : []
  return { type: 'backup' as const, name: '题境全量备份', banks, sessions, aiExplanations, apiUsage }
}

type Backup = Extract<ReturnType<typeof readTijingFile>, { type: 'backup' }>

export function restoreBackup(backup: Backup, newId: () => string): StudyData {
  const questionIds = new Map<string, string>()
  const sessionId = idMapper(newId)
  const result: StudyData = { banks: [], sessions: [], attempts: [], favorites: [], unsure: [], notes: {}, aiExplanations: {}, apiUsage: backup.apiUsage }
  for (const bank of backup.banks) {
    const bankId = newId()
    const ids = new Map(bank.records.questionIds.map(oldId => [oldId, newId()] as const))
    for (const [oldId, id] of ids) questionIds.set(oldId, id)
    const records = restoreBankRecords(bank.records, bankId, ids, newId, sessionId)
    result.banks.push({ id: bankId, name: bank.name, source: bank.source, questions: bank.questions.map((question, index) => ({
      ...question, id: ids.get(bank.records.questionIds[index])!,
    })) })
    result.sessions.push(...records.sessions)
    result.attempts.push(...records.attempts)
    result.favorites.push(...records.favorites)
    result.unsure.push(...(records.unsure ?? []))
    Object.assign(result.notes, records.notes)
  }
  result.sessions.push(...restoreSessions(backup.sessions, null, questionIds, sessionId))
  for (const [oldId, explanation] of Object.entries<AiExplanation>(backup.aiExplanations)) {
    const id = questionIds.get(oldId)
    if (id !== undefined) result.aiExplanations[id] = explanation
  }
  result.attempts.sort((a, b) => a.at - b.at)
  return result
}

function idMapper(newId: () => string) {
  const ids = new Map<string, string>()
  return (original: string) => {
    const id = ids.get(original) ?? newId()
    ids.set(original, id)
    return id
  }
}

function restoreSessions(sessions: BankRecords['sessions'], bankId: string | null, questionIds: ReadonlyMap<string, string>,
  sessionId: (original: string) => string): Session[] {
  const mapped = (ids: string[]) => ids.flatMap(id => {
    const next = questionIds.get(id)
    return next === undefined ? [] : [next]
  })
  return sessions.flatMap(session => {
    const order = mapped(session.order)
    if (!order.length) return []
    const offset = mapped(session.order.slice(0, session.position)).length
    const position = Math.min(offset, order.length - 1)
    const sameQuestion = questionIds.has(session.order[session.position])
    const remap = <T>(source: Record<string, T>) => Object.fromEntries(Object.entries(source).flatMap(([oldId, value]) => {
      const id = questionIds.get(oldId)
      return id === undefined ? [] : [[id, value] as const]
    }))
    const parked = session.parked && remap(session.parked)
    const pending = parked?.[order[position]]
    if (parked) delete parked[order[position]]
    return [{
      ...session,
      id: sessionId(session.id), bankId, order,
      position, finished: session.finished || (!session.exam && offset === order.length),
      draft: sameQuestion ? session.draft : pending?.draft ?? [],
      ...(!sameQuestion && (session.retrying || pending?.retrying) && { retrying: Boolean(pending?.retrying) }),
      ...(parked && { parked }),
      ...(session.optionOrder && { optionOrder: remap(session.optionOrder) }),
      ...(session.exam && { exam: { ...session.exam, responses: remap(session.exam.responses) } }),
    }]
  })
}

export function restoreBankRecords(
  records: BankRecords, bankId: string, questionIds: ReadonlyMap<string, string>, newId: () => string, sessionId = idMapper(newId),
): StudyRecords {
  const mapped = (ids: string[]) => ids.flatMap(id => {
    const next = questionIds.get(id)
    return next === undefined ? [] : [next]
  })

  const sessions = restoreSessions(records.sessions, bankId, questionIds, sessionId)
  const attempts = records.attempts.flatMap(attempt => {
    const questionId = questionIds.get(attempt.questionId)
    return questionId === undefined ? [] : [{ ...attempt, sessionId: sessionId(attempt.sessionId), bankId, questionId }]
  })
  const notes = Object.entries(records.notes).flatMap(([oldId, note]) => {
    const id = questionIds.get(oldId)
    return id === undefined ? [] : [[id, note] as const]
  })
  return { sessions, attempts, favorites: mapped(records.favorites), notes: Object.fromEntries(notes),
    ...(records.unsure && { unsure: mapped(records.unsure) }) }
}
