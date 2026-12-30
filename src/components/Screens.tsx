import {
  ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, ChevronRight, Download, ListOrdered, PencilLine,
  History, Pin, Dumbbell, Play, Search, Shuffle, Target, Timer, Trash2, Upload,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  accuracyLimits, findLast, firstAnswerDate, getWeakIds, getWrongIds, homeBankLimit, homeBanks, kinds, modes, objectiveKinds, practiceView, sameScope, selectQuestions, sessionResults, summarize, summarizeApiCosts, type Attempt, type Bank,
  type ExamQuota, type PracticeMode, type PracticeScope,
  type Question, type QuestionKind, type Session, type StudyData,
} from '../study/model'
import { AccuracyCard, BankIcon, BankRow, CollectionTile, Dialog, EmptyState, WeekChart, collectionInfo } from './ui'
import { QuestionEditDialog } from './QuestionEditor'
import { BankExport } from './BankExport'
import { ExamSetup } from './ExamScreen'
import { HistoryScreen, type QuestionIndex } from './HistoryScreen'
import { useLongPress } from './useLongPress'

export function Dashboard({ data, active, wrongCount, go, onStart }: {
  data: StudyData; active?: Session; wrongCount: number; go: (path: string) => void; onStart: (bank: Bank) => void
}) {
  const visibleBanks = homeBanks(data)
  const bank = active ? data.banks.find(item => item.id === active.bankId) : visibleBanks[0]
  const answered = active ? active.exam ? Object.keys(active.exam.responses).length : sessionResults(active, data.attempts).length : 0
  const memorizing = active && practiceView(active) === 'memorize'
  const costs = summarizeApiCosts(data.apiUsage.map(entry => entry.cost))
  const imports = summarizeApiCosts(data.apiUsage.filter(entry => entry.kind === 'import').map(entry => entry.cost))
  const explanations = summarizeApiCosts(data.apiUsage.filter(entry => entry.kind === 'explanation').map(entry => entry.cost))

  return (
    <>
      <div className="page-heading"><div><h1>学习首页</h1><p>选择题库开始练习，进度会自动保存。</p></div>
        <button className="button primary page-import" onClick={() => go('import')}><Download size={18} />导入题库</button>
      </div>
      <div className="dashboard-grid">
        <section className="hero">
          <div className="hero-content">
            <div className="hero-label"><BookOpen size={16} />{active?.exam ? '继续模拟考试' : memorizing ? '继续背题' : active ? '继续练习' : '开始练习'}</div>
            <h2>{bank?.name ?? (active ? modes[active.mode] : '导入你的第一份题库')}</h2>
            <p>{active ? memorizing ? `第 ${active.position + 1} / ${active.order.length} 题` : '已答 ' + answered + ' / ' + active.order.length + ' 题'
              : bank ? '顺序练习 · ' + bank.questions.length + ' 道题' : '添加 PDF 或 Word 文件'}</p>
            <button className="button hero-button" onClick={() => {
              if (active) go('practice/' + active.id)
              else if (bank) onStart(bank)
              else go('import')
            }}>
              {bank || active ? <Play size={17} fill="currentColor" /> : <Download size={17} />}
              {active ? memorizing ? '继续背题' : '继续答题' : bank ? '开始答题' : '导入题库'}<ArrowRight size={17} />
            </button>
          </div>
          <svg className="hero-mark" viewBox="0 0 160 160" aria-hidden="true">
            <path d="M26 36h90v108H26z" fill="currentColor" opacity=".42" transform="rotate(-12 71 90)" />
            <g transform="rotate(11 88 81)">
              <rect x="42" y="21" width="91" height="116" rx="12" fill="var(--hero-action)" />
              <path d="M60 45h40M60 59h54M60 71h33" stroke="var(--hero-action-text)" opacity=".5" strokeWidth="5" strokeLinecap="round"/>
              <circle cx="106" cy="108" r="19" fill="var(--hero-action-text)" />
              <path d="m97 108 6 6 12-13" fill="none" stroke="var(--hero-action)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
            </g>
            <path d="m32 8 3 10 10 3-10 3-3 10-3-10-10-3 10-3zM145 100l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill="#ffda85"/>
          </svg>
        </section>
        <div className="dashboard-overview">
          <AccuracyCard attempts={data.attempts} onOpen={() => go('stats')} />
          <details className="panel api-cost-card">
            <summary>DeepSeek API 费用<strong>约 ¥{costs.total.toFixed(5)}</strong><ChevronDown size={16}/></summary>
            <p className="muted">导入 ¥{imports.total.toFixed(5)} · AI 解析 ¥{explanations.total.toFixed(5)}</p>
            {costs.unpriced > 0 && <p className="muted">{costs.unpriced} 次调用未返回用量</p>}
            <p className="muted">按题境记录的用量估算，以 DeepSeek 账单为准。</p>
          </details>
        </div>
        <div className="dashboard-shortcuts">
          <CollectionTile type="wrong" total={wrongCount} onOpen={() => go('wrong')} />
          <CollectionTile type="favorite" total={data.favorites.length} onOpen={() => go('favorite')} />
          <CollectionTile type="unsure" total={data.unsure.length} onOpen={() => go('unsure')} />
        </div>
        <div className="dashboard-week"><WeekChart attempts={data.attempts} /></div>
        <section className="panel dashboard-banks">
          <div className="panel-heading"><h2>我的题库</h2>
            <button className="text-button" onClick={() => go('library')}>查看全部<ChevronRight size={16} /></button>
          </div>
          {data.banks.length
            ? visibleBanks.map(item => <BankRow key={item.id} bank={item} onOpen={() => go('bank/' + item.id)} />)
            : <p className="muted">已导入的题库会显示在这里。</p>}
        </section>
      </div>
    </>
  )
}

export function Library({ study, go, onDelete, onTogglePin }: {
  onTogglePin: (id: string) => void
  study: StudyData; go: (path: string) => void; onDelete: (ids: ReadonlySet<string>) => void
}) {
  const { banks } = study
  const pinnedCount = banks.filter(bank => bank.pinned).length
  const [selected, setSelected] = useState<Set<string>>()
  const [exporting, setExporting] = useState<'all' | 'selected'>()
  const [confirmDelete, setConfirmDelete] = useState(false)

  function selectBank(id: string) {
    setSelected(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <>
      <div className="page-heading"><div><h1>我的题库</h1><p>{banks.length} 个题库 · {banks.reduce((count, bank) => count + bank.questions.length, 0)} 道题</p></div>
        <div className="bank-tools">
          {selected ? <button className="button secondary" onClick={() => setSelected(undefined)}>退出选择</button>
            : banks.length > 0 && <button className="button secondary" onClick={() => setExporting('all')}><Upload size={17} />全量备份</button>}
          <button className="button primary page-import" onClick={() => go('import')}><Download size={18} />导入题库</button>
        </div>
      </div>
      {banks.length
        ? <section className="panel library-panel">
          {!selected && <div className="library-management">
            <span className="muted" role="status">首页置顶 {pinnedCount} / {homeBankLimit}{pinnedCount >= homeBankLimit && ' · 已满'}</span>
            <button className="text-button" onClick={() => setSelected(new Set())}>批量管理</button>
          </div>}
          {banks.map(bank => <div className="library-row" key={bank.id}>
            <BankRow bank={bank} selected={selected?.has(bank.id)}
              onOpen={() => selected ? selectBank(bank.id) : go('bank/' + bank.id)}
              onHold={selected ? undefined : () => setSelected(new Set([bank.id]))} />
            {!selected && <button className="icon-button pin-bank" aria-pressed={!!bank.pinned}
              aria-label={bank.name + (bank.pinned ? '取消置顶' : '置顶到首页')}
              title={bank.pinned ? '取消置顶' : '置顶到首页'} disabled={!bank.pinned && pinnedCount >= homeBankLimit}
              onClick={() => onTogglePin(bank.id)}><Pin size={18} fill={bank.pinned ? 'currentColor' : 'none'} /></button>}
          </div>)}
        </section>
        : <EmptyState title="还没有题库" detail="导入带题目和答案的 PDF 或 Word 文件。" action={
          <button className="button primary" onClick={() => go('import')}><Download size={18} />导入题库</button>
        } />}
      {selected && <div className="panel batch-toolbar">
        <span role="status">已选 {selected.size} 个题库</span>
        <button className="text-button" onClick={() => setSelected(selected.size === banks.length ? new Set() : new Set(banks.map(bank => bank.id)))}>
          {selected.size === banks.length ? '取消全选' : '全选'}</button>
        <button className="button secondary" disabled={!selected.size} onClick={() => setExporting('selected')}>导出所选</button>
        <button className="text-button danger" disabled={!selected.size} onClick={() => setConfirmDelete(true)}>删除所选</button>
      </div>}
      {exporting && <BankExport study={study} selected={exporting === 'selected' ? selected : undefined} onClose={() => setExporting(undefined)} />}
      {confirmDelete && selected && <Dialog title={`删除 ${selected.size} 个题库？`} onClose={() => setConfirmDelete(false)}>
        <p>选中的题库及其练习记录、收藏和笔记会从此设备移除。</p>
        <ul className="batch-bank-names">{banks.filter(bank => selected.has(bank.id)).map(bank => <li key={bank.id}>{bank.name}</li>)}</ul>
        <div className="actions"><button className="button secondary" onClick={() => setConfirmDelete(false)}>取消</button>
          <button className="button destructive" onClick={() => { onDelete(selected); setConfirmDelete(false); setSelected(undefined) }}>确认删除</button></div>
      </Dialog>}
    </>
  )
}

const bankModes = [
  { mode: 'ordered', icon: ListOrdered, detail: '按题库原顺序作答' },
  { mode: 'shuffle', icon: Shuffle, detail: '随机出题，不重复' },
  { mode: 'draw', icon: Target, detail: '自选题数，随机抽取' },
  { mode: 'weak', icon: Dumbbell, detail: '按历史正确率筛选' },
] as const

export function BankScreen({ bank, study, answered, onBack, onStart, onDelete, onRename, onEdit, onStartExam, onOpenSession,
  onBatchEdit, onBatchDelete }: {
  bank: Bank; study: StudyData; answered: ReadonlySet<string>; onBack: () => void
  onStart: (mode: PracticeMode, count?: number, scope?: PracticeScope, questionId?: string, shuffleOptions?: boolean) => void
  onStartExam: (scope: PracticeScope, quota: ExamQuota, minutes: number) => void; onOpenSession: (sessionId: string) => void
  onDelete: () => void; onRename: (name: string) => void; onEdit: (question: Question) => void
  onBatchEdit: (ids: ReadonlySet<string>, fields: { chapter?: string; kind?: 'single' | 'multiple' }) => void
  onBatchDelete: (ids: ReadonlySet<string>) => void
}) {
  const [practiceSetup, setPracticeSetup] = useState<'draw' | 'shuffle'>()
  const [maxAccuracy, setMaxAccuracy] = useState<number>()
  const [shuffleOptions, setShuffleOptions] = useState(false)
  const [count, setCount] = useState(Math.min(10, bank.questions.length))
  const drawing = practiceSetup === 'draw'
  const [limit, setLimit] = useState(30)
  const [editing, setEditing] = useState<Question>()
  const [deleting, setDeleting] = useState(false)
  const [bankName, setBankName] = useState<string>()
  const [exporting, setExporting] = useState(false)
  const [examSetup, setExamSetup] = useState(false)
  const [scope, setScope] = useState<PracticeScope>({})
  const [search, setSearch] = useState('')
  const [batch, setBatch] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [batchDialog, setBatchDialog] = useState<'edit' | 'delete'>()
  const [newChapter, setNewChapter] = useState('')
  const [newKind, setNewKind] = useState<'' | 'single' | 'multiple'>('')
  const longPress = useLongPress<string>(id => { setSelected(new Set([id])); setBatch(true) })
  const chapters = [...new Set(bank.questions.flatMap(question => question.chapter ? [question.chapter] : []))]
  const cohort = selectQuestions(bank.questions, { ...scope, unansweredOnly: false }, answered)
  const solvedCount = cohort.filter(question => answered.has(question.id)).length
  const available = scope.unansweredOnly ? cohort.filter(question => !answered.has(question.id)) : cohort
  const weakIds = useMemo(() => maxAccuracy === undefined ? undefined : getWeakIds(study.attempts, bank.id, maxAccuracy),
    [study.attempts, bank.id, maxAccuracy])
  const weakCount = weakIds ? available.filter(question => weakIds.has(question.id)).length : 0
  const weakSession = maxAccuracy === undefined ? undefined : study.sessions.find(item =>
    item.bankId === bank.id && item.mode === 'weak' && sameScope(item, { ...scope, maxAccuracy }) && !item.finished)
  const tokens = search.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const rows = available.filter(question => {
    if (!tokens.length) return true
    const content = [question.prompt, ...question.choices.map(option => option.text), question.explanation, question.chapter].join('\n').toLowerCase()
    const acrossLines = content.replace(/\s+/g, '')
    return tokens.every(token => acrossLines.includes(token))
  })
  const questionNumbers = new Map(bank.questions.map((question, index) => [question.id, index + 1]))
  const runningExam = study.sessions.find(session => session.bankId === bank.id && session.exam && !session.finished)
  const latestExam = findLast(study.sessions, session => session.bankId === bank.id && session.exam && session.finished)
  const examCounts = Object.fromEntries(objectiveKinds.map(kind => [kind, available.filter(question => question.kind === kind && question.answer.length).length])) as ExamQuota
  const pickedQuestions = bank.questions.filter(question => selected.has(question.id))
  const choiceOnly = pickedQuestions.every(question => question.kind === 'single' || question.kind === 'multiple')
  const allowSingle = pickedQuestions.every(question => question.answer.length <= 1)

  function changeScope(changes: Partial<PracticeScope>) {
    setScope(current => ({ ...current, ...changes }))
    setLimit(30)
  }

  const topics = objectiveKinds.flatMap(kind => {
    const options = { ...scope, kind }
    const size = selectQuestions(bank.questions, options, answered).length
    const session = study.sessions.find(item => item.bankId === bank.id && item.mode === 'ordered' && sameScope(item, options) && !item.finished)
    return size || session ? [{ kind, size, session }] : []
  })

  return (
    <>
      <button className="text-button back-link" onClick={onBack}><ArrowLeft size={17} />返回题库</button>
      <div className="page-heading bank-heading">
        <div className="bank-title"><BankIcon source={bank.source} /><div><h1>{bank.name}</h1><p>{bank.questions.length} 道题</p></div></div>
        <div className="bank-tools">
          <button className="button secondary" onClick={() => setBankName(bank.name)}><PencilLine size={17} />重命名</button>
          <button className="button secondary" aria-label="导出题库" onClick={() => setExporting(true)}><Upload size={17} />导出</button>
          <button className="icon-button danger" aria-label="删除题库" onClick={() => setDeleting(true)}><Trash2 size={20} /></button>
        </div>
      </div>
      <section className="panel question-list practice-filters">
        <div className="panel-heading"><h2>练习范围</h2><span className="muted">已做 {solvedCount} / {cohort.length} 题</span></div>
        <progress aria-label="已做题目" max={cohort.length || 1} value={solvedCount} />
        <div className="filter-fields">
          {chapters.length > 0 && <label className="field">章节
            <select value={scope.chapter ?? ''} onChange={event => changeScope({ chapter: event.target.value || undefined })}>
              <option value="">全部章节</option>{chapters.map(chapter => <option key={chapter}>{chapter}</option>)}
            </select>
          </label>}
          <label className="field">题型
            <select value={scope.kind ?? ''} onChange={event => changeScope({ kind: event.target.value as QuestionKind || undefined })}>
              <option value="">全部题型</option>{Object.entries(kinds).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
            </select>
          </label>
          <label className="filter-check"><input type="checkbox" checked={Boolean(scope.unansweredOnly)}
            onChange={event => changeScope({ unansweredOnly: event.target.checked })} />只刷未做</label>
        </div>
      </section>
      {!batch && <div className="mode-grid">
        {bankModes.map(({ mode, icon: Icon, detail }) => {
          const session = study.sessions.find(item => item.bankId === bank.id && item.mode === mode && sameScope(item, scope) && !item.finished)
          const conflict = mode === 'weak' && scope.unansweredOnly
          return <button className="panel mode-card" key={mode} disabled={conflict || (!available.length && !session)} onClick={() => {
            if (mode === 'weak') {
              setMaxAccuracy(80)
              return
            }
            if (!session && (mode === 'draw' || mode === 'shuffle')) {
              if (mode === 'draw') setCount(Math.min(10, available.length))
              setShuffleOptions(false)
              setPracticeSetup(mode)
            } else onStart(mode, undefined, scope)
          }}>
            <span className="icon-tile"><Icon size={23} /></span>
            <strong>{modes[mode]}</strong>
            <small>{conflict ? '请先取消「只刷未做」' : session ? '继续第 ' + (session.position + 1) + ' 题 · 共 ' + session.order.length + ' 题' : detail}</small>
            <ArrowRight size={18} className="mode-arrow" />
          </button>
        })}
      </div>}
      {!batch && (runningExam || latestExam || Object.values(examCounts).some(Boolean)) && <section className="panel question-list type-practice">
        <div className="panel-heading"><h2><Timer size={18} />模拟考试</h2></div>
        <div className="type-practice-options">
          {runningExam ? <button className="button primary" onClick={() => onOpenSession(runningExam.id)}>继续考试</button>
            : Object.values(examCounts).some(Boolean) && <button className="button secondary" onClick={() => setExamSetup(true)}>设置试卷</button>}
          {latestExam && <button className="text-button" onClick={() => onOpenSession(latestExam.id)}>查看上次成绩<ChevronRight size={16} /></button>}
        </div>
      </section>}
      {!batch && !scope.kind && topics.length > 0 && <section className="panel question-list type-practice">
        <div className="panel-heading"><h2>题型专项</h2></div>
        <div className="type-practice-options">{topics.map(({ kind, size, session }) =>
          <button key={kind} className="button secondary" onClick={() => onStart('ordered', undefined, { ...scope, kind })}>
            {kinds[kind]}<small>{session ? `继续第 ${session.position + 1} 题` : `${size} 题`}</small><ArrowRight size={15} />
          </button>)}</div>
      </section>}
      <section className="panel question-list">
        <div className="panel-heading"><h2>题目列表 <small className="muted">{rows.length} 道</small></h2>
          <button className="text-button" onClick={() => {
            setBatch(!batch)
            setSelected(new Set())
          }}>{batch ? '退出批量编辑' : '批量编辑'}</button>
        </div>
        <label className="bank-search"><Search size={18} /><input aria-label="搜索题目" type="search" value={search}
          placeholder="搜索题干、选项或解析" onChange={event => { setSearch(event.target.value); setLimit(30) }} /></label>
        {!rows.length && <p className="muted">没有符合当前条件的题目。</p>}
        {rows.slice(0, limit).map(question =>
          <div className="question-list-row" key={question.id}>
            <button className={'bank-row long-press-row' + (selected.has(question.id) ? ' batch-selected' : '')}
              aria-pressed={batch ? selected.has(question.id) : undefined} {...longPress(question.id, !batch)} onClick={() => {
                if (!batch) { setEditing(question); return }
                setSelected(current => {
                  const next = new Set(current)
                  if (next.has(question.id)) next.delete(question.id)
                  else next.add(question.id)
                  return next
                })
              }}>
              <span className="number-tile">{selected.has(question.id) ? <Check size={17} /> : questionNumbers.get(question.id)}</span>
              <span className="row-copy"><strong>{question.prompt}</strong><small>{[question.chapter, kinds[question.kind],
                !question.answer.length && '待补答案'].filter(Boolean).join(' · ')}</small></span>
              {!batch && <PencilLine size={17} className="row-arrow" />}
            </button>
            {!batch && <button className="icon-button" aria-label={`从这题开始：${question.prompt}`} onClick={() => onStart('ordered', undefined, scope, question.id)}><Play size={17} /></button>}
          </div>
        )}
        {limit < rows.length && <button className="text-button more-button" onClick={() => setLimit(limit + 30)}>显示更多题目</button>}
      </section>
      {batch && <div className="panel batch-toolbar">
        <span role="status">已选 {selected.size} 题</span>
        <button className="text-button" disabled={!rows.length} onClick={() => setSelected(new Set([...selected, ...rows.map(question => question.id)]))}>全选筛选结果</button>
        <button className="button secondary" disabled={!selected.size} onClick={() => { setNewChapter(''); setNewKind(''); setBatchDialog('edit') }}>编辑所选</button>
        <button className="text-button danger" disabled={!selected.size} onClick={() => setBatchDialog('delete')}>删除</button>
      </div>}
      {batchDialog === 'edit' && <Dialog title={`编辑 ${selected.size} 道题`} onClose={() => setBatchDialog(undefined)}>
        <form className="question-editor" onSubmit={event => {
          event.preventDefault()
          const chapter = newChapter.trim()
          if (!chapter && !newKind) return
          onBatchEdit(selected, { chapter: chapter || undefined, kind: newKind || undefined })
          setBatchDialog(undefined)
          setSelected(new Set())
        }}>
          <label className="field">新章节<input value={newChapter} list="bank-chapter-names" placeholder="留空保留原章节"
            onChange={event => setNewChapter(event.target.value)} /></label>
          <datalist id="bank-chapter-names">{chapters.map(chapter => <option key={chapter} value={chapter} />)}</datalist>
          {choiceOnly && <label className="field">题型<select value={newKind} onChange={event => setNewKind(event.target.value as typeof newKind)}>
            <option value="">保留原题型</option><option value="single" disabled={!allowSingle}>单选题</option><option value="multiple">多选题</option>
          </select></label>}
          {choiceOnly && !allowSingle && <p className="muted">所选题目中有多答案题，先调整正确答案再改为单选。</p>}
          <div className="actions"><button type="button" className="button secondary" onClick={() => setBatchDialog(undefined)}>取消</button>
            <button className="button primary" disabled={!newChapter.trim() && !newKind}>保存修改</button></div>
        </form>
      </Dialog>}
      {batchDialog === 'delete' && <Dialog title={`删除 ${selected.size} 道题？`} onClose={() => setBatchDialog(undefined)}>
        <p>{selected.size === bank.questions.length ? '要删除整个题库，请使用题库右上角的删除按钮。'
          : '选中的题目及其作答记录、收藏和笔记会从此设备移除。'}</p>
        <div className="actions"><button className="button secondary" onClick={() => setBatchDialog(undefined)}>取消</button>
          <button className="button destructive" disabled={selected.size === bank.questions.length} onClick={() => {
            onBatchDelete(selected)
            setSelected(new Set())
            setBatchDialog(undefined)
          }}>确认删除</button></div>
      </Dialog>}
      {maxAccuracy !== undefined && <Dialog title={modes.weak} onClose={() => setMaxAccuracy(undefined)}>
        <div className="practice-setup">
          <p className="muted">按每道题的历史正确率筛选，仅统计已判分的作答。未做过和始终答对的题不参与练习。</p>
          <fieldset className="radio-options option-order accuracy-limits">
            <legend>历史正确率 {maxAccuracy === 100 ? '<' : '≤'} {maxAccuracy}%</legend>
            {accuracyLimits.map(limit => <label key={limit}>
              <input type="radio" name="max-accuracy" checked={limit === maxAccuracy} onChange={() => setMaxAccuracy(limit)} />
              {limit}%
            </label>)}
          </fieldset>
          <p role="status">{weakSession ? '继续第 ' + (weakSession.position + 1) + ' 题 · 共 ' + weakSession.order.length + ' 题'
            : weakCount ? '共筛选出 ' + weakCount + ' 道题' : '当前范围内没有符合条件的题目。'}</p>
          <div className="actions">
            <button className="button primary" disabled={!weakSession && !weakCount} onClick={() => {
              onStart('weak', undefined, { ...scope, maxAccuracy })
              setMaxAccuracy(undefined)
            }}>{weakSession ? '继续练习' : '开始练习'}<ArrowRight size={16} /></button>
          </div>
        </div>
      </Dialog>}
      {practiceSetup && <Dialog title={modes[practiceSetup]} onClose={() => setPracticeSetup(undefined)}>
        <form className="practice-setup" onSubmit={event => {
          event.preventDefault()
          onStart(practiceSetup, drawing ? count : undefined, scope, undefined, shuffleOptions)
          setPracticeSetup(undefined)
        }}>
          {drawing ? <label className="field">
            <span>抽取题数 <small>最多 {available.length} 题</small></span>
            <input type="number" inputMode="numeric" required min={1} max={available.length} step={1}
              value={count || ''} onChange={event => setCount(Number(event.target.value))} />
          </label> : <p className="muted">本轮共 {available.length} 题，随机出题，不重复。</p>}
          <fieldset className="radio-options option-order">
            <legend>选项顺序</legend>
            {[false, true].map(shuffle => <label key={String(shuffle)}>
              <input type="radio" name="option-order" checked={shuffleOptions === shuffle} onChange={() => setShuffleOptions(shuffle)} />
              {shuffle ? <Shuffle size={18} /> : <ListOrdered size={18} />}
              {shuffle ? '打乱' : '不打乱'}
              <Check size={16} />
            </label>)}
          </fieldset>
          {shuffleOptions && <p className="muted">含「以上都是」等关联选项的题目保留原序。解析沿用原题字母，可查看对应关系。</p>}
          <div className="actions"><button type="submit" className="button primary">{drawing ? '开始抽题' : '开始练习'}<ArrowRight size={16} /></button></div>
        </form>
      </Dialog>}
      {examSetup && <ExamSetup counts={examCounts} onClose={() => setExamSetup(false)} onStart={(quota, minutes) => {
        onStartExam(scope, quota, minutes)
        setExamSetup(false)
      }} />}
      {bankName !== undefined && <Dialog title="重命名题库" onClose={() => setBankName(undefined)}>
        <form onSubmit={event => {
          event.preventDefault()
          const name = bankName.trim()
          if (!name || name === bank.name) return
          onRename(name)
          setBankName(undefined)
        }}>
          <label className="field">题库名称<input autoFocus value={bankName} onChange={event => setBankName(event.target.value)} /></label>
          <div className="actions"><button type="button" className="button secondary" onClick={() => setBankName(undefined)}>取消</button>
            <button className="button primary" disabled={!bankName.trim() || bankName.trim() === bank.name}>保存名称</button></div>
        </form>
      </Dialog>}
      {editing && <QuestionEditDialog question={bank.questions.find(question => question.id === editing.id) ?? editing}
        onSave={onEdit} onClose={() => setEditing(undefined)} />}
      {deleting && <Dialog title="删除题库？" onClose={() => setDeleting(false)}>
        <p className="question-text">「{bank.name}」及其作答记录、收藏和笔记将从本机删除，涉及该题库的练习会结束。</p>
        <div className="actions"><button className="button secondary" onClick={() => setDeleting(false)}>取消</button>
          <button className="button destructive" onClick={onDelete}>删除题库</button></div>
      </Dialog>}
      {exporting && <BankExport bank={bank} study={study} onClose={() => setExporting(false)} />}
    </>
  )
}

export function CollectionScreen({ type, entries, banks, resumable, onStart }: {
  type: keyof typeof collectionInfo; entries: { bank: Bank; question: Question }[]; banks: Bank[]
  resumable: (bankId: string | null) => boolean; onStart: (bank?: Bank) => void
}) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const info = collectionInfo[type]
  const groups = new Map<string, Question[]>()
  for (const { bank, question } of entries) {
    if (groups.has(bank.id)) groups.get(bank.id)?.push(question)
    else groups.set(bank.id, [question])
  }
  const groupedBanks = banks.filter(bank => groups.has(bank.id) || resumable(bank.id))
  const groupLabel = { wrong: '道错题', favorite: '道收藏题', unsure: '道待巩固题目' }[type]
  return (
    <>
      <div className="page-heading"><div><h1>{info.label}</h1><p>{entries.length} 道题 · {info.detail}</p></div>
        {(entries.length > 0 || resumable(null)) && <button className="button primary" onClick={() => onStart()}>
          <Play size={17} />{resumable(null) ? '继续全部' : type === 'wrong' ? '练习全部错题' : type === 'favorite' ? '练习全部收藏' : '开始练习'}
        </button>}
      </div>
      {groupedBanks.length ? <div className="wrong-groups">{groupedBanks.map(bank => {
        const questions = groups.get(bank.id) ?? []
        const open = expanded.has(bank.id)
        const sectionId = `review-${type}-${bank.id}`
        return <section className="panel question-list review-list" key={bank.id}>
          <div className="panel-heading"><h2 className="review-bank-title">
            <button className="review-bank-toggle" aria-label={bank.name} aria-expanded={open} aria-controls={sectionId} onClick={() => {
              setExpanded(current => {
                const next = new Set(current)
                if (next.has(bank.id)) next.delete(bank.id)
                else next.add(bank.id)
                return next
              })
            }}><BankIcon source={bank.source} />
              <span className="row-copy"><strong>{bank.name}</strong><small>{questions.length} {groupLabel}</small></span>
              <ChevronDown size={17} aria-hidden="true" />
            </button>
          </h2><button className="button secondary" onClick={() => onStart(bank)}>
            <Play size={16} />{resumable(bank.id) ? '继续练习' : '练习本库'}</button></div>
          <div id={sectionId} hidden={!open}>
            {open && (questions.length ? questions.map((question, index) => <div key={question.id} className="bank-row">
              <span className="number-tile">{index + 1}</span>
              <span className="row-copy"><strong>{question.prompt}</strong><small>{kinds[question.kind]}</small></span>
            </div>) : <p className="muted">{info.empty}</p>)}
          </div>
        </section>
      })}</div> : <EmptyState title={info.empty} />}
    </>
  )
}

export function StatsScreen({ attempts: all, banks, index, history, onHistory, onBack }: {
  attempts: Attempt[]; banks: Bank[]; index: QuestionIndex; history: boolean; onHistory: () => void; onBack: () => void
}) {
  const [bankId, setBankId] = useState('')
  const [choosing, setChoosing] = useState(false)
  const byBank = useMemo(() => {
    const groups = new Map(banks.map(bank => [bank.id, [] as Attempt[]]))
    for (const attempt of all) groups.get(attempt.bankId)?.push(attempt)
    return groups
  }, [banks, all])
  const bank = banks.find(item => item.id === bankId)
  const attempts = byBank.get(bankId) ?? all
  const scope = <>
    <button className="stats-scope" aria-haspopup="dialog" onClick={() => setChoosing(true)}>
      <BookOpen size={17} /><span>{bank?.name ?? '全部题库'}</span><ChevronDown size={16} />
    </button>
    {choosing && <Dialog title="选择统计范围" onClose={() => setChoosing(false)}>
      <div className="stats-scope-options">
        {[{ id: '', name: '全部题库' }, ...banks].map(item =>
          <button key={item.id} aria-pressed={bankId === item.id} onClick={() => { setBankId(item.id); setChoosing(false) }}>
            <strong>{item.name}</strong>
            <small>{(byBank.get(item.id) ?? all).length} 次作答</small>
            {bankId === item.id && <Check size={17} />}
          </button>)}
      </div>
    </Dialog>}
  </>
  if (history) return <HistoryScreen attempts={attempts} index={index} scope={scope} bankId={bankId}
    earliest={firstAnswerDate(all)} onBack={onBack} />
  const summary = summarize(attempts)
  return (
    <>
      <div className="page-heading stats-heading"><h1>学习统计</h1>{scope}</div>
      <p className="muted stats-hint">正确率按已判分的作答计算。</p>
      <button className="history-entry" onClick={onHistory}>
        <History size={27} />
        <span><strong>{bank ? '本题库答题记录' : '全部答题记录'}</strong><small>{attempts.length
          ? firstAnswerDate(attempts).toLocaleDateString('zh-CN') + ' 至今 · 共 ' + attempts.length + ' 次作答'
          : '查看每周、每月和每年的作答情况'}</small></span>
        <ChevronRight size={21} />
      </button>
      <div className="stats-grid">
        <AccuracyCard attempts={attempts} />
        <section className="panel accuracy-card">
          <div className="panel-heading"><h2>复习记录</h2></div>
          <div className="accuracy-numbers">
            <div><span>累计答对</span><strong>{summary.correct}<small>题</small></strong></div>
            <div><span>待复习错题</span><strong>{getWrongIds(attempts).size}<small>题</small></strong></div>
          </div>
        </section>
        <WeekChart key={bankId} attempts={attempts} />
        {!bank && <section className="panel stats-banks">
          <div className="panel-heading"><h2>分题库统计</h2></div>
          {banks.length ? banks.map(bank => {
            const result = summarize(byBank.get(bank.id)!)
            return <div className="bank-row" key={bank.id}>
              <BankIcon source={bank.source} />
              <span className="row-copy"><strong>{bank.name}</strong><small>累计作答 {result.total} 题</small></span>
              <b>正确率 {result.accuracy === null ? '—' : result.accuracy.toFixed(1) + '%'}</b>
            </div>
          }) : <p className="muted">导入题库并练习后显示数据。</p>}
        </section>}
      </div>
    </>
  )
}
