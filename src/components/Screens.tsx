import {
  ArrowLeft, ArrowRight, BookOpen, ChevronRight, Download, ListOrdered, PencilLine,
  Play, Shuffle, Target, Trash2, Upload,
} from 'lucide-react'
import { useState } from 'react'
import {
  kinds, modes, sessionResults, summarize, type Attempt, type Bank, type PracticeMode,
  type Question, type QuestionKind, type Session, type StudyData,
} from '../study/model'
import { AccuracyCard, BankIcon, BankRow, CollectionTile, Dialog, EmptyState, WeekChart, collectionInfo } from './ui'
import { QuestionEditDialog } from './QuestionEditor'
import { BankExport } from './BankExport'
import type { StudyRecords } from '../study/bankFile'

export function Dashboard({ data, active, wrongCount, go, onStart }: {
  data: StudyData; active?: Session; wrongCount: number; go: (path: string) => void; onStart: (bank: Bank) => void
}) {
  const bank = active ? data.banks.find(item => item.id === active.bankId) : data.banks[0]
  const answered = active ? sessionResults(active, data.attempts).length : 0

  return (
    <>
      <div className="page-heading"><div><h1>学习首页</h1><p>选择题库开始练习，进度会自动保存。</p></div>
        <button className="button primary page-import" onClick={() => go('import')}><Upload size={18} />导入题库</button>
      </div>
      <div className="dashboard-grid">
        <section className="hero">
          <div className="hero-content">
            <div className="hero-label"><BookOpen size={16} />{active ? '继续练习' : '开始练习'}</div>
            <h2>{bank?.name ?? (active ? modes[active.mode] : '导入你的第一份题库')}</h2>
            <p>{active ? '已答 ' + answered + ' / ' + active.order.length + ' 题'
              : bank ? '顺序练习 · ' + bank.questions.length + ' 道题' : '添加 PDF 或 Word 文件'}</p>
            <button className="button hero-button" onClick={() => {
              if (active) go('practice/' + active.id)
              else if (bank) onStart(bank)
              else go('import')
            }}>
              {bank || active ? <Play size={17} fill="currentColor" /> : <Upload size={17} />}
              {active ? '继续答题' : bank ? '开始答题' : '导入题库'}<ArrowRight size={17} />
            </button>
          </div>
          <BookOpen className="hero-mark" size={118} strokeWidth={1} aria-hidden="true" />
        </section>
        <div className="dashboard-overview"><AccuracyCard attempts={data.attempts} onOpen={() => go('stats')} /></div>
        <div className="dashboard-shortcuts">
          <CollectionTile type="wrong" total={wrongCount} onOpen={() => go('wrong')} />
          <CollectionTile type="favorite" total={data.favorites.length} onOpen={() => go('favorite')} />
        </div>
        <div className="dashboard-week"><WeekChart attempts={data.attempts} /></div>
        <section className="panel dashboard-banks">
          <div className="panel-heading"><h2>我的题库</h2>
            <button className="text-button" onClick={() => go('library')}>查看全部<ChevronRight size={16} /></button>
          </div>
          {data.banks.length
            ? data.banks.slice(0, 3).map(item => <BankRow key={item.id} bank={item} onOpen={() => go('bank/' + item.id)} />)
            : <p className="muted">已导入的题库会显示在这里。</p>}
        </section>
      </div>
    </>
  )
}

export function Library({ banks, go }: { banks: Bank[]; go: (path: string) => void }) {
  return (
    <>
      <div className="page-heading"><div><h1>我的题库</h1><p>{banks.length} 个题库 · {banks.reduce((count, bank) => count + bank.questions.length, 0)} 道题</p></div>
        <button className="button primary page-import" onClick={() => go('import')}><Upload size={18} />导入题库</button>
      </div>
      {banks.length
        ? <section className="panel library-panel">{banks.map(bank => <BankRow key={bank.id} bank={bank} onOpen={() => go('bank/' + bank.id)} />)}</section>
        : <EmptyState title="还没有题库" detail="导入带题目和答案的 PDF 或 Word 文件。" action={
          <button className="button primary" onClick={() => go('import')}><Upload size={18} />导入题库</button>
        } />}
    </>
  )
}

const bankModes = [
  { mode: 'ordered', icon: ListOrdered, detail: '按题库原顺序作答' },
  { mode: 'shuffle', icon: Shuffle, detail: '打乱全部题目，不重复' },
  { mode: 'draw', icon: Target, detail: '随机抽取指定数量的题目' },
] as const

export function BankScreen({ bank, study, onBack, onStart, onDelete, onEdit }: {
  bank: Bank; study: StudyRecords; onBack: () => void; onStart: (mode: PracticeMode, count?: number, kind?: QuestionKind) => void
  onDelete: () => void; onEdit: (question: Question) => void
}) {
  const [draw, setDraw] = useState(false)
  const [count, setCount] = useState(Math.min(10, bank.questions.length))
  const [limit, setLimit] = useState(30)
  const [editing, setEditing] = useState<Question>()
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const topics = (['single', 'multiple', 'boolean'] as const).flatMap(kind => {
    const size = bank.questions.filter(question => question.kind === kind).length
    const session = study.sessions.find(item => item.bankId === bank.id && item.kind === kind && !item.finished)
    return size || session ? [{ kind, size, session }] : []
  })

  return (
    <>
      <button className="text-button back-link" onClick={onBack}><ArrowLeft size={17} />返回题库</button>
      <div className="page-heading bank-heading">
        <div className="bank-title"><BankIcon source={bank.source} /><div><h1>{bank.name}</h1><p>{bank.questions.length} 道题</p></div></div>
        <div className="bank-tools">
          <button className="button secondary" aria-label="导出题库" onClick={() => setExporting(true)}><Download size={17} />导出</button>
          <button className="icon-button danger" aria-label="删除题库" onClick={() => setDeleting(true)}><Trash2 size={20} /></button>
        </div>
      </div>
      <div className="mode-grid">
        {bankModes.map(({ mode, icon: Icon, detail }) => {
          const session = study.sessions.find(item => item.bankId === bank.id && item.mode === mode && !item.kind && !item.finished)
          return <button className="panel mode-card" key={mode} onClick={() => {
            if (mode === 'draw' && !session) setDraw(true)
            else onStart(mode)
          }}>
            <span className="icon-tile"><Icon size={23} /></span>
            <strong>{modes[mode]}</strong>
            <small>{session ? '继续第 ' + (session.position + 1) + ' 题 · 共 ' + session.order.length + ' 题' : detail}</small>
            <ArrowRight size={18} className="mode-arrow" />
          </button>
        })}
      </div>
      {topics.length > 0 && <section className="panel question-list type-practice">
        <div className="panel-heading"><h2>题型专项</h2></div>
        <div className="type-practice-options">{topics.map(({ kind, size, session }) =>
          <button key={kind} className="button secondary" onClick={() => onStart('ordered', undefined, kind)}>
            {kinds[kind]}<small>{session ? `继续第 ${session.position + 1} 题` : `${size} 题`}</small><ArrowRight size={15} />
          </button>)}</div>
      </section>}
      <section className="panel question-list">
        <div className="panel-heading"><h2>题目列表</h2><span className="muted">{bank.questions.length} 道</span></div>
        {bank.questions.slice(0, limit).map((question, index) =>
          <button className="bank-row" key={question.id} onClick={() => setEditing(question)}>
            <span className="number-tile">{index + 1}</span>
            <span className="row-copy"><strong>{question.prompt}</strong><small>{kinds[question.kind]}{question.answer.length ? '' : ' · 待补答案'}</small></span>
            <PencilLine size={17} className="row-arrow" />
          </button>
        )}
        {limit < bank.questions.length && <button className="text-button more-button" onClick={() => setLimit(limit + 30)}>显示更多题目</button>}
      </section>
      {draw && <Dialog title="抽题练习" onClose={() => setDraw(false)}>
        <form onSubmit={event => { event.preventDefault(); onStart('draw', count); setDraw(false) }}>
          <label className="field">抽取题数<input autoFocus type="number" required min={1} max={bank.questions.length} step={1}
            value={count || ''} onChange={event => setCount(Number(event.target.value))} /></label>
          <p className="muted">本题库共有 {bank.questions.length} 道题。</p>
          <div className="actions"><button type="submit" className="button primary">开始抽题<ArrowRight size={16} /></button></div>
        </form>
      </Dialog>}
      {editing && <QuestionEditDialog question={editing} onSave={onEdit} onClose={() => setEditing(undefined)} />}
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
  const info = collectionInfo[type]
  const groups = new Map<string, Question[]>()
  for (const { bank, question } of entries) {
    if (groups.has(bank.id)) groups.get(bank.id)?.push(question)
    else groups.set(bank.id, [question])
  }
  const wrongBanks = banks.filter(bank => groups.has(bank.id) || resumable(bank.id))
  return (
    <>
      <div className="page-heading"><div><h1>{info.label}</h1><p>{entries.length} 道题 · {info.detail}</p></div>
        {(entries.length > 0 || resumable(null)) && <button className="button primary" onClick={() => onStart()}>
          <Play size={17} />{resumable(null) ? '继续全部' : type === 'wrong' ? '练习全部错题' : '开始练习'}
        </button>}
      </div>
      {type === 'wrong' ? (wrongBanks.length ? <div className="wrong-groups">{wrongBanks.map(bank => {
        const questions = groups.get(bank.id) ?? []
        return <section className="panel question-list review-list" key={bank.id}>
          <div className="panel-heading"><div className="bank-title"><BankIcon source={bank.source} />
            <div><h2>{bank.name}</h2><p className="muted">{questions.length} 道错题</p></div>
          </div><button className="button secondary" onClick={() => onStart(bank)}>
            <Play size={16} />{resumable(bank.id) ? '继续练习' : '练习本库'}</button></div>
          {questions.map((question, index) => <div key={question.id} className="bank-row">
            <span className="number-tile">{index + 1}</span>
            <span className="row-copy"><strong>{question.prompt}</strong><small>{kinds[question.kind]}</small></span>
          </div>)}
        </section>
      })}</div> : <EmptyState title={info.empty} />) : entries.length
        ? <section className="panel question-list review-list">{entries.map(({ bank, question }, index) =>
          <div key={question.id} className="bank-row">
            <span className="number-tile">{index + 1}</span>
            <span className="row-copy"><strong>{question.prompt}</strong><small>{bank.name} · {kinds[question.kind]}</small></span>
          </div>
        )}</section>
        : <EmptyState title={info.empty} />}
    </>
  )
}

export function StatsScreen({ attempts, banks, wrongCount }: { attempts: Attempt[]; banks: Bank[]; wrongCount: number }) {
  const summary = summarize(attempts)
  return (
    <>
      <div className="page-heading"><div><h1>学习统计</h1><p>正确率按已判分的作答计算。</p></div></div>
      <div className="stats-grid">
        <AccuracyCard attempts={attempts} />
        <section className="panel accuracy-card">
          <div className="panel-heading"><h2>复习记录</h2></div>
          <div className="accuracy-numbers">
            <div><span>累计答对</span><strong>{summary.correct}<small>题</small></strong></div>
            <div><span>待复习错题</span><strong>{wrongCount}<small>题</small></strong></div>
          </div>
        </section>
        <WeekChart attempts={attempts} />
        <section className="panel stats-banks">
          <div className="panel-heading"><h2>分题库统计</h2></div>
          {banks.length ? banks.map(bank => {
            const result = summarize(attempts.filter(attempt => attempt.bankId === bank.id))
            return <div className="bank-row" key={bank.id}>
              <BankIcon source={bank.source} />
              <span className="row-copy"><strong>{bank.name}</strong><small>累计作答 {result.total} 题</small></span>
              <b>{result.accuracy === null ? '—' : result.accuracy + '%'}</b>
            </div>
          }) : <p className="muted">导入题库并练习后显示数据。</p>}
        </section>
      </div>
    </>
  )
}
