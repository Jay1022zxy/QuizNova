import {
  ArrowLeft, ArrowRight, ChartNoAxesColumnIncreasing, Check, CircleCheck,
  CircleX, ClipboardList, Lightbulb, PencilLine, RotateCcw, Star,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { kinds, modes, summarize, type Attempt, type Question, type Session } from '../study/model'
import { QuestionEditDialog } from './QuestionEditor'

function Explanation({ question, note, onNote }: { question: Question; note: string; onNote: (value: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(note)
  return (
    <section className="explanation">
      <div className="panel-heading">
        <h3><Lightbulb size={19} />题目解析</h3>
        {!editing && <button className="text-button" onClick={() => { setText(note); setEditing(true) }}>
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
  onClose: () => void
  onStats: () => void
  onFavorite: () => void
  onEdit: (updated: Question) => void
  onDraft: (answer: string[]) => void
  onAnswer: (answer: string[]) => void
  onSelfMark: (correct: boolean) => void
  onNote: (value: string) => void
  onNext: () => void
  onRedo: () => void
}

export function PracticeScreen({
  session, title, question, attempts, favorite, note, onClose, onStats,
  onFavorite, onEdit, onDraft, onAnswer, onSelfMark, onNote, onNext, onRedo,
}: PracticeProps) {
  const [editing, setEditing] = useState(false)
  const attempt = attempts.find(item => item.questionId === question.id)
  const feedback = useRef<HTMLDivElement>(null)
  const answered = Boolean(attempt)
  useEffect(() => {
    if (!answered || !feedback.current) return
    const top = feedback.current.getBoundingClientRect().top
    if (top > window.innerHeight - 120) feedback.current.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [answered])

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
    if (question.kind !== 'multiple') onAnswer([key])
    else onDraft(session.draft.includes(key) ? session.draft.filter(item => item !== key) : [...session.draft, key])
  }

  const selection = attempt?.response ?? session.draft
  const isText = question.kind === 'text'
  const answerText = isText ? question.answer[0] : question.kind === 'boolean'
    ? question.choices.find(option => option.key === question.answer[0])?.text
    : question.answer.join('、')
  const last = session.position + 1 === session.order.length

  return (
    <div className="narrow-page practice-page">
      <div className="practice-top">
        <button className="icon-button" onClick={onClose} aria-label="暂停练习并返回"><ArrowLeft size={22} /></button>
        <div><strong>{title}</strong><small>{modes[session.mode]}</small></div>
        <button className="icon-button" onClick={onStats} aria-label="查看学习统计"><ChartNoAxesColumnIncreasing size={21} /></button>
        <button className={'icon-button star-button' + (favorite ? ' checked' : '')} onClick={onFavorite}
          aria-pressed={favorite} aria-label={favorite ? '取消收藏' : '收藏本题'}><Star size={22} fill={favorite ? 'currentColor' : 'none'} /></button>
      </div>
      <div className="practice-progress">
        <div className="progress-track" role="progressbar" aria-label="练习进度" aria-valuenow={attempts.length} aria-valuemax={session.order.length} aria-valuemin={0}>
          <span style={{ width: (attempts.length / session.order.length * 100) + '%' }} />
        </div>
        <strong>{session.position + 1}<span> / {session.order.length}</span></strong>
      </div>
      <article className="panel question-card">
        <div className="question-tools">
          <span className="question-kind">{kinds[question.kind]}</span>
          <button className="text-button" onClick={() => setEditing(true)}><PencilLine size={16} />编辑本题</button>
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
                <span className="option-key">{question.kind === 'boolean' ? (option.key === 'T' ? '✓' : '×') : option.key}</span>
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
            <button className="button secondary" onClick={() => onSelfMark(true)}>答对</button></div>}
        <Explanation question={question} note={note} onNote={onNote} />
      </div>}

      <div className="practice-actions">
        {answered
          ? <>
            <button className="button secondary" onClick={onRedo}><RotateCcw size={17} />本题重做</button>
            <button className="button primary" onClick={onNext}>{last ? '完成练习' : '下一题'}<ArrowRight size={18} /></button>
          </>
          : (question.kind === 'multiple' || isText) && <button className="button primary"
            disabled={!session.draft.some(value => value.trim())} onClick={() => onAnswer(session.draft)}>提交答案<ArrowRight size={18} /></button>}
      </div>
      {editing && <QuestionEditDialog question={question} onSave={onEdit} onClose={() => setEditing(false)} />}
    </div>
  )
}
