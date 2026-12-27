import {
  ArrowDownToLine, ArrowLeft, BookCopy, BookOpen, ChartNoAxesColumnIncreasing,
  Check, ChevronRight, CircleCheck, CircleHelp, CircleX, FileText, Flag, RotateCcw, Square, SquareCheck, Star, X,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { modes, recentDays, summarize, type Attempt, type Bank, type PracticeMode } from '../study/model'
import { useLongPress } from './useLongPress'

export const logoUrl = new URL('icons/icon-192.png', document.baseURI).href

export function Brand() {
  return <span className="brand"><img src={logoUrl} width="34" height="34" alt="" />题境</span>
}

export function EmptyState({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return (
    <section className="panel empty">
      <span className="icon-tile"><BookOpen size={22} /></span>
      <h2>{title}</h2>
      {detail && <p>{detail}</p>}
      {action}
    </section>
  )
}

export function BankIcon({ source }: { source: Bank['source'] }) {
  return <span className="icon-tile">
    {source === 'sample' ? <BookCopy size={21} /> : <FileText size={21} />}
  </span>
}

export function BankRow({ bank, selected, onOpen, onHold }: {
  bank: Bank; selected?: boolean; onOpen: () => void; onHold?: () => void
}) {
  const type = { sample: '示例题库', pdf: 'PDF', docx: 'Word', tijing: '题境题库' }[bank.source]
  const hold = useLongPress(() => onHold?.())
  return (
    <button className={'bank-row' + (onHold ? ' long-press-row' : '') + (selected ? ' batch-selected' : '')}
      aria-pressed={selected} onClick={onOpen} {...hold(bank.id, Boolean(onHold))}>
      <BankIcon source={bank.source} />
      <span className="row-copy"><strong>{bank.name}</strong><small>{bank.pinned && <b>已置顶 · </b>}{type} · {bank.questions.length} 道题</small></span>
      {selected === undefined ? <ChevronRight size={17} className="row-arrow" />
        : selected ? <SquareCheck size={19} className="bank-selection-icon" /> : <Square size={19} className="bank-selection-icon" />}
    </button>
  )
}

export const collectionInfo = {
  wrong: { label: '错题本', icon: CircleHelp, className: 'mistake', empty: '还没有错题', detail: '答错的题会自动收录，答对后移出。' },
  favorite: { label: '收藏夹', icon: Star, className: 'amber', empty: '还没有收藏', detail: '练习时点星标，想复习的题就会出现在这里。' },
  unsure: { label: '待巩固', icon: Flag, className: 'amber', empty: '还没有待巩固题目', detail: '答题时标记「拿不准」，之后可集中复习。' },
}

export function CollectionTile({ type, total, onOpen }: { type: keyof typeof collectionInfo; total: number; onOpen: () => void }) {
  const { label, icon: Icon, className } = collectionInfo[type]
  return <button className="panel collection-tile" onClick={onOpen}>
    <span className={'icon-tile ' + className}><Icon size={21} /></span>
    <span className="row-copy"><strong>{label}</strong><small>{total} 道题</small></span>
    <ChevronRight size={16} className="row-arrow" />
  </button>
}

export function AccuracyCard({ attempts, roundAnswered, onOpen }: { attempts: Attempt[]; roundAnswered?: number; onOpen?: () => void }) {
  const { accuracy } = summarize(attempts)
  return (
    <section className="panel accuracy-card">
      <div className="panel-heading">
        <h2><ChartNoAxesColumnIncreasing size={19} />练习概况</h2>
        {onOpen && <button className="text-button muted-button" onClick={onOpen} aria-label="查看学习统计"><ChevronRight size={19} /></button>}
      </div>
      <div className="accuracy-numbers">
        <div><span>{roundAnswered === undefined ? '累计作答' : '本轮作答'}</span><strong>{roundAnswered ?? attempts.length}<small>题</small></strong></div>
        <div><span>{roundAnswered === undefined ? '正确率' : '本轮正确率'}</span><strong>{accuracy?.toFixed(1) ?? '—'}{accuracy !== null && <small>%</small>}</strong></div>
      </div>
    </section>
  )
}

export function WeekChart({ attempts }: { attempts: Attempt[] }) {
  const days = recentDays(attempts)
  const [selected, setSelected] = useState(6)
  const active = days[selected]
  const max = Math.max(1, ...days.map(day => day.total))
  const weekTotal = days.reduce((total, day) => total + day.total, 0)

  return (
    <section className="panel week-card">
      <div className="panel-heading"><h2>近七天练习</h2><span className="weekly-total">共 {weekTotal} 题</span></div>
      <div className="chart" aria-label="近七天每日答题数">
        {days.map((day, index) =>
          <button key={day.key} className={'chart-day' + (index === selected ? ' selected' : '')}
            onClick={() => setSelected(index)} aria-pressed={index === selected}
            aria-label={day.label + '，作答 ' + day.total + ' 题'}>
            <span className="bar-track"><span className="bar-value" style={{ height: (day.total / max * 100) + '%' }} /></span>
            <span>{day.label}</span>
          </button>
        )}
      </div>
      <div className="chart-caption" aria-live="polite">
        <span>{active.label}</span><span>作答 <b>{active.total}</b> 题</span><span>答对 <b>{active.correct}</b> 题</span>
      </div>
    </section>
  )
}

export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="dialog-title" onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="dialog-body">
        <div className="panel-heading"><h2 id="dialog-title">{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label="关闭"><X size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function QuestionAttemptStats({ attempts }: { attempts: Attempt[] }) {
  const { total, accuracy } = summarize(attempts)
  const rate = accuracy === null ? '—' : accuracy.toFixed(1) + '%'
  return <p className="question-attempt-stats"><span>本题作答 {total} 次</span><span>正确率 {rate}</span></p>
}

export function QuestionOverview({ mode, order, position, attempts, answers, memorizing, onClose, onJump, onRestart }: {
  mode: PracticeMode; order: string[]; position: number; attempts?: Attempt[]; answers?: ReadonlySet<string>
  memorizing?: boolean
  onClose: () => void; onJump: (position: number) => void
  onRestart?: () => void
}) {
  const currentNumber = useRef<HTMLButtonElement>(null)
  const [showStats, setShowStats] = useState(false)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const outcomes = new Map(memorizing ? undefined : attempts?.map(attempt => [attempt.questionId, attempt.outcome]))
  const result = !memorizing && attempts ? summarize(attempts) : undefined
  const answeredCount = attempts?.length ?? answers?.size ?? 0
  const statsTitle = modes[mode] + '统计'
  useEffect(() => { if (!showStats && !confirmRestart) currentNumber.current?.scrollIntoView({ block: 'nearest' }) }, [showStats, confirmRestart])
  if (confirmRestart && onRestart) return <Dialog title="本轮重刷？" onClose={onClose}>
    <p>从第 1 题重新开始，清除本轮已答标记和草稿。历史作答、正确率、错题、收藏、待巩固、解析和笔记都会保留。</p>
    <div className="actions">
      <button className="button secondary" onClick={() => setConfirmRestart(false)}>取消</button>
      <button className="button primary" onClick={onRestart}>确认重刷</button>
    </div>
  </Dialog>
  if (showStats) {
    const roundAttempts = attempts ?? []
    return <Dialog title={statsTitle} onClose={onClose}>
      <div className="round-overview-stats">
        <button className="text-button" onClick={() => setShowStats(false)}><ArrowLeft size={16} />返回题目总览</button>
        <p>本轮已答 {answeredCount} / {order.length} 题</p>
        <AccuracyCard attempts={roundAttempts} roundAnswered={answeredCount} />
        <WeekChart attempts={roundAttempts} />
      </div>
    </Dialog>
  }
  return <Dialog title="题目总览" onClose={onClose}>
    <div className="overview-stats">
      {result && <><span className="overview-correct"><CircleCheck size={18} />答对 {result.correct}</span>
        <span className="overview-wrong"><CircleX size={18} />答错 {result.wrong}</span></>}
      {memorizing ? <span>当前第 {position + 1} / {order.length} 题</span>
        : <span>已答 {answeredCount} / {order.length}</span>}
    </div>
    <button className="text-button overview-stats-link" onClick={() => setShowStats(true)}>
      <ChartNoAxesColumnIncreasing size={16} />{statsTitle}
    </button>
    <div className="overview-numbers">
      {order.map((id, index) => {
        const outcome = outcomes.get(id) ?? (answers?.has(id) ? 'ungraded' : undefined)
        const current = position === index
        const status = outcome === 'correct' ? '答对' : outcome === 'wrong' ? '答错' : outcome === 'ungraded' ? '已提交' : '未答'
        return <button key={id} ref={current ? currentNumber : undefined} className={'overview-number ' + (outcome ?? '')}
            aria-current={current ? 'step' : undefined} aria-label={`第 ${index + 1} 题${memorizing ? '' : '，' + status}${current ? '，当前' : ''}`}
          onClick={() => { onClose(); onJump(index) }}>{index + 1}</button>
      })}
    </div>
    {onRestart && <div className="actions">
      <button className="button secondary" onClick={() => setConfirmRestart(true)}><RotateCcw size={17} />本轮重刷</button>
    </div>}
  </Dialog>
}

interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function InstallButton() {
  const [prompt, setPrompt] = useState<InstallPrompt>()
  const [installed, setInstalled] = useState(false)
  useEffect(() => {
    const offer = (event: Event) => {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }
    const finish = () => { setInstalled(true); setPrompt(undefined) }
    window.addEventListener('beforeinstallprompt', offer)
    window.addEventListener('appinstalled', finish)
    return () => {
      window.removeEventListener('beforeinstallprompt', offer)
      window.removeEventListener('appinstalled', finish)
    }
  }, [])
  if (installed) return <span className="install-button installed"><Check size={17} />已安装</span>
  if (!prompt) return null
  return <button className="install-button" onClick={async () => {
    await prompt.prompt()
    const result = await prompt.userChoice
    setInstalled(result.outcome === 'accepted')
    setPrompt(undefined)
  }}><ArrowDownToLine size={17} />安装题境</button>
}
