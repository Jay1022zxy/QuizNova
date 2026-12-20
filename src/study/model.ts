export type QuestionKind = 'single' | 'multiple' | 'boolean' | 'text'
export type PracticeMode = 'ordered' | 'shuffle' | 'draw' | 'wrong' | 'favorite'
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
}

export interface Question extends DraftQuestion {
  id: string
}

export interface Bank {
  id: string
  name: string
  source: 'sample' | 'pdf' | 'docx' | 'tijing'
  questions: Question[]
}

export interface Session {
  id: string
  bankId: string | null
  mode: PracticeMode
  order: string[]
  position: number
  draft: string[]
  finished: boolean
  updatedAt: number
  retrying?: boolean
  kind?: QuestionKind
  parked?: Record<string, PendingAnswer>
}

export interface PendingAnswer {
  draft: string[]
  retrying?: boolean
}

export interface AiExplanation {
  text: string
  cost: number | null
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
  notes: Record<string, string>
  aiExplanations: Record<string, AiExplanation>
}

export const kinds: Record<QuestionKind, string> = {
  single: '单选题', multiple: '多选题', boolean: '判断题', text: '填空 / 简答',
}

export const modes: Record<PracticeMode, string> = {
  ordered: '顺序练习', shuffle: '随机练习', draw: '抽题练习', wrong: '错题复习', favorite: '收藏练习',
}

export const booleanChoices: Choice[] = [
  { key: 'T', text: '正确' }, { key: 'F', text: '错误' },
]

export function makeId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(3)), part => part.toString(36)).join('-')
}

function shuffle(ids: string[]) {
  const order = [...ids]
  for (let index = order.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const current = order[index]
    order[index] = order[swapIndex]
    order[swapIndex] = current
  }
  return order
}

export function createSession(ids: string[], mode: PracticeMode, bankId: string | null, count = ids.length, kind?: QuestionKind): Session {
  const order = mode === 'ordered' ? [...ids] : shuffle(ids)
  return {
    id: makeId(), bankId, mode, order: order.slice(0, count), position: 0,
    draft: [], finished: false, updatedAt: Date.now(), ...(kind && { kind }),
  }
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

export function getWrongIds(attempts: Attempt[]) {
  const wrong = new Set<string>()
  for (const attempt of attempts) {
    if (attempt.outcome === 'wrong') wrong.add(attempt.questionId)
    if (attempt.outcome === 'correct') wrong.delete(attempt.questionId)
  }
  return wrong
}

export function summarize(attempts: Attempt[]) {
  let correct = 0
  let wrong = 0
  for (const attempt of attempts) {
    if (attempt.outcome === 'correct') correct++
    if (attempt.outcome === 'wrong') wrong++
  }
  return { total: attempts.length, correct, wrong, accuracy: correct + wrong ? Math.round(correct * 100 / (correct + wrong)) : null }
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
