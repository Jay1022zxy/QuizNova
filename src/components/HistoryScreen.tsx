import { ArrowLeft, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, History } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { answerHistory, type Attempt, type Bank, type HistoryPeriod, type Question } from '../study/model'
import './history.css'

const periods = { all: '所有', week: '周', month: '月', year: '年' } as const
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const outcomes = { correct: '答对', wrong: '答错', ungraded: '未判分' }
const pad = (n: number) => String(n).padStart(2, '0')
const shortDate = (d: Date) => `${d.getMonth() + 1}月${d.getDate()}日`
const fullDate = (d: Date) => d.getFullYear() + '年' + shortDate(d)
const inputDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
type History = ReturnType<typeof answerHistory>
type Group = History['groups'][number]
export type QuestionIndex = ReadonlyMap<string, { bank: Bank; question: Question }>

function rangeLabel(period: HistoryPeriod, { start, end }: History) {
  const last = new Date(end.getTime() - 1)
  if (period === 'all') return fullDate(start) + ' 至今'
  if (period === 'year') return start.getFullYear() + '年'
  if (period === 'month') return start.getFullYear() + '年' + (start.getMonth() + 1) + '月'
  return start.getFullYear() === last.getFullYear()
    ? fullDate(start) + ' – ' + shortDate(last)
    : inputDate(start) + ' – ' + inputDate(last)
}

function monthLabel({ date, through }: Group) {
  const from = date.getMonth() + 1
  if (!through) return from + '月'
  if (date.getFullYear() !== through.getFullYear()) {
    return `${date.getFullYear()}.${from}~${through.getFullYear()}.${through.getMonth() + 1}`
  }
  return `${from}~${through.getMonth() + 1}月`
}

function HistoryChart({ period, history, selected, onSelect }: {
  period: HistoryPeriod; history: History; selected?: Group; onSelect: (group: Group) => void
}) {
  const { groups, unit } = history
  const peak = Math.max(1, ...groups.map(group => group.total))
  const chart = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (chart.current) chart.current.scrollLeft = period === 'all' ? chart.current.scrollWidth : 0
  }, [period, history])
  const calendar = period === 'month'
  return <section className="panel history-chart">
    <div className="panel-heading">
      <h2>{calendar ? '答题日历' : unit === 'day' ? '每日作答' : '每月作答'}</h2>
      <span className="muted">练习 {history.days} 天</span>
    </div>
    <div ref={chart} className={calendar ? 'history-calendar' : 'history-bars ' + period}>
      {calendar && weekdays.map(day => <span key={day}>{day}</span>)}
      {groups.map((group, i) => {
        const { date, through, total, correct } = group
        const active = selected === group
        const crossYear = through && through.getFullYear() !== date.getFullYear()
        const label = unit === 'day' ? fullDate(date) : (crossYear ? '' : date.getFullYear() + '年') + monthLabel(group)
        const showYear = period === 'all' && !crossYear && history.first.getFullYear() !== groups.at(-1)?.date.getFullYear()
        return <button key={date.getTime()} disabled={!total} aria-pressed={active}
          aria-label={`${label}，作答 ${total} 次，答对 ${correct} 次`}
          className={through ? 'history-gap' : undefined} onClick={() => onSelect(group)}
          style={calendar && i === 0 ? { gridColumnStart: (date.getDay() + 6) % 7 + 1 } : undefined}>
          {calendar ? <>
            <span>{date.getDate()}</span>
            {total > 0 && <strong>{total}</strong>}
          </> : <>
            <span className="history-plot">
              {total > 0 && <strong>{total}</strong>}
              <span style={{ height: total / peak * 100 + '%' }} />
            </span>
            <span>{period === 'week' ? '周' + weekdays[i] : period === 'year' ? date.getMonth() + 1 : monthLabel(group)}</span>
            {period === 'week' && <small>{date.getMonth() + 1}/{date.getDate()}</small>}
            {showYear && <small>{date.getFullYear()}</small>}
          </>}
        </button>
      })}
    </div>
    <p className="muted">{!history.total ? '这段时间没有作答记录。' : selected
      ? `${unit === 'day' ? shortDate(selected.date) : selected.date.getFullYear() + '年' + monthLabel(selected)} · 作答 ${selected.total} 次 · 正确率 ${selected.accuracy === null ? '—' : selected.accuracy.toFixed(1) + '%'}`
      : calendar ? '日期下方为作答次数，点日期查看明细。' : '点选' + (unit === 'day' ? '日期' : '月份') + '查看作答明细。'}</p>
  </section>
}

function Records({ records, index }: { records: Attempt[]; index: QuestionIndex }) {
  const [limit, setLimit] = useState(30)
  function answer(question: Question, values: string[]) {
    return values.map(value => question.choices.find(option => option.key === value)?.text ?? value).join('、') || '—'
  }
  return <>
    {records.slice(0, limit).map((attempt, i) => {
      const source = index.get(attempt.questionId)
      const date = new Date(attempt.at)
      const newDay = !i || new Date(records[i - 1].at).toDateString() !== date.toDateString()
      return <div key={i}>
        {newDay && <h3>{fullDate(date)} · 周{weekdays[(date.getDay() + 6) % 7]}</h3>}
        <details>
          <summary>
            <span className={'history-status ' + attempt.outcome}>{outcomes[attempt.outcome]}</span>
            <span className="row-copy"><strong>{source?.question.prompt ?? '原题已移除'}</strong>
              <small>{pad(date.getHours())}:{pad(date.getMinutes())} · {source?.bank.name}</small>
            </span>
            <ChevronDown size={16} />
          </summary>
          {source && <div className="history-answer question-text">
            <p>{source.question.prompt}</p>
            <p>我的答案：{answer(source.question, attempt.response)}</p>
            <p>当前参考答案：{answer(source.question, source.question.answer)}</p>
          </div>}
        </details>
      </div>
    })}
    {limit < records.length && <button className="text-button" onClick={() => setLimit(limit + 30)}>加载更多记录<ChevronDown size={16} /></button>}
  </>
}

export function HistoryScreen({ attempts, index, scope, bankId, earliest, onBack }: {
  attempts: Attempt[]; index: QuestionIndex; scope: ReactNode; bankId: string; earliest: Date; onBack: () => void
}) {
  const [period, setPeriod] = useState<HistoryPeriod>('all')
  const [focus, setFocus] = useState(() => new Date())
  const [selectedDate, setSelectedDate] = useState<Date>()
  const history = useMemo(() => answerHistory(attempts, period, focus), [attempts, period, focus])
  const { start, end, total, correct, wrong, accuracy } = history
  const today = new Date()
  const selected = history.groups.find(group => group.date.getTime() === selectedDate?.getTime())
  const records = selectedDate ? selected?.records ?? [] : history.entries
  function show(next: HistoryPeriod, date: Date) {
    setSelectedDate(undefined)
    setPeriod(next)
    setFocus(new Date(Math.max(earliest.getTime(), Math.min(date.getTime(), Date.now()))))
  }

  return <div className="narrow-page history-page">
    <div className="page-heading">
      <button className="icon-button" aria-label="返回学习统计" onClick={onBack}><ArrowLeft size={22} /></button>
      <h1>答题记录</h1>
      {scope}
    </div>
    {!attempts.length ? <section className="panel empty"><History size={30} /><h2>{bankId ? '本题库还没有答题记录' : '还没有答题记录'}</h2>
      <p>第一次作答后，就能在这里查看练习趋势和答题明细。</p></section> : <>
      <div className="history-tabs" role="group" aria-label="统计周期">
        {(Object.keys(periods) as HistoryPeriod[]).map(key =>
          <button key={key} aria-pressed={period === key} onClick={() => show(key, key === 'all' ? today : focus)}>{periods[key]}</button>)}
      </div>
      <div className="history-range">
        {period !== 'all' && <button className="icon-button" disabled={start <= earliest}
          aria-label={'上一' + periods[period]} onClick={() => show(period, new Date(start.getTime() - 1))}><ChevronLeft size={20} /></button>}
        <label><CalendarDays size={17} />{rangeLabel(period, history)}
          {period !== 'all' && <input type="date" aria-label="跳转到日期" value={inputDate(focus)}
            min={inputDate(earliest)} max={inputDate(today)} onChange={event => {
              if (event.target.value) show(period, new Date(event.target.value + 'T00:00:00'))
            }} />}
        </label>
        {period !== 'all' && <button className="icon-button" disabled={end > today}
          aria-label={'下一' + periods[period]} onClick={() => show(period, end)}><ChevronRight size={20} /></button>}
      </div>
      {period !== 'all' && end <= today && <button className="text-button history-current" onClick={() => show(period, today)}>回到本{periods[period]}</button>}
      <div className="history-total">
        <div>作答次数<strong>{total}</strong></div>
        <div>答对<strong>{correct}</strong></div>
        <div>答错<strong>{wrong}</strong></div>
        <div>正确率<strong>{accuracy === null ? '—' : accuracy.toFixed(1) + '%'}</strong></div>
      </div>
      {total > correct + wrong && <p className="muted">{total - correct - wrong} 次未判分，不计入正确率。</p>}
      <HistoryChart history={history} period={period} selected={selected}
        onSelect={group => setSelectedDate(group === selected ? undefined : group.date)} />
      {(!!records.length || selectedDate) && <section className="panel history-records">
        <div className="panel-heading"><h2>作答明细 <small className="muted">{records.length} 条</small></h2>
          {selectedDate && <button className="text-button" onClick={() => setSelectedDate(undefined)}>清除筛选</button>}
        </div>
        {selectedDate && !records.length && <p className="muted">本题库在{history.unit === 'day' ? fullDate(selectedDate)
          : selectedDate.getFullYear() + '年' + (selectedDate.getMonth() + 1) + '月'}没有作答记录。</p>}
        <Records key={bankId + '-' + period + '-' + start.getTime() + '-' + selectedDate?.getTime()} index={index} records={records} />
      </section>}
    </>}
  </div>
}
