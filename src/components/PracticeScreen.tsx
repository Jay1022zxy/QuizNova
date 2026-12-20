import {
  ArrowLeft, ArrowRight, ChartNoAxesColumnIncreasing, Check, CircleCheck,
  CircleX, ClipboardList, Grid3X3, Lightbulb, PencilLine, RotateCcw, Star,
} from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, type TouchEvent } from 'react'
import { grade, kinds, modes, summarize, type AiExplanation, type Attempt, type Question, type Session } from '../study/model'
import { QuestionEditDialog } from './QuestionEditor'
import { Dialog } from './ui'

function Explanation({ question, note, onNote, onEditStart }: {
  question: Question; note: string; onNote: (value: string) => void; onEditStart: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(note)
  return (
    <section className="explanation">
      <div className="panel-heading">
        <h3><Lightbulb size={19} />题目解析</h3>
        {!editing && <button className="text-button" onClick={() => { onEditStart(); setText(note); setEditing(true) }}>
          <PencilLine size={15} />{note ? '编辑笔记' : question.explanation ? '补充笔记' : '添加解析'}
        </button>}
      </div>
      {question.explanation && <p className="question-text">{question.explanation}</p>}
      {!question.explanation && !note && !editing && <p className="muted">这道题暂时没有解析。</p>}
      {note && !editing && <div className={question.explanation ? 'private-note' : ''}>
        {question.explanation && <small>我的笔记</small>}
        <p className="question-text">{note}</p>
      </div>}
      {editing && <form onSubmit={event => {
        event.preventDefault()
        onNote(text.trim())
        setEditing(false)
      }}>
        <label className="field">{question.explanation ? '我的笔记' : '我的解析'}
          <textarea autoFocus rows={3} value={text} onChange={event => setText(event.target.value)} placeholder="写下这道题的解题思路…" />
        </label>
        <div className="actions">
          <button type="button" className="button secondary" onClick={() => setEditing(false)}>取消</button>
          <button className="button primary" type="submit">保存解析</button>
        </div>
      </form>}
    </section>
  )
}

interface PracticeProps {
  session: Session
  title: string
  question: Question
  attempts: Attempt[]
  favorite: boolean
  note: string
  autoNext: boolean
  delayMs: number
  hasApiKey: boolean
  aiExplanation?: AiExplanation
  onClose: () => void
  onStats: () => void
  onFavorite: () => void
  onEdit: (updated: Question) => void
  onDraft: (answer: string[]) => void
  onAnswer: (answer: string[]) => void
  onSelfMark: (correct: boolean) => void
  onNote: (value: string) => void
  onSettings: () => void
  onExplain: () => Promise<AiExplanation>
  onJump: (position: number) => void
  onNext: () => void
  onRedo: () => void
}

export function PracticeScreen({
  session, title, question, attempts, favorite, note, autoNext, delayMs, hasApiKey, aiExplanation, onClose, onStats,
  onFavorite, onEdit, onDraft, onAnswer, onSelfMark, onNote, onSettings, onExplain, onJump, onNext, onRedo,
}: PracticeProps) {
  const [editing, setEditing] = useState(false)
  const [overview, setOverview] = useState(false)
  const [advancing, setAdvancing] = useState(false)
  const [showAi, setShowAi] = useState(false)
  const [pending, setPending] = useState(false)
  const [aiError, setAiError] = useState('')
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const aiPanel = useRef<HTMLElement>(null)
  const currentNumber = useRef<HTMLButtonElement>(null)
  const attempt = attempts.find(item => item.questionId === question.id)
  const feedback = useRef<HTMLDivElement>(null)
  const answered = Boolean(attempt)
  const advance = useEffectEvent(() => { setAdvancing(false); onNext() })
  useEffect(() => {
    if (!answered || !feedback.current || (autoNext && attempt?.outcome === 'correct')) return
    const top = feedback.current.getBoundingClientRect().top
    if (top > window.innerHeight - 120) feedback.current.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [answered, attempt?.outcome, autoNext])
  useEffect(() => {
    if (!advancing || attempt?.outcome !== 'correct' || session.finished) return
    const timer = window.setTimeout(advance, delayMs)
    return () => window.clearTimeout(timer)
  }, [advancing, attempt?.outcome, delayMs, session.finished])
  useEffect(() => {
    if (overview) currentNumber.current?.scrollIntoView({ block: 'nearest' })
  }, [overview])
  useEffect(() => {
    if (!showAi) return
    aiPanel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [showAi, aiExplanation, aiError])

  const result = summarize(attempts)
  if (session.finished) return (
    <div className="narrow-page practice-page">
      <section className="panel practice-summary">
        <span className="icon-tile"><Check size={27} /></span>
        <h1>本轮练习完成</h1>
        <p>{title} · {modes[session.mode]}</p>
        <div className="summary-numbers">
          <div><strong>{result.total}</strong><span>作答</span></div>
          <div><strong>{result.correct}</strong><span>答对</span></div>
          <div><strong>{result.accuracy === null ? '—' : result.accuracy + '%'}</strong><span>正确率</span></div>
        </div>
        <div className="actions centered">
          <button className="button secondary" onClick={onStats}>查看学习统计</button>
          <button className="button primary" onClick={onClose}>完成</button>
        </div>
      </section>
    </div>
  )

  function choose(key: string) {
    if (answered) return
    if (question.kind !== 'multiple') submit([key])
    else onDraft(session.draft.includes(key) ? session.draft.filter(item => item !== key) : [...session.draft, key])
  }

  function submit(response: string[]) {
    onAnswer(response)
    if (autoNext && !showAi && grade(question, response) === 'correct') setAdvancing(true)
  }

  async function openAi() {
    setAdvancing(false)
    setShowAi(true)
    if (!hasApiKey || aiExplanation || pending) return
    setPending(true)
    setAiError('')
    try {
      await onExplain()
    } catch (error) {
      setAiError(error instanceof Error ? error.message : '暂时无法取得 AI 解析。')
    } finally {
      setPending(false)
    }
  }

  function startSwipe(event: TouchEvent<HTMLDivElement>) {
    touchStart.current = null
    if (event.touches.length !== 1 || (event.target as HTMLElement).closest('input, textarea, select, a, label, [contenteditable]')) return
    const point = event.touches[0]
    if (point.clientX < 20 || point.clientX > window.innerWidth - 20) return
    touchStart.current = { x: point.clientX, y: point.clientY }
  }

  function endSwipe(event: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const end = event.changedTouches[0]
    const dx = end.clientX - start.x
    const dy = end.clientY - start.y
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    const next = session.position + (dx > 0 ? -1 : 1)
    if (next < 0 || next >= session.order.length) return
    setAdvancing(false)
    onJump(next)
  }

  const selection = attempt?.response ?? session.draft
  const isText = question.kind === 'text'
  const answerText = isText ? question.answer[0] : question.kind === 'boolean'
    ? question.choices.find(option => option.key === question.answer[0])?.text
    : question.answer.join('、')
  const last = session.position + 1 === session.order.length
  const overviewOutcomes = overview ? new Map(attempts.map(item => [item.questionId, item.outcome])) : new Map<string, Attempt['outcome']>()

  return (
    <div className="narrow-page practice-page">
      <div className="practice-top">
        <button className="icon-button" onClick={onClose} aria-label="暂停练习并返回"><ArrowLeft size={22} /></button>
        <div><strong>{title}</strong><small>{session.kind ? kinds[session.kind] + '专项' : modes[session.mode]}</small></div>
        <button className="icon-button" onClick={onStats} aria-label="查看学习统计"><ChartNoAxesColumnIncreasing size={21} /></button>
        <button className={'icon-button star-button' + (favorite ? ' checked' : '')} onClick={onFavorite}
          aria-pressed={favorite} aria-label={favorite ? '取消收藏' : '收藏本题'}><Star size={22} fill={favorite ? 'currentColor' : 'none'} /></button>
      </div>
      <div className="practice-progress">
        <div className="progress-track" role="progressbar" aria-label="练习进度" aria-valuenow={attempts.length} aria-valuemax={session.order.length} aria-valuemin={0}>
          <span style={{ width: (attempts.length / session.order.length * 100) + '%' }} />
        </div>
        <button className="overview-trigger" aria-label={`题目总览，当前第 ${session.position + 1} 题，共 ${session.order.length} 题`}
          onClick={() => { setAdvancing(false); setOverview(true) }}><Grid3X3 size={17} />
          <span className="overview-label">题目总览</span>
          <strong>{session.position + 1}<span> / {session.order.length}</span></strong>
        </button>
      </div>
      <div className="practice-swipe" onTouchStart={startSwipe} onTouchEnd={endSwipe} onTouchCancel={() => { touchStart.current = null }}>
      <article className="panel question-card">
        <div className="question-tools">
          <span className="question-kind">{kinds[question.kind]}</span>
          <div className="question-tools-actions">
            <button className="text-button" aria-expanded={showAi} onClick={() => {
              if (showAi) setShowAi(false)
              else void openAi()
            }}><Lightbulb size={16} />AI 解析</button>
            <button className="text-button" onClick={() => { setAdvancing(false); setEditing(true) }}><PencilLine size={16} />编辑本题</button>
          </div>
        </div>
        <h1 className="question-text">{question.prompt}</h1>
        {isText
          ? <label className="field response-field">我的答案<textarea rows={4} value={selection[0] ?? ''} readOnly={answered}
            placeholder="写下你的答案…" onChange={event => onDraft([event.target.value])} /></label>
          : <div className="options" role="group" aria-label="答题选项">
            {question.kind === 'multiple' && !answered && <p className="muted">选择所有正确选项，然后提交。</p>}
            {question.choices.map(option => {
              const picked = selection.includes(option.key)
              const correct = answered && question.answer.includes(option.key)
              const wrong = answered && picked && question.answer.length > 0 && !correct
              const style = correct ? ' correct' : wrong ? ' incorrect' : picked ? ' picked' : ''
              return <button key={option.key} className={'option' + style} disabled={answered} aria-pressed={picked} onClick={() => choose(option.key)}>
                <span className="option-key" aria-hidden={question.kind === 'boolean' || undefined}>{question.kind === 'boolean' ? (option.key === 'T' ? '✓' : '×') : option.key}</span>
                <span className="option-copy">{option.text}</span>
                {correct && <CircleCheck size={20} aria-label="正确选项" />}
                {wrong && <CircleX size={20} aria-label="选错" />}
              </button>
            })}
          </div>}
      </article>

      {attempt && <div ref={feedback} className="feedback" aria-live="polite">
        <section className={'result-band ' + attempt.outcome}>
          {attempt.outcome === 'correct' ? <CircleCheck size={21} /> : attempt.outcome === 'wrong' ? <CircleX size={21} /> : <ClipboardList size={21} />}
          <div>
            <strong>{attempt.outcome === 'correct' ? '答对了' : attempt.outcome === 'wrong' ? '答错了' : '已提交'}</strong>
            <p>{answerText ? (isText ? '参考答案：' : '正确答案：') + answerText : '这道题暂未设置参考答案。'}</p>
          </div>
        </section>
        {isText && answerText && attempt.outcome === 'ungraded' &&
          <div className="self-grade"><span>对照答案后自评</span><button className="button secondary" onClick={() => onSelfMark(false)}>答错</button>
            <button className="button secondary" onClick={() => { onSelfMark(true); if (autoNext && !showAi) setAdvancing(true) }}>答对</button></div>}
        {advancing && delayMs > 0 && <button className="text-button stay-button" onClick={() => setAdvancing(false)}>留在本题</button>}
        <Explanation question={question} note={note} onNote={onNote} onEditStart={() => setAdvancing(false)} />
      </div>}
      {showAi && <section className="explanation ai-explanation" ref={aiPanel} aria-live="polite">
        <div className="panel-heading"><h3><Lightbulb size={19} />AI 解析</h3>
          {aiExplanation?.cost != null && <small>本题约 ¥{aiExplanation.cost.toFixed(5)}</small>}
        </div>
        {aiExplanation ? <><p className="question-text">{aiExplanation.text}</p>
          <p className="muted">{aiExplanation.cost === null ? 'DeepSeek 未提供用量，费用暂不可估算。' : '根据 DeepSeek 用量估算，以账户账单为准。'}</p></>
          : pending ? <p className="muted" role="status">正在生成解析…</p>
            : !hasApiKey ? <p>请先填写 DeepSeek API Key。<button className="text-button" onClick={onSettings}>打开设置</button></p>
              : aiError && <p>{aiError}<button className="text-button" onClick={() => void openAi()}>重试</button></p>}
      </section>}
      </div>

      <div className="practice-actions">
        <button className="button secondary" disabled={session.position === 0} onClick={() => {
          setAdvancing(false)
          onJump(session.position - 1)
        }}><ArrowLeft size={17} />上一题</button>
        {answered
          ? <button className="button secondary" onClick={() => { setAdvancing(false); onRedo() }}><RotateCcw size={17} />本题重做</button>
          : (question.kind === 'multiple' || isText) && <button className="button primary"
            disabled={!session.draft.some(value => value.trim())} onClick={() => submit(session.draft)}>提交答案</button>}
        <button className={'button ' + (answered ? 'primary' : 'secondary')} disabled={last && !answered}
          onClick={() => { setAdvancing(false); onNext() }}>
          {last && answered ? result.total < session.order.length ? '继续未答题' : '完成练习' : '下一题'}<ArrowRight size={18} />
        </button>
      </div>
      {overview && <Dialog title="题目总览" onClose={() => setOverview(false)}>
        <div className="overview-stats">
          <span className="overview-correct"><CircleCheck size={18} />答对 {result.correct}</span>
          <span className="overview-wrong"><CircleX size={18} />答错 {result.wrong}</span>
          <span>已答 {result.total} / {session.order.length}</span>
        </div>
        <div className="overview-numbers">
          {session.order.map((id, position) => {
            const outcome = overviewOutcomes.get(id)
            const current = session.position === position
            const status = outcome === 'correct' ? '答对' : outcome === 'wrong' ? '答错' : outcome === 'ungraded' ? '已提交' : '未答'
            return <button key={id} ref={current ? currentNumber : undefined} className={'overview-number ' + (outcome ?? '')}
              aria-current={current ? 'step' : undefined} aria-label={`第 ${position + 1} 题，${status}${current ? '，当前' : ''}`}
              onClick={() => { setOverview(false); if (!current) onJump(position) }}>{position + 1}</button>
          })}
        </div>
      </Dialog>}
      {editing && <QuestionEditDialog question={question} onSave={onEdit} onClose={() => setEditing(false)} />}
    </div>
  )
}
