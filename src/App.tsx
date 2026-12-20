import { BookOpen, ChartNoAxesColumnIncreasing, CircleHelp, House, Settings, Star, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ImportScreen } from './components/ImportScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { PracticeScreen } from './components/PracticeScreen'
import { BankScreen, CollectionScreen, Dashboard, Library, StatsScreen } from './components/Screens'
import { Brand, EmptyState, InstallButton } from './components/ui'
import { explainWithDeepSeek } from './import/deepseek'
import {
  createSession, editBankQuestion, getWrongIds, grade, modes, moveSession, replaceSession, sessionResults,
  type AiExplanation, type Bank, type PracticeMode, type Question, type QuestionKind, type Session, type StudyData,
} from './study/model'
import { useStudy } from './study/store'
import { usePreferences } from './preferences'

const navigation = [
  { path: 'home', title: '学习首页', mobile: '首页', icon: House },
  { path: 'library', title: '我的题库', mobile: '题库', icon: BookOpen },
  { path: 'stats', title: '学习统计', mobile: '统计', icon: ChartNoAxesColumnIncreasing },
] as const

const collections = [
  { path: 'wrong', title: '错题本', icon: CircleHelp },
  { path: 'favorite', title: '收藏夹', icon: Star },
] as const

const readPath = () => window.location.hash.slice(1) || 'home'

function StudyApp({ data, update, saveFailed, retrySave }: {
  data: StudyData; update: (change: (current: StudyData) => StudyData) => void
  saveFailed: boolean; retrySave: () => void
}) {
  const [path, setPath] = useState(readPath)
  const requests = useRef(new WeakMap<Question, Promise<AiExplanation>>())
  const { preferences, changePreferences } = usePreferences()
  useEffect(() => {
    const read = () => { setPath(readPath()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])

  function go(next: string) {
    if (readPath() !== next) window.location.hash = next
    setPath(next)
    window.scrollTo(0, 0)
  }

  const [page, id] = path.split('/')
  const index = useMemo(() => new Map(data.banks.flatMap(bank => bank.questions.map(question => [question.id, { bank, question }] as const))), [data.banks])
  const wrong = useMemo(() => getWrongIds(data.attempts), [data.attempts])
  const active = data.sessions.filter(session => !session.finished).sort((a, b) => b.updatedAt - a.updatedAt)[0]
  const bank = data.banks.find(item => item.id === id)
  const session = data.sessions.find(item => item.id === id)
  const selected = session && index.get(session.order[session.position])

  function start(mode: PracticeMode, from: Bank | null, count?: number, kind?: QuestionKind) {
    const bankId = from?.id ?? null
    const matches = (item: Session) => item.bankId === bankId && item.mode === mode && item.kind === kind
    const existing = data.sessions.find(item => matches(item) && !item.finished)
    if (existing) {
      update(current => replaceSession(current, { ...existing, updatedAt: Date.now() }))
      go('practice/' + existing.id)
      return
    }
    const ids = from ? from.questions.filter(question => (!kind || question.kind === kind) && (mode !== 'wrong' || wrong.has(question.id)))
      .map(question => question.id)
      : [...(mode === 'wrong' ? wrong : data.favorites)].filter(questionId => index.has(questionId))
    if (!ids.length) return
    const started = createSession(ids, mode, bankId, count, kind)
    update(current => ({
      ...current, sessions: [...current.sessions.filter(item => !matches(item)), started],
    }))
    go('practice/' + started.id)
  }

  let content
  if (page === 'library') content = <Library banks={data.banks} go={go} />
  else if (page === 'stats') content = <StatsScreen banks={data.banks} attempts={data.attempts} wrongCount={wrong.size} />
  else if (page === 'settings') content = <SettingsScreen preferences={preferences} onChange={changePreferences} />
  else if (page === 'import') content = <ImportScreen apiKey={preferences.apiKey} onKeyChange={apiKey => changePreferences({ apiKey })} onBack={() => go('library')} onImport={(imported, records) => {
    update(current => ({
      ...current,
      banks: [imported, ...current.banks],
      ...(records && {
        sessions: [...current.sessions, ...records.sessions],
        attempts: [...current.attempts, ...records.attempts],
        favorites: [...current.favorites, ...records.favorites],
        notes: { ...current.notes, ...records.notes },
      }),
    }))
    go('bank/' + imported.id)
  }} />
  else if (page === 'bank' && bank) content = <BankScreen key={bank.id} bank={bank} study={data} onBack={() => go('library')}
    onStart={(mode, count, kind) => start(mode, bank, count, kind)}
    onEdit={edited => update(current => editBankQuestion(current, bank.id, edited))}
    onDelete={() => {
      const ids = new Set(bank.questions.map(question => question.id))
      update(current => ({
        ...current,
        banks: current.banks.filter(item => item.id !== bank.id),
        sessions: current.sessions.filter(item => !item.order.some(questionId => ids.has(questionId))),
        attempts: current.attempts.filter(item => item.bankId !== bank.id),
        favorites: current.favorites.filter(questionId => !ids.has(questionId)),
        notes: Object.fromEntries(Object.entries(current.notes).filter(([questionId]) => !ids.has(questionId))),
        aiExplanations: Object.fromEntries(Object.entries(current.aiExplanations).filter(([questionId]) => !ids.has(questionId))),
      }))
      go('library')
    }} />
  else if (page === 'wrong' || page === 'favorite') {
    const ids = page === 'wrong' ? [...wrong] : data.favorites
    const entries = ids.flatMap(questionId => {
      const entry = index.get(questionId)
      return entry ? [entry] : []
    })
    content = <CollectionScreen type={page} entries={entries} banks={data.banks}
      onStart={bank => start(page, bank ?? null)}
      resumable={bankId => data.sessions.some(item => item.mode === page && item.bankId === bankId && !item.finished)} />
  } else if (page === 'practice' && session && selected) {
    const { question } = selected
    const roundId = session.id
    const attempts = sessionResults(session, data.attempts)
    const title = data.banks.find(item => item.id === session.bankId)?.name ?? modes[session.mode]
    const destination = session.mode === 'wrong' ? 'wrong' : session.bankId ? 'bank/' + session.bankId : session.mode
    const matches = (attempt: StudyData['attempts'][number]) => attempt.sessionId === roundId && attempt.questionId === question.id
    function updateRound(change: (current: StudyData, live: Session) => StudyData) {
      update(current => {
        const live = current.sessions.find(item => item.id === roundId)
        if (!live || live.finished || live.order[live.position] !== question.id) return current
        return change(current, live)
      })
    }
    content = <PracticeScreen key={session.id + '/' + question.id} session={session} attempts={attempts} title={title} question={question}
      favorite={data.favorites.includes(question.id)} note={data.notes[question.id] ?? ''}
      autoNext={preferences.autoNext} delayMs={preferences.delayMs}
      hasApiKey={Boolean(preferences.apiKey.trim())} aiExplanation={data.aiExplanations[question.id]}
      onSettings={() => go('settings')}
      onExplain={() => {
        const pending = requests.current.get(question)
        if (pending) return pending
        const response = attempts.find(attempt => attempt.questionId === question.id)?.response
        const request = explainWithDeepSeek(question, preferences.apiKey, response).then(explanation => {
          update(current => current.banks.some(bank => bank.id === selected.bank.id && bank.questions.includes(question))
            ? { ...current, aiExplanations: { ...current.aiExplanations, [question.id]: explanation } } : current)
          return explanation
        }).finally(() => requests.current.delete(question))
        requests.current.set(question, request)
        return request
      }}
      onClose={() => go(destination)} onStats={() => go('stats')}
      onEdit={edited => update(current => editBankQuestion(current, selected.bank.id, edited))}
      onFavorite={() => update(current => ({
        ...current, favorites: current.favorites.includes(question.id)
          ? current.favorites.filter(questionId => questionId !== question.id) : [...current.favorites, question.id],
      }))}
      onDraft={draft => updateRound((current, live) => replaceSession(current, { ...live, draft, updatedAt: Date.now() }))}
      onAnswer={response => updateRound((current, live) => {
        if (!live.retrying && current.attempts.some(matches)) return current
        const updated = replaceSession(current, { ...live, draft: [], retrying: false, updatedAt: Date.now() })
        return {
          ...updated,
          attempts: [...current.attempts, {
            sessionId: session.id, questionId: question.id, bankId: selected.bank.id,
            response, outcome: grade(question, response), at: Date.now(),
          }],
        }
      })}
      onSelfMark={correct => updateRound((current, live) => {
        const last = current.attempts.filter(matches).at(-1)
        if (live.retrying || last?.outcome !== 'ungraded') return current
        return { ...current, attempts: current.attempts.map(attempt => attempt === last
          ? { ...attempt, outcome: correct ? 'correct' : 'wrong' } : attempt) }
      })}
      onNote={value => update(current => {
        const notes = { ...current.notes }
        if (value) notes[question.id] = value
        else delete notes[question.id]
        return { ...current, notes }
      })}
      onRedo={() => {
        updateRound((current, live) => live.retrying || !current.attempts.some(matches) ? current
          : replaceSession(current, { ...live, draft: [], retrying: true, updatedAt: Date.now() }))
        window.scrollTo(0, 0)
      }}
      onJump={position => {
        updateRound((current, live) => replaceSession(current, moveSession(live, position)))
        window.scrollTo(0, 0)
      }}
      onNext={() => {
        updateRound((current, live) => {
          if (live.position + 1 < live.order.length) return replaceSession(current, moveSession(live, live.position + 1))
          if (live.retrying || !current.attempts.some(matches)) return current
          const answered = new Set(sessionResults(live, current.attempts).map(attempt => attempt.questionId))
          const skipped = live.order.findIndex(questionId => !answered.has(questionId))
          return replaceSession(current, skipped >= 0 ? moveSession(live, skipped)
            : { ...live, finished: true, updatedAt: Date.now() })
        })
        window.scrollTo(0, 0)
      }} />
  } else if (page === 'practice' || page === 'bank') {
    content = <EmptyState title="找不到这次练习或题库" action={<button className="button primary" onClick={() => go('library')}>返回题库</button>} />
  } else content = <Dashboard data={data} active={active} wrongCount={wrong.size} go={go} onStart={item => start('ordered', item)} />

  const tab = page === 'bank' || page === 'import' ? 'library' : page
  const practicing = page === 'practice' && Boolean(session && selected)
  return (
    <div className={'app-shell' + (practicing ? ' practicing' : '')}>
      <aside className="sidebar">
        <button className="brand-button" onClick={() => go('home')}><Brand /></button>
        <nav aria-label="主导航">
          {navigation.map(({ path, title, icon: Icon }) =>
            <button key={path} className={'nav-button' + (tab === path ? ' active' : '')} aria-current={tab === path ? 'page' : undefined}
              onClick={() => go(path)}><Icon size={20} />{title}</button>
          )}
          <div className="nav-divider" />
          {collections.map(({ path, title, icon: Icon }) =>
            <button key={path} className={'nav-button' + (tab === path ? ' active' : '')} aria-current={tab === path ? 'page' : undefined}
              onClick={() => go(path)}><Icon size={20} />{title}</button>
          )}
        </nav>
        <div className="sidebar-footer">
          <button className={'nav-button settings-button' + (page === 'settings' ? ' active' : '')}
            aria-current={page === 'settings' ? 'page' : undefined} onClick={() => go('settings')}><Settings size={19} />设置</button>
          <InstallButton />
          <span>题库和记录保存在此设备</span>
        </div>
      </aside>
      <header className="mobile-header">
        <button className="brand-button" onClick={() => go('home')}><Brand /></button>
        <div className="header-actions">
          <button className="icon-button" aria-label="设置" onClick={() => go('settings')}><Settings size={20} /></button>
          <button className="button secondary" onClick={() => go('import')}><Upload size={16} />导入</button>
        </div>
      </header>
      <main className="main-content">
        {saveFailed && <div className="notice error" role="alert">本次更改尚未写入设备。<button className="text-button" onClick={retrySave}>重试保存</button></div>}
        {content}
      </main>
      <nav className="mobile-nav" aria-label="手机导航">
        {navigation.map(({ path, mobile, icon: Icon }) =>
          <button key={path} className={tab === path ? 'active' : ''} aria-current={tab === path ? 'page' : undefined}
            onClick={() => go(path)}><Icon size={22} />{mobile}</button>
        )}
      </nav>
    </div>
  )
}

export default function App() {
  const { data, update, loadFailed, saveFailed, retrySave } = useStudy()
  if (loadFailed) return <main className="loading-page">
    <EmptyState title="无法读取本地题库" detail="请确认当前环境允许保存网站数据。" action={
      <button className="button primary" onClick={() => location.reload()}>重新加载</button>
    } />
  </main>
  if (!data) return <main className="loading-page" role="status"><Brand /><p>正在打开题库…</p></main>
  return <StudyApp data={data} update={update} saveFailed={saveFailed} retrySave={retrySave} />
}
