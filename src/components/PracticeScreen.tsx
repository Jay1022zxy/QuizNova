import {
  ArrowLeft, ArrowRight, Check, CircleCheck,
  CircleX, ClipboardList, Flag, Grid3X3, Languages, Lightbulb, PencilLine, RotateCcw, Star,
} from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, type Ref } from 'react'
import { grade, kinds, modes, practiceChoices, practiceView, summarize, type AiExplanation, type Attempt, type PracticeView, type Question, type Session } from '../study/model'
import { QuestionEditDialog } from './QuestionEditor'
import { Dialog, QuestionAttemptStats, QuestionOverview } from './ui'
import { useQuestionSwipe } from './useQuestionSwipe'
import { useQuestionTranslation } from './useQuestionTranslation'
import { usesAndroidTranslation } from '../study/translation'

const translationBadge = new URL('icons/google-translate-attribution.png', document.baseURI).href

function AiCost({ cost }: { cost: number | null }) {
  return <p className="muted">{cost === null ? 'DeepSeek 未提供用量，费用暂不可估算。'
    : <><span>本题约 ¥{cost.toFixed(5)}</span>，以 DeepSeek 账单为准。</>}</p>
}

function Explanation({ question, note, generated, originalLabels, sectionRef, onNote, onEditStart, onEditAi }: {
  onEditAi: () => void
  question: Question; note: string; onNote: (value: string) => void; onEditStart: () => void
  generated?: AiExplanation; originalLabels: string; sectionRef: Ref<HTMLElement>
}) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(note)
  return (
    <section className="explanation" ref={sectionRef}>
      <div className="panel-heading">
        <h3><Lightbulb size={19} />题目解析</h3>
        {!editing && <button className="text-button" onClick={() => { onEditStart(); setText(note); setEditing(true) }}>
          <PencilLine size={15} />{note ? '编辑笔记' : question.explanation ? '补充笔记' : '添加解析'}
        </button>}
      </div>
      {originalLabels && (question.explanation || note) && <p className="muted">{originalLabels}</p>}
      {question.explanation && <p className="question-text">{question.explanation}</p>}
      {generated && <>
        <AiCost cost={generated.cost} />
        <button className="text-button" onClick={onEditAi}><PencilLine size={15} />编辑 AI 解析</button>
      </>}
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
  unsure: boolean
  note: string
  autoNext: boolean
  delayMs: number
  hasApiKey: boolean
  aiExplanation?: AiExplanation
  direction?: 'next' | 'previous'
  questionHistory: Attempt[]
  onClose: () => void
  onStats: () => void
  onFavorite: () => void
  onUnsure: () => void
  onEdit: (updated: Question) => void
  onDraft: (answer: string[]) => void
  onAnswer: (answer: string[]) => void
  onSelfMark: (correct: boolean) => void
  onNote: (value: string) => void
  onToggleAnswer: () => void
  onViewChange: (view: PracticeView) => void
  onSettings: () => void
  onExplain: () => Promise<AiExplanation>
  onEditAi: (text: string) => void
  onJump: (position: number) => void
  onNext: () => void
  onRedo: () => void
  onRestart: () => void
}

export function PracticeScreen({
  session, title, question, attempts, favorite, unsure, note, autoNext, delayMs, hasApiKey, aiExplanation, onEditAi,
  direction, questionHistory, onClose, onStats,
  onFavorite, onUnsure, onEdit, onDraft, onAnswer, onSelfMark, onNote, onToggleAnswer, onViewChange, onSettings, onExplain, onJump, onNext, onRedo, onRestart,
}: PracticeProps) {
  const [editing, setEditing] = useState(false)
  const [overview, setOverview] = useState(false)
  const [advancing, setAdvancing] = useState(false)
  const [showAi, setShowAi] = useState(false)
  const [aiDraft, setAiDraft] = useState<string | null>(null)
  function editAi() {
    if (!aiExplanation) return
    setAdvancing(false)
    setAiDraft(aiExplanation.text)
  }
  const [pending, setPending] = useState(false)
  const [aiError, setAiError] = useState('')
  const translation = useQuestionTranslation(question)
  const swipe = useQuestionSwipe(session.position, session.order.length, position => { setAdvancing(false); onJump(position) })
  const aiPanel = useRef<HTMLElement>(null)
  const explanationPanel = useRef<HTMLElement>(null)
  const memorizing = practiceView(session) === 'memorize'
  const attempt = memorizing ? undefined : attempts.find(item => item.questionId === question.id)
  const feedback = useRef<HTMLDivElement>(null)
  const answered = Boolean(attempt)
  const reveal = memorizing && !session.answersHidden
  const showSolution = answered || reveal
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
    if (!showAi) return
    const section = showSolution && aiExplanation ? explanationPanel.current : aiPanel.current
    section?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [showAi, aiExplanation, aiError, showSolution])

  const result = summarize(attempts)
  if (session.finished) return (
    <div className="narrow-page practice-page">
      <section className="panel practice-summary">
        <span className="icon-tile"><Check size={27} /></span>
        <h1>{memorizing ? '本轮背题完成' : '本轮练习完成'}</h1>
        <p>{title} · {modes[session.mode]}</p>
        {!memorizing && <div className="summary-numbers">
          <div><strong>{result.total}</strong><span>作答</span></div>
          <div><strong>{result.correct}</strong><span>答对</span></div>
          <div><strong>{result.accuracy === null ? '—' : result.accuracy.toFixed(1) + '%'}</strong><span>正确率</span></div>
        </div>}
        <div className="actions centered">
          {!memorizing && <button className="button secondary" onClick={onStats}>查看学习统计</button>}
          <button className="button primary" onClick={onClose}>完成</button>
        </div>
      </section>
    </div>
  )

  function choose(key: string) {
    if (memorizing || answered) return
    if (question.kind !== 'multiple') submit([key])
    else onDraft(session.draft.includes(key) ? session.draft.filter(item => item !== key) : [...session.draft, key])
  }

  function submit(response: string[]) {
    onAnswer(response)
    if (autoNext && !showAi && grade(question, response) === 'correct') setAdvancing(true)
  }

  function changeView(view: PracticeView) {
    if (view === practiceView(session)) return
    setAdvancing(false)
    setShowAi(false)
    onViewChange(view)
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

  const selection = memorizing ? [] : attempt?.response ?? session.draft
  const isText = question.kind === 'text'
  const optionOrder = session.optionOrder?.[question.id]
  const choices = practiceChoices(question, optionOrder)
  const originalLabels = choices.some(choice => choice.label !== choice.key)
    ? '原题选项对应本轮：' + choices.map(choice => choice.key + ' → ' + choice.label).join('，') : ''
  const answerText = isText ? question.answer[0] : question.kind === 'boolean'
    ? question.choices.find(option => option.key === question.answer[0])?.text
    : originalLabels ? choices.filter(choice => question.answer.includes(choice.key)).map(choice => choice.label).join('、')
      : question.answer.join('、')
  const last = session.position + 1 === session.order.length
  const finishMemo = memorizing && session.mode === 'memorize'
  const progress = memorizing ? session.position + 1 : attempts.length

  return (
    <div className="narrow-page practice-page">
      <div className="practice-top">
        <button className="icon-button" onClick={onClose} aria-label="暂停练习并返回"><ArrowLeft size={22} /></button>
        <div><strong>{title}</strong><small>{[memorizing ? modes.memorize : session.kind ? kinds[session.kind] + '专项'
          : session.mode === 'memorize' ? modes.ordered : modes[session.mode], question.chapter].filter(Boolean).join(' · ')}</small></div>
        <button className={'icon-button star-button' + (favorite ? ' checked' : '')} onClick={onFavorite}
          aria-pressed={favorite} aria-label={favorite ? '取消收藏' : '收藏本题'}><Star size={22} fill={favorite ? 'currentColor' : 'none'} /></button>
      </div>
      <div className="practice-view-switch" role="group" aria-label="答题或背题">
        <button aria-pressed={!memorizing} onClick={() => changeView('answer')}>答题</button>
        <button aria-pressed={memorizing} onClick={() => changeView('memorize')}>背题</button>
      </div>
      <div className="practice-progress">
        <div className="progress-track" role="progressbar" aria-label={memorizing ? '背题进度' : '练习进度'} aria-valuenow={progress} aria-valuemax={session.order.length} aria-valuemin={0}>
          <span style={{ width: (progress / session.order.length * 100) + '%' }} />
        </div>
        <button className="overview-trigger" aria-label={`题目总览，当前第 ${session.position + 1} 题，共 ${session.order.length} 题`}
          onClick={() => { setAdvancing(false); setOverview(true) }}><Grid3X3 size={17} />
          <span className="overview-label">题目总览</span>
          <strong>{session.position + 1}<span> / {session.order.length}</span></strong>
        </button>
      </div>
      <div className={'practice-swipe' + (direction ? ` question-slide-${direction}` : '')} {...swipe}>
      <article className="panel question-card">
        <div className="question-tools">
          <span className="question-kind">{kinds[question.kind]}</span>
          <div className="question-tools-actions">
            <button className="text-button" aria-expanded={showAi && !(showSolution && aiExplanation)} onClick={() => {
              if (showSolution && aiExplanation) {
                setAdvancing(false)
                explanationPanel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
              } else if (showAi) setShowAi(false)
              else void openAi()
            }}><Lightbulb size={16} />AI 解析</button>
            <button className="text-button" disabled={pending} onClick={() => { setAdvancing(false); setEditing(true) }}><PencilLine size={16} />编辑本题</button>
            <button className={'text-button unsure-button' + (unsure ? ' checked' : '')} aria-pressed={unsure}
              onClick={() => { setAdvancing(false); onUnsure() }}><Flag size={16} fill={unsure ? 'currentColor' : 'none'} />拿不准</button>
          </div>
        </div>
        <h1 className="question-text">{question.prompt}</h1>
        {translation.available && <div className="question-translation">
          <button className="text-button" aria-expanded={Boolean(translation.result)} disabled={translation.pending}
            onClick={() => { setAdvancing(false); void translation.toggle() }}><Languages size={17} />
            {translation.result ? '隐藏译文' : usesAndroidTranslation ? 'Google 翻译' : '翻译'}
          </button>
          {translation.pending && <p className="muted" role="status">正在本地翻译，首次可能需要下载离线语言包。</p>}
          {translation.error && <p className="muted" role="status">{translation.error}</p>}
          {translation.result?.[0] && <p className="translated-text question-text" lang="zh">{translation.result[0]}</p>}
        </div>}
        {isText
          ? !memorizing && <label className="field response-field">我的答案<textarea rows={4} value={selection[0] ?? ''} readOnly={answered}
            placeholder="写下你的答案…" onChange={event => onDraft([event.target.value])} /></label>
          : <div className="options" role="group" aria-label={memorizing ? '背题选项' : '答题选项'}>
            {question.kind === 'multiple' && !memorizing && !answered && <p className="muted">选择所有正确选项，然后提交。</p>}
            {choices.map(option => {
              const picked = selection.includes(option.key)
              const correct = showSolution && question.answer.includes(option.key)
              const wrong = answered && picked && question.answer.length > 0 && !correct
              const style = correct ? ' correct' : wrong ? ' incorrect' : picked ? ' picked' : ''
              const translated = translation.result?.[option.sourceIndex + 1]
              const copy = <><span className="option-key" aria-hidden={question.kind === 'boolean' || undefined}>{question.kind === 'boolean' ? (option.key === 'T' ? '✓' : '×') : option.label}</span>
                <span className="option-copy">{option.text}{translated && <span className="option-translation" lang="zh">{translated}</span>}</span>
                {correct && <CircleCheck size={20} aria-label="正确选项" />}{wrong && <CircleX size={20} aria-label="选错" />}</>
              return memorizing ? <div key={option.key} className={'option' + style}>{copy}</div>
                : <button key={option.key} className={'option' + style} disabled={answered} aria-pressed={picked} onClick={() => choose(option.key)}>{copy}</button>
            })}
          </div>}
        {translation.result && (usesAndroidTranslation
          ? <a className="translation-badge" href="https://translate.google.com/" target="_blank" rel="noreferrer">
            <img src={translationBadge} width={176} height={16} alt="Powered by Google Translate" />
          </a> : <small className="translation-source muted">浏览器本地译文</small>)}
        {memorizing && <QuestionAttemptStats attempts={questionHistory} />}
      </article>

      <div className="practice-review">
        {attempt && <div ref={feedback} className="feedback" aria-live="polite">
          <section className={'result-band ' + attempt.outcome}>
            {attempt.outcome === 'correct' ? <CircleCheck size={21} /> : attempt.outcome === 'wrong' ? <CircleX size={21} /> : <ClipboardList size={21} />}
            <div>
              <strong>{attempt.outcome === 'correct' ? '答对了' : attempt.outcome === 'wrong' ? '答错了' : '已提交'}</strong>
              <p>{answerText ? (isText ? '参考答案：' : '正确答案：') + answerText : '这道题暂未设置参考答案。'}</p>
            </div>
          </section>
          <QuestionAttemptStats attempts={questionHistory} />
          {isText && answerText && attempt.outcome === 'ungraded' &&
            <div className="self-grade"><span>对照答案后自评</span><button className="button secondary" onClick={() => onSelfMark(false)}>答错</button>
              <button className="button secondary" onClick={() => { onSelfMark(true); if (autoNext && !showAi) setAdvancing(true) }}>答对</button></div>}
          {advancing && delayMs > 0 && <button className="text-button stay-button" onClick={() => setAdvancing(false)}>留在本题</button>}
        </div>}
        {showSolution && <div className="solution-details">
          {reveal && <p className="result-band"><strong>{answerText ? `${isText ? '参考答案' : '正确答案'}：${answerText}` : '这道题暂未设置参考答案。'}</strong></p>}
          <Explanation question={question} note={note} generated={aiExplanation} originalLabels={originalLabels} sectionRef={explanationPanel}
            onNote={onNote} onEditStart={() => setAdvancing(false)} onEditAi={editAi} />
        </div>}
        {showAi && !(showSolution && aiExplanation) && <section className="explanation ai-explanation" ref={aiPanel} aria-live="polite">
          <div className="panel-heading"><h3><Lightbulb size={19} />AI 解析</h3></div>
          {aiExplanation ? <>{originalLabels && <p className="muted">{originalLabels}</p>}
            <p className="question-text">{aiExplanation.text}</p><AiCost cost={aiExplanation.cost} /></>
            : pending ? <p className="muted" role="status">正在生成解析…</p>
              : !hasApiKey ? <p>请先填写 DeepSeek API Key。<button className="text-button" onClick={onSettings}>去填写</button></p>
                : aiError && <p>{aiError}<button className="text-button" onClick={() => void openAi()}>重试</button></p>}
        </section>}
      </div>
      </div>

      <div className="practice-actions">
        <button className="button secondary" disabled={session.position === 0} onClick={() => {
          setAdvancing(false)
          onJump(session.position - 1)
        }}><ArrowLeft size={17} />上一题</button>
        {memorizing ? <button className="button secondary" aria-expanded={reveal} onClick={() => {
          if (reveal) setShowAi(false)
          onToggleAnswer()
        }}>{reveal ? '隐藏答案' : '显示答案'}</button> : answered
          ? <button className="button secondary" onClick={() => { setAdvancing(false); onRedo() }}><RotateCcw size={17} />本题重做</button>
          : (question.kind === 'multiple' || isText) && <button className="button primary"
            disabled={!session.draft.some(value => value.trim())} onClick={() => submit(session.draft)}>提交答案</button>}
        <button className={'button ' + (answered || memorizing ? 'primary' : 'secondary')} disabled={last && !answered && !finishMemo}
          onClick={() => { setAdvancing(false); onNext() }}>
          {last && finishMemo ? '完成背题' : last && answered ? result.total < session.order.length ? '继续未答题' : '完成练习' : '下一题'}<ArrowRight size={18} />
        </button>
      </div>
      {overview && <QuestionOverview mode={session.mode} order={session.order} position={session.position} attempts={attempts}
        memorizing={memorizing} onRestart={memorizing ? undefined : onRestart}
        onClose={() => setOverview(false)} onJump={position => { if (position !== session.position) onJump(position) }} />}
      {editing && <QuestionEditDialog question={question} onSave={onEdit} onClose={() => setEditing(false)} />}
      {aiDraft !== null && <Dialog title="编辑 AI 解析" onClose={() => setAiDraft(null)}>
        <form onSubmit={event => {
          event.preventDefault()
          const text = aiDraft.trim()
          if (!text) return
          if (text !== aiExplanation?.text) onEditAi(text)
          setAiDraft(null)
        }}>
          <textarea aria-label="AI 解析内容" rows={9} value={aiDraft} onChange={event => setAiDraft(event.target.value)} />
          <div className="actions">
            <button type="button" className="button secondary" onClick={() => setAiDraft(null)}>取消</button>
            <button type="submit" className="button primary" disabled={!aiDraft.trim()}>保存解析</button>
          </div>
        </form>
      </Dialog>}
    </div>
  )
}
