import { ArrowLeft, ArrowRight, Check, Grid3X3, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { kinds, objectiveKinds, summarize, type Attempt, type ExamQuota, type Question, type Session } from '../study/model'
import { Dialog, QuestionAttemptStats, QuestionOverview, type BankOverviewStats } from './ui'
import { useQuestionSwipe } from './useQuestionSwipe'

export function ExamSetup({ counts, onStart, onClose }: {
  counts: ExamQuota; onStart: (quota: ExamQuota, minutes: number) => void; onClose: () => void
}) {
  const [quota, setQuota] = useState<ExamQuota>(() => Object.fromEntries(objectiveKinds.map(kind => [kind, Math.min(10, counts[kind] ?? 0)])))
  const [minutes, setMinutes] = useState(30)
  const total = objectiveKinds.reduce((sum, kind) => sum + (quota[kind] ?? 0), 0)
  return <Dialog title="设置模拟考试" onClose={onClose}>
    <form className="exam-fields" onSubmit={event => { event.preventDefault(); if (total) onStart(quota, minutes) }}>
      {objectiveKinds.filter(kind => counts[kind]).map(kind => <label className="field" key={kind}>
        {kinds[kind]}（可选 {counts[kind]} 题）
        <input type="number" inputMode="numeric" min={0} max={counts[kind]} required value={quota[kind] ?? 0}
          onChange={event => setQuota({ ...quota, [kind]: Number(event.target.value) })} />
      </label>)}
      <label className="field">考试时长（分钟）
        <input type="number" inputMode="numeric" min={1} max={180} required value={minutes || ''} onChange={event => setMinutes(Number(event.target.value))} />
      </label>
      <p className="muted">共 {total} 题，交卷后可查看得分和解析。</p>
      <div className="actions"><button className="button primary" disabled={!total}>开始考试<ArrowRight size={17} /></button></div>
    </form>
  </Dialog>
}

export function ExamScreen({ session, question, title, attempts, overviewStats, direction, questionHistory, onClose, onJump, onAnswer, onFinish }: {
  session: Session; question: Question; title: string; attempts: Attempt[]; onClose: () => void
  overviewStats?: BankOverviewStats
  direction?: 'next' | 'previous'; questionHistory: Attempt[]
  onJump: (position: number) => void; onAnswer: (response: string[]) => void; onFinish: () => void
}) {
  const [now, setNow] = useState(Date.now)
  const [overview, setOverview] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [review, setReview] = useState(false)
  const swipe = useQuestionSwipe(session.position, session.order.length, onJump)
  useEffect(() => {
    if (session.finished) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [session.finished])
  if (!session.exam) return null
  const { endsAt, responses } = session.exam
  const current = session.position
  const total = session.order.length
  const answered = new Set(Object.keys(responses).filter(id => responses[id]?.length))
  const result = summarize(attempts)
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000))
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  const response = responses[question.id] ?? []
  const attempt = attempts.find(item => item.questionId === question.id)

  const overviewDialog = overview && <QuestionOverview order={session.order} position={current}
    attempts={session.finished ? attempts : undefined} answers={answered} onClose={() => setOverview(false)}
    bankStats={overviewStats}
    onJump={position => { onJump(position); if (session.finished) setReview(true) }} />

  if (session.finished && !review) return <div className="narrow-page practice-page">
    <section className="panel practice-summary">
      <span className="icon-tile"><Check size={26} /></span><h1>模拟考试成绩</h1><p>{title}</p>
      <div className="summary-numbers">
        <div><strong>{Math.round(result.correct * 100 / total)}</strong><span>得分（满分 100）</span></div>
        <div><strong>{result.correct} / {total}</strong><span>答对</span></div>
        <div><strong>{total - result.total}</strong><span>未答</span></div>
      </div>
      <div className="actions centered">
        <button className="button secondary" onClick={onClose}>返回题库</button>
        <button className="button primary" onClick={() => setOverview(true)}><Grid3X3 size={17} />查看答卷</button>
      </div>
    </section>
    {overviewDialog}
  </div>

  return <div className="narrow-page practice-page">
    <div className="practice-top">
      <button className="icon-button" aria-label={session.finished ? '返回成绩' : '返回题库'}
        onClick={session.finished ? () => setReview(false) : onClose}><ArrowLeft size={22} /></button>
      <div><strong>{title}</strong><small>{session.finished ? '查看答卷' : '模拟考试'}</small></div>
      {!session.finished && <span className={'exam-clock' + (seconds <= 60 ? ' ending' : '')} role="timer" aria-label="剩余时间">
        <Timer size={17} />{clock}
      </span>}
    </div>
    <div className="practice-progress">
      <div className="progress-track" role="progressbar" aria-label="考试进度" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered.size}>
        <span style={{ width: `${answered.size * 100 / total}%` }} />
      </div>
      <button className="overview-trigger" onClick={() => setOverview(true)}><Grid3X3 size={17} />题目总览 <strong>{current + 1} / {total}</strong></button>
    </div>
    <article key={question.id} className={'panel question-card practice-swipe' + (direction ? ` question-slide-${direction}` : '')} {...swipe}>
      <span className="question-kind">{kinds[question.kind]}</span>
      <h1 className="question-text">{question.prompt}</h1>
      <div className="options" role="group" aria-label="考试选项">
        {question.choices.map(option => {
          const picked = response.includes(option.key)
          const correct = session.finished && question.answer.includes(option.key)
          const style = correct ? ' correct' : picked ? session.finished ? ' incorrect' : ' picked' : ''
          return <button key={option.key} className={'option' + style} aria-pressed={picked} disabled={session.finished || seconds === 0}
            onClick={() => onAnswer(question.kind === 'multiple'
              ? picked ? response.filter(key => key !== option.key) : [...response, option.key]
              : [option.key])}>
            <span className="option-key" aria-hidden={question.kind === 'boolean' || undefined}>{option.key}</span>
            <span className="option-copy">{option.text}</span>
          </button>
        })}
      </div>
    </article>
    {session.finished && <section className="explanation ai-explanation">
      <h3>{attempt?.outcome === 'correct' ? '答对' : attempt?.outcome === 'wrong' ? '答错' : attempt ? '已提交' : '未答'}</h3>
      <p>你的答案：{response.map(key => question.choices.find(choice => choice.key === key)?.text ?? key).join('、') || '未作答'}</p>
      {question.explanation && <p className="question-text">{question.explanation}</p>}
      <QuestionAttemptStats attempts={questionHistory} />
    </section>}
    <div className="practice-actions">
      <button className="button secondary" disabled={current === 0} onClick={() => onJump(current - 1)}><ArrowLeft size={17} />上一题</button>
      <button className="button secondary" disabled={current + 1 === total} onClick={() => onJump(current + 1)}>下一题<ArrowRight size={17} /></button>
      {!session.finished && <button className="button primary" onClick={() => setConfirm(true)}>交卷</button>}
    </div>
    {overviewDialog}
    {confirm && !session.finished && <Dialog title="提交试卷？" onClose={() => setConfirm(false)}>
      <p>{answered.size === total ? '已答完所有题目。' : `还有 ${total - answered.size} 道题未作答。`}</p>
      <div className="actions"><button className="button secondary" onClick={() => setConfirm(false)}>继续考试</button>
        <button className="button primary" onClick={() => { setConfirm(false); onFinish(); window.scrollTo(0, 0) }}>确认交卷</button></div>
    </Dialog>}
  </div>
}
