export type QuestionKind = 'single' | 'multiple' | 'boolean' | 'text'
export type PracticeMode = 'ordered' | 'shuffle' | 'draw' | 'weak' | 'wrong' | 'favorite' | 'unsure' | 'exam' | 'memorize'
export type PracticeView = 'answer' | 'memorize'
export type Outcome = 'correct' | 'wrong' | 'ungraded'

export interface Choice {
  key: string
  text: string
}

export interface DraftQuestion {
  kind: QuestionKind
  prompt: string
  choices: Choice[]
  answer: string[]
  explanation: string
  chapter?: string
}

export interface Question extends DraftQuestion {
  id: string
}

export interface Bank {
  id: string
  name: string
  pinned?: boolean
  source: 'sample' | 'pdf' | 'docx' | 'tijing'
  questions: Question[]
}

export interface PracticeScope {
  kind?: QuestionKind
  chapter?: string
  unansweredOnly?: boolean
  maxAccuracy?: number
}

export interface Session extends PracticeScope {
  id: string
  bankId: string | null
  mode: PracticeMode
  order: string[]
  position: number
  draft: string[]
  finished: boolean
  updatedAt: number
  retrying?: boolean
  parked?: Record<string, PendingAnswer>
  optionOrder?: Record<string, string[]>
  answersHidden?: boolean
  view?: PracticeView
  exam?: { endsAt: number; responses: Record<string, string[]> }
}

export function practiceView(session: Session): PracticeView {
  return session.view ?? (session.mode === 'memorize' ? 'memorize' : 'answer')
}

export interface PendingAnswer {
  draft: string[]
  retrying?: boolean
}

export interface AiExplanation {
  text: string
  cost: number | null
}

export interface ApiUsage {
  id: string
  kind: 'import' | 'explanation'
  cost: number | null
}

export function summarizeApiCosts(costs: Iterable<number | null>) {
  let total = 0
  let unpriced = 0
  for (const cost of costs) {
    if (cost === null) unpriced++
    else total += cost
  }
  return { total, unpriced }
}

export interface Attempt {
  sessionId: string
  questionId: string
  bankId: string
  response: string[]
  outcome: Outcome
  at: number
}

export interface StudyData {
  banks: Bank[]
  sessions: Session[]
  attempts: Attempt[]
  favorites: string[]
  unsure: string[]
  notes: Record<string, string>
  aiExplanations: Record<string, AiExplanation>
  apiUsage: ApiUsage[]
}

export const homeBankLimit = 3

export function homeBanks({ banks, attempts }: Pick<StudyData, 'banks' | 'attempts'>) {
  const latest = new Map<string, number>()
  for (const { bankId, at } of attempts) {
    latest.set(bankId, Math.max(latest.get(bankId) ?? 0, at))
  }
  return [...banks].sort((a, b) =>
    Number(!!b.pinned) - Number(!!a.pinned) || (latest.get(b.id) ?? 0) - (latest.get(a.id) ?? 0)
  ).slice(0, homeBankLimit)
}

export const kinds: Record<QuestionKind, string> = {
  single: '单选题', multiple: '多选题', boolean: '判断题', text: '填空 / 简答',
}

export const modes: Record<PracticeMode, string> = {
  ordered: '顺序练习', shuffle: '随机练习', draw: '抽题练习', weak: '薄弱题练习', wrong: '错题复习', favorite: '收藏练习',
  unsure: '待巩固练习', exam: '模拟考试', memorize: '背题模式',
}

export const objectiveKinds = ['single', 'multiple', 'boolean'] as const
export type ExamQuota = Partial<Record<(typeof objectiveKinds)[number], number>>

export function selectQuestions(questions: Question[], scope: PracticeScope, answered: ReadonlySet<string>) {
  return questions.filter(question => (!scope.kind || question.kind === scope.kind) &&
    (!scope.chapter || question.chapter === scope.chapter) && (!scope.unansweredOnly || !answered.has(question.id)))
}

export function sameScope(a: PracticeScope, b: PracticeScope) {
  return a.maxAccuracy === b.maxAccuracy && a.kind === b.kind && a.chapter === b.chapter && Boolean(a.unansweredOnly) === Boolean(b.unansweredOnly)
}

export const booleanChoices: Choice[] = [
  { key: 'T', text: '正确' }, { key: 'F', text: '错误' },
]

export function findLast<T>(items: readonly T[], matches: (item: T) => unknown): T | undefined {
  for (let index = items.length - 1; index >= 0; index--) {
    const item = items[index]
    if (matches(item)) return item
  }
}

export function makeId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(3)), part => part.toString(36)).join('-')
}

function shuffle(ids: readonly string[]) {
  const order = [...ids]
  for (let index = order.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const current = order[index]
    order[index] = order[swapIndex]
    order[swapIndex] = current
  }
  return order
}

const relativeOptions = /^(?:(?:以上|上述|前述|以下|下列)(?:都|均|全|皆|各项|选项)|(?:all|none) of the (?:above|below)\b)/i
const letterReferences = /\b(?:both|neither)\s+(?:options?\s+)?\(?[a-h]\)?\s+(?:and|nor)\s+\(?[a-h]\b|^[A-H]\s*(?:和|与|及|、)\s*[A-H]\s*(?:选项)?(?:都|均|全|皆|正确|错误|$)/i

function canShuffleOptions(question: Question) {
  return (question.kind === 'single' || question.kind === 'multiple') &&
    !question.choices.some(({ text }) => relativeOptions.test(text.trim()) || letterReferences.test(text.trim()))
}

export function shufflePracticeOptions(questions: readonly Question[]) {
  return Object.fromEntries(questions
    .filter(canShuffleOptions)
    .map(question => [question.id, shuffle(question.choices.map(choice => choice.key))]))
}

export function practiceChoices(question: Question, order?: readonly string[]) {
  if (!order || !canShuffleOptions(question)) {
    return question.choices.map((choice, index) => ({ ...choice, label: choice.key, sourceIndex: index }))
  }
  const orderedKeys = [...order, ...question.choices.map(choice => choice.key).filter(key => !order.includes(key))]
  return orderedKeys.flatMap(key => {
    const sourceIndex = question.choices.findIndex(choice => choice.key === key)
    return sourceIndex === -1 ? [] : [{ ...question.choices[sourceIndex], sourceIndex }]
  }).map((choice, index) => ({ ...choice, label: String.fromCharCode(65 + index) }))
}

export function createSession(ids: string[], mode: PracticeMode, bankId: string | null, count = ids.length, scope: PracticeScope = {}): Session {
  const order = mode === 'ordered' || mode === 'exam' || mode === 'memorize' ? [...ids] : shuffle(ids)
  return {
    id: makeId(), bankId, mode, order: order.slice(0, count), position: 0,
    draft: [], finished: false, updatedAt: Date.now(), ...scope,
  }
}

export function createExam(questions: Question[], bankId: string, quota: ExamQuota, minutes: number, scope: PracticeScope, now = Date.now()): Session | undefined {
  const ids = objectiveKinds.flatMap(kind => shuffle(questions.filter(question => question.kind === kind && question.answer.length)
    .map(question => question.id)).slice(0, quota[kind] ?? 0))
  if (!ids.length) return
  return { ...createSession(ids, 'exam', bankId, ids.length, scope), updatedAt: now,
    exam: { endsAt: now + minutes * 60_000, responses: {} } }
}

export function finishExam(data: StudyData, session: Session, now = Date.now()): StudyData {
  if (!session.exam || session.finished || !session.bankId) return data
  const bank = data.banks.find(bank => bank.id === session.bankId)
  if (!bank) return data
  const questions = new Map(bank.questions.map(question => [question.id, question]))
  const at = Math.min(now, session.exam.endsAt)
  const attempts = session.order.flatMap(id => {
    const question = questions.get(id)
    const response = session.exam?.responses[id]
    return question && response?.length ? [{ sessionId: session.id, questionId: id, bankId: bank.id, response,
      outcome: grade(question, response), at }] : []
  })
  return { ...replaceSession(data, { ...session, finished: true, updatedAt: at }), attempts: [...data.attempts, ...attempts] }
}

export function replaceSession(data: StudyData, session: Session): StudyData {
  return { ...data, sessions: data.sessions.map(item => item.id === session.id ? session : item) }
}

export function sessionResults(session: Session, attempts: Attempt[]) {
  const latest = new Map(attempts.filter(attempt => attempt.sessionId === session.id).map(attempt => [attempt.questionId, attempt]))
  if (session.retrying) latest.delete(session.order[session.position])
  for (const [id, answer] of Object.entries(session.parked ?? {})) {
    if (answer.retrying) latest.delete(id)
  }
  return [...latest.values()]
}

export function moveSession(session: Session, position: number): Session {
  if (session.position === position || position < 0 || position >= session.order.length) return session
  const parked = { ...session.parked }
  if (session.draft.some(value => value.length) || session.retrying) {
    parked[session.order[session.position]] = { draft: session.draft, retrying: session.retrying }
  }
  const next = session.order[position]
  const pending = parked[next]
  delete parked[next]
  return { ...session, parked, position, draft: pending?.draft ?? [], retrying: pending?.retrying, updatedAt: Date.now() }
}

export function grade(question: Question, response: string[]): Outcome {
  if (question.kind === 'text' || !question.answer.length) return 'ungraded'
  return response.length === question.answer.length && response.every(key => question.answer.includes(key))
    ? 'correct' : 'wrong'
}

export function saveBankExplanations(banks: Bank[], generated: Record<string, AiExplanation>, previous?: Record<string, AiExplanation>): Bank[] {
  if (!Object.keys(generated).length) return banks
  const updated = banks.map(bank => {
    const questions = bank.questions.map(question => {
      const text = generated[question.id]?.text.trim()
      if (!text) return question
      const original = question.explanation.trimEnd()
      const oldText = previous?.[question.id]?.text.trim()
      if (oldText && (original === oldText || original.endsWith(`\n\nAI 解析\n${oldText}`))) {
        return { ...question, explanation: original.slice(0, -oldText.length) + text }
      }
      const block = `AI 解析\n${text}`
      if (original === text || original.endsWith(`\n\n${block}`)) return question
      return { ...question, explanation: original ? `${original}\n\n${block}` : text }
    })
    return questions.some((question, index) => question !== bank.questions[index]) ? { ...bank, questions } : bank
  })
  return updated.some((bank, index) => bank !== banks[index]) ? updated : banks
}

export function editBankQuestion(data: StudyData, bankId: string, edited: Question): StudyData {
  const original = data.banks.find(bank => bank.id === bankId)?.questions.find(question => question.id === edited.id)
  if (!original) return data
  const banks = data.banks.map(bank => bank.id === bankId
    ? { ...bank, questions: bank.questions.map(question => question.id === edited.id ? edited : question) } : bank)
  const aiExplanations = { ...data.aiExplanations }
  delete aiExplanations[edited.id]
  const sameKind = original.kind === edited.kind
  const choiceKeys = new Set(edited.choices.map(choice => choice.key))
  const validDraft = (draft: string[]) => !sameKind ? [] : edited.kind === 'text' ? draft : draft.filter(key => choiceKeys.has(key))
  const open = new Set(data.sessions
    .filter(session => !session.finished && session.order[session.position] === edited.id)
    .map(session => session.id))

  const latest = new Map(data.attempts
    .filter(attempt => attempt.questionId === edited.id && open.has(attempt.sessionId))
    .map(attempt => [attempt.sessionId, attempt]))
  const outcomes = new Map<Attempt, Outcome>()
  const sessions = data.sessions.map(session => {
    const examAnswer = session.exam?.responses[edited.id]
    if (!session.finished && session.exam && examAnswer) return { ...session, exam: {
      ...session.exam, responses: { ...session.exam.responses, [edited.id]: validDraft(examAnswer) },
    } }
    const pending = session.parked?.[edited.id]
    if (pending) return { ...session, parked: { ...session.parked, [edited.id]: { ...pending, draft: validDraft(pending.draft) } } }
    if (!open.has(session.id)) return session
    const draft = validDraft(session.draft)
    const attempt = latest.get(session.id)
    if (!attempt || session.retrying) return { ...session, draft }

    if (!sameKind || (edited.kind !== 'text' && !attempt.response.every(key => choiceKeys.has(key)))) {
      return { ...session, draft: [], retrying: true }
    }
    const outcome = edited.kind === 'text'
      ? original.answer[0] === edited.answer[0] ? attempt.outcome : 'ungraded'
      : grade(edited, attempt.response)
    if (outcome !== attempt.outcome) outcomes.set(attempt, outcome)
    return session
  })
  const attempts = outcomes.size ? data.attempts.map(attempt => {
    const outcome = outcomes.get(attempt)
    return outcome ? { ...attempt, outcome } : attempt
  }) : data.attempts
  return { ...data, banks, sessions, attempts, aiExplanations }
}

export function deleteBankQuestions(data: StudyData, bankId: string, ids: ReadonlySet<string>): StudyData {
  const bank = data.banks.find(item => item.id === bankId)
  if (!bank) return data
  const questions = bank.questions.filter(question => !ids.has(question.id))
  if (!questions.length || questions.length === bank.questions.length) return data
  return keepQuestionsInBanks(data, data.banks.map(item => item === bank ? { ...item, questions } : item))
}

export function selectStudyBanks(data: StudyData, bankIds: ReadonlySet<string>): StudyData {
  return keepQuestionsInBanks(data, data.banks.filter(bank => bankIds.has(bank.id)))
}

function keepQuestionsInBanks(data: StudyData, banks: Bank[]): StudyData {
  const questionIds = new Set(banks.flatMap(bank => bank.questions.map(question => question.id)))
  const keep = (id: string) => questionIds.has(id)
  const filterRecords = <T>(records: Record<string, T>) => Object.fromEntries(Object.entries(records).filter(([id]) => keep(id)))
  const sessions = data.sessions.flatMap(session => {
    const order = session.order.filter(keep)
    if (!order.length) return []
    if (order.length === session.order.length) return [session]
    const position = Math.min(session.order.slice(0, session.position).filter(keep).length, order.length - 1)
    const sameQuestion = order[position] === session.order[session.position]
    const parked = session.parked && filterRecords(session.parked)
    const pending = parked?.[order[position]]
    if (parked) delete parked[order[position]]
    return [{ ...session, order, position, parked,
      draft: sameQuestion ? session.draft : pending?.draft ?? [],
      retrying: sameQuestion ? session.retrying : pending?.retrying,
      ...(session.optionOrder && { optionOrder: filterRecords(session.optionOrder) }),
      ...(session.exam && { exam: { ...session.exam, responses: filterRecords(session.exam.responses) } }),
    }]
  })
  return {
    ...data, banks, sessions,
    attempts: data.attempts.filter(attempt => keep(attempt.questionId)),
    favorites: data.favorites.filter(keep), unsure: data.unsure.filter(keep),
    notes: filterRecords(data.notes), aiExplanations: filterRecords(data.aiExplanations),
  }
}

export const accuracyLimits = [20, 40, 60, 80, 85, 90, 95, 100]

export function getWeakIds(attempts: Attempt[], bankId: string, maxAccuracy: number) {
  const counts = new Map<string, { correct: number; total: number }>()
  for (const attempt of attempts) {
    if (attempt.bankId !== bankId || attempt.outcome === 'ungraded') continue
    const count = counts.get(attempt.questionId) ?? { correct: 0, total: 0 }
    count.total++
    if (attempt.outcome === 'correct') count.correct++
    counts.set(attempt.questionId, count)
  }
  const ids = new Set<string>()
  for (const [id, { correct, total }] of counts) {
    if (correct < total && correct * 100 <= maxAccuracy * total) ids.add(id)
  }
  return ids
}

export function getWrongIds(attempts: Attempt[]) {
  const latest = new Map<string, Attempt>()
  for (const attempt of attempts) {
    if (attempt.outcome === 'ungraded') continue
    if ((latest.get(attempt.questionId)?.at ?? -Infinity) <= attempt.at) latest.set(attempt.questionId, attempt)
  }
  return new Set([...latest.values()].filter(attempt => attempt.outcome === 'wrong').map(attempt => attempt.questionId))
}

export function summarize(attempts: Attempt[]) {
  let correct = 0
  let wrong = 0
  for (const attempt of attempts) {
    if (attempt.outcome === 'correct') correct++
    if (attempt.outcome === 'wrong') wrong++
  }
  return { total: attempts.length, correct, wrong, accuracy: correct + wrong ? correct * 100 / (correct + wrong) : null }
}

export type HistoryPeriod = 'all' | 'week' | 'month' | 'year'

export function firstAnswerDate(attempts: Attempt[], today = new Date()) {
  return new Date(attempts.reduce((first, attempt) => Math.min(first, attempt.at), today.getTime()))
}

export function answerHistory(attempts: Attempt[], period: HistoryPeriod, focus: Date, today = new Date()) {
  const first = firstAnswerDate(attempts, today)
  const year = focus.getFullYear()
  const month = focus.getMonth()
  const monday = focus.getDate() - (focus.getDay() + 6) % 7
  const start = period === 'week' ? new Date(year, month, monday)
    : period === 'month' ? new Date(year, month, 1)
    : period === 'year' ? new Date(year, 0, 1)
    : new Date(first.getFullYear(), first.getMonth(), first.getDate())
  const end = period === 'week' ? new Date(year, month, monday + 7)
    : period === 'month' ? new Date(year, month + 1, 1)
    : period === 'year' ? new Date(year + 1, 0, 1)
    : new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
  const unit = period === 'year' || period === 'all' ? 'month' : 'day'
  const bucketDate = (date: Date, offset = 0) => {
    const y = date.getFullYear()
    const m = date.getMonth()
    if (unit === 'month') return new Date(y, m + offset, 1)
    return new Date(y, m, date.getDate() + offset)
  }
  const buckets = new Map<number, Attempt[]>()
  for (let date = bucketDate(start); date < end; date = bucketDate(date, 1)) {
    buckets.set(date.getTime(), [])
  }
  const entries = attempts.filter(item => item.at >= start.getTime() && item.at < end.getTime() && item.at <= today.getTime())
    .sort((a, b) => b.at - a.at)
  const days = new Set<number>()
  for (const item of entries) {
    const date = new Date(item.at)
    buckets.get(bucketDate(date).getTime())!.push(item)
    days.add(date.setHours(0, 0, 0, 0))
  }
  const groups: Array<ReturnType<typeof summarize> & { date: Date; through?: Date; records: Attempt[] }> = []
  for (const [time, records] of buckets) {
    const previous = groups.at(-1)
    if (period === 'all' && !records.length && previous?.total === 0) {
      previous.through = new Date(time)
    } else {
      groups.push({ date: new Date(time), records, ...summarize(records) })
    }
  }
  return { start, end, first, unit, groups, entries, days: days.size, ...summarize(entries) }
}

export function recentDays(attempts: Attempt[], today = new Date()) {
  const sameDay = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index)
    return {
      key: sameDay(date), label: index === 6 ? '今天' : `${date.getMonth() + 1}/${date.getDate()}`,
      total: 0, correct: 0, wrong: 0,
    }
  })
  const byDate = new Map(days.map(day => [day.key, day]))
  for (const attempt of attempts) {
    const day = byDate.get(sameDay(new Date(attempt.at)))
    if (!day) continue
    day.total++
    if (attempt.outcome === 'correct') day.correct++
    if (attempt.outcome === 'wrong') day.wrong++
  }
  return days
}
