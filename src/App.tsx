import { BookOpen, ChartNoAxesColumnIncreasing, CircleHelp, Download, Flag, House, Settings, Star } from 'lucide-react'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { ImportScreen } from './components/ImportScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { UpdateNotice } from './components/UpdateNotice'
import { version } from '../package.json'
import { PracticeScreen } from './components/PracticeScreen'
import { ExamScreen } from './components/ExamScreen'
import { BankScreen, CollectionScreen, Dashboard, Library, StatsScreen } from './components/Screens'
import { Brand, EmptyState, InstallButton } from './components/ui'
import { explainWithDeepSeek } from './import/deepseek'
import {
  createExam, createSession, deleteBankQuestions, editBankQuestion, findLast, finishExam, getWeakIds, getWrongIds, grade, makeId, modes, moveSession, practiceView, replaceSession,
  sameScope, saveBankExplanations, selectQuestions, selectStudyBanks, sessionResults, shufflePracticeOptions, type AiExplanation, type ApiUsage, type Bank, type ExamQuota, type PracticeMode,
  type PracticeScope, type Question, type Session, type StudyData,
} from './study/model'
import { useStudy } from './study/store'
import { sampleBank } from './study/sample'
import { usePreferences } from './preferences'
import { useReleaseCheck } from './releases'

const navigation = [
  { path: 'home', title: '学习首页', mobile: '首页', icon: House },
  { path: 'library', title: '我的题库', mobile: '题库', icon: BookOpen },
  { path: 'stats', title: '学习统计', mobile: '统计', icon: ChartNoAxesColumnIncreasing },
] as const
const mobileNavigation = [...navigation, { path: 'settings', mobile: '设置', icon: Settings }] as const

const collections = [
  { path: 'wrong', title: '错题本', icon: CircleHelp },
  { path: 'favorite', title: '收藏夹', icon: Star },
  { path: 'unsure', title: '待巩固', icon: Flag },
] as const

const readPath = () => window.location.hash.slice(1) || 'home'

function StudyApp({ data, update, saveFailed, retrySave }: {
  data: StudyData; update: (change: (current: StudyData) => StudyData) => void
  saveFailed: boolean; retrySave: () => void
}) {
  const [path, setPath] = useState(readPath)
  const [motion, setMotion] = useState<{ id: string; position: number; direction: 'next' | 'previous' }>()
  const requests = useRef(new WeakMap<Question, Promise<AiExplanation>>())
  const { preferences, changePreferences } = usePreferences()
  useEffect(() => {
    const read = () => { setPath(readPath()); setMotion(undefined); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])

  function go(next: string, replace = false) {
    if (readPath() !== next) {
      if (replace) window.history.replaceState(null, '', '#' + next)
      else window.location.hash = next
    }
    setPath(next)
    setMotion(undefined)
    window.scrollTo(0, 0)
  }

  const [page, id] = path.split('/')
  const { available, check } = useReleaseCheck()
  const [dismissedRelease, setDismissedRelease] = useState('')
  function closeRelease(releaseVersion: string, ignore: boolean) {
    setDismissedRelease(releaseVersion)
    if (ignore) changePreferences({ ignoredRelease: releaseVersion })
  }
  const index = useMemo(() => new Map(data.banks.flatMap(bank => bank.questions.map(question => [question.id, { bank, question }] as const))), [data.banks])
  const wrong = useMemo(() => getWrongIds(data.attempts), [data.attempts])
  const answeredIds = useMemo(() => new Set(data.attempts.map(attempt => attempt.questionId)), [data.attempts])
  const active = data.sessions.filter(session => !session.finished).sort((a, b) => b.updatedAt - a.updatedAt)[0]
  const bank = data.banks.find(item => item.id === id)
  const session = data.sessions.find(item => item.id === id)
  const selected = session && index.get(session.order[session.position])
  const direction = preferences.slideQuestions && motion && session?.id === motion.id && session.position === motion.position
    ? motion.direction : undefined
  const questionHistory = selected
    ? data.attempts.filter(attempt => attempt.bankId === selected.bank.id && attempt.questionId === selected.question.id) : []

  function animateMove(from: Session, position: number) {
    if (preferences.slideQuestions && position !== from.position) {
      setMotion({ id: from.id, position, direction: position > from.position ? 'next' : 'previous' })
    }
    return moveSession(from, position)
  }

  function recordApiCost(kind: ApiUsage['kind'], cost: number | null) {
    const entry: ApiUsage = { id: makeId(), kind, cost }
    update(current => ({ ...current, apiUsage: [...current.apiUsage, entry] }))
  }
  const runningExam = data.sessions.some(item => item.exam && !item.finished)
  const finishExpired = useEffectEvent(() => {
    const now = Date.now()
    update(current => current.sessions.reduce((next, item) => item.exam && !item.finished && item.exam.endsAt <= now
      ? finishExam(next, item, now) : next, current))
  })
  useEffect(() => {
    if (!runningExam) return
    finishExpired()
    const timer = window.setInterval(finishExpired, 1000)
    return () => window.clearInterval(timer)
  }, [runningExam])

  function start(mode: PracticeMode, from: Bank | null, count?: number, scope: PracticeScope = {}, questionId?: string, shuffleOptions = false) {
    const bankId = from?.id ?? null
    const matches = (item: Session) => item.bankId === bankId && item.mode === mode && sameScope(item, scope)
    const existing = findLast(data.sessions, item => matches(item) && !item.finished && (!questionId || item.order.includes(questionId)))
    if (existing) {
      const opened = questionId ? moveSession(existing, existing.order.indexOf(questionId)) : existing
      update(current => replaceSession(current, { ...opened, updatedAt: Date.now() }))
      go('practice/' + existing.id)
      return
    }
    const collection = mode === 'weak' && from ? getWeakIds(data.attempts, from.id, scope.maxAccuracy ?? 80)
      : mode === 'wrong' ? wrong : mode === 'unsure' ? new Set(data.unsure) : mode === 'favorite' ? new Set(data.favorites) : null
    const questions = from && selectQuestions(from.questions, scope, answeredIds)
      .filter(question => !collection || collection.has(question.id))
    const ids = questions ? questions.map(question => question.id) : [...(collection ?? [])].filter(questionId => index.has(questionId))
    if (!ids.length) return
    const created = createSession(ids, mode, bankId, count, scope)
    if ((mode === 'shuffle' || mode === 'draw') && shuffleOptions && questions) {
      const included = new Set(created.order)
      created.optionOrder = shufflePracticeOptions(questions.filter(question => included.has(question.id)))
    }
    const started = questionId ? moveSession(created, created.order.indexOf(questionId)) : created
    update(current => ({
      ...current, sessions: [...current.sessions.filter(item => !matches(item)), started],
    }))
    go('practice/' + started.id)
  }

  function startExam(bank: Bank, scope: PracticeScope, quota: ExamQuota, minutes: number) {
    const round = createExam(selectQuestions(bank.questions, scope, answeredIds), bank.id, quota, minutes, scope)
    if (!round) return
    update(current => ({ ...current, sessions: [...current.sessions, round] }))
    go('practice/' + round.id)
  }

  let content
  function deleteBanks(ids: ReadonlySet<string>) {
    update(current => selectStudyBanks(current, new Set(current.banks.filter(item => !ids.has(item.id)).map(item => item.id))))
  }

  if (page === 'library') content = <Library study={data} go={go} onDelete={deleteBanks}
    onTogglePin={id => update(current => ({
      ...current, banks: current.banks.map(item => item.id === id ? { ...item, pinned: !item.pinned } : item),
    }))} />
  else if (page === 'stats') content = <StatsScreen banks={data.banks} attempts={data.attempts} index={index}
    history={id === 'history'} onHistory={() => go('stats/history')} onBack={() => go('stats', true)} />
  else if (page === 'settings') content = <SettingsScreen section={id} preferences={preferences}
    onChange={changePreferences} onBack={() => go('settings', true)} onCheck={check} onCloseRelease={closeRelease} />
  else if (page === 'import') content = <ImportScreen apiKey={preferences.apiKey} onKeyChange={apiKey => changePreferences({ apiKey })} onBack={() => go('library')}
    onApiCost={cost => recordApiCost('import', cost)}
    onRestore={backup => {
      const restoredBanks = saveBankExplanations(backup.banks, backup.aiExplanations)
      update(current => {
        const pristine = current.banks.length === 1 && JSON.stringify(current.banks[0]) === JSON.stringify(sampleBank) &&
          !current.sessions.length && !current.attempts.length && !current.favorites.length && !current.unsure.length &&
          !Object.keys(current.notes).length && !Object.keys(current.aiExplanations).length
        return {
          banks: pristine ? restoredBanks : [...restoredBanks, ...current.banks], sessions: [...current.sessions, ...backup.sessions],
          attempts: [...current.attempts, ...backup.attempts], favorites: [...current.favorites, ...backup.favorites],
          unsure: [...current.unsure, ...backup.unsure], notes: { ...current.notes, ...backup.notes },
          aiExplanations: { ...current.aiExplanations, ...backup.aiExplanations },
          apiUsage: [...new Map([...current.apiUsage, ...backup.apiUsage].map(entry => [entry.id, entry])).values()],
        }
      })
      go('library')
    }} onImport={(imported, records) => {
    update(current => ({
      ...current,
      banks: [imported, ...current.banks],
      ...(records && {
        sessions: [...current.sessions, ...records.sessions],
        attempts: [...current.attempts, ...records.attempts],
        favorites: [...current.favorites, ...records.favorites],
        unsure: [...current.unsure, ...(records.unsure ?? [])],
        notes: { ...current.notes, ...records.notes },
      }),
    }))
    go('bank/' + imported.id)
  }} />
  else if (page === 'bank' && bank) content = <BankScreen key={bank.id} bank={bank} study={data} answered={answeredIds} onBack={() => go('library')}
    onStart={(mode, count, scope, questionId, shuffleOptions) => start(mode, bank, count, scope, questionId, shuffleOptions)}
    onStartExam={(scope, quota, minutes) => startExam(bank, scope, quota, minutes)} onOpenSession={id => go('practice/' + id)}
    onRename={name => update(current => ({
      ...current, banks: current.banks.map(item => item.id === bank.id ? { ...item, name } : item),
    }))}
    onEdit={edited => update(current => editBankQuestion(current, bank.id, edited))}
    onBatchEdit={(ids, fields) => update(current => {
      const live = current.banks.find(item => item.id === bank.id)
      if (!live) return current
      let next = current
      if (fields.kind) {
        for (const question of live.questions) {
          if (ids.has(question.id) && question.kind !== fields.kind) {
            next = editBankQuestion(next, bank.id, { ...question, kind: fields.kind })
          }
        }
      }
      if (!fields.chapter) return next
      return { ...next, banks: next.banks.map(item => item.id === bank.id ? {
        ...item, questions: item.questions.map(question => ids.has(question.id) ? { ...question, chapter: fields.chapter } : question),
      } : item) }
    })}
    onBatchDelete={ids => update(current => deleteBankQuestions(current, bank.id, ids))}
    onDelete={() => {
      deleteBanks(new Set([bank.id]))
      go('library')
    }} />
  else if (page === 'wrong' || page === 'favorite' || page === 'unsure') {
    const ids = page === 'wrong' ? [...wrong] : page === 'favorite' ? data.favorites : data.unsure
    const entries = ids.flatMap(questionId => {
      const entry = index.get(questionId)
      return entry ? [entry] : []
    })
    content = <CollectionScreen key={page} type={page} entries={entries} banks={data.banks}
      onStart={bank => start(page, bank ?? null)}
      resumable={bankId => data.sessions.some(item => item.mode === page && item.bankId === bankId && !item.finished)} />
  } else if (page === 'practice' && session?.exam && selected) {
    content = <ExamScreen key={session.id} session={session} question={selected.question} title={selected.bank.name}
      attempts={sessionResults(session, data.attempts)} direction={direction}
      questionHistory={questionHistory} onClose={() => go('bank/' + selected.bank.id)}
      onJump={position => {
        update(current => {
          const live = current.sessions.find(item => item.id === session.id)
          return live && position >= 0 && position < live.order.length
            ? replaceSession(current, animateMove(live, position)) : current
        })
        window.scrollTo(0, 0)
      }} onAnswer={response => update(current => {
        const live = current.sessions.find(item => item.id === session.id)
        if (!live?.exam || live.finished) return current
        if (live.exam.endsAt <= Date.now()) return finishExam(current, live)
        const responses = { ...live.exam.responses }
        if (response.length) responses[selected.question.id] = response
        else delete responses[selected.question.id]
        return replaceSession(current, { ...live, exam: { ...live.exam, responses }, updatedAt: Date.now() })
      })} onFinish={() => update(current => {
        const live = current.sessions.find(item => item.id === session.id)
        return live ? finishExam(current, live) : current
      })} />
  } else if (page === 'practice' && session && selected) {
    const { question } = selected
    const roundId = session.id
    const attempts = sessionResults(session, data.attempts)
    const title = data.banks.find(item => item.id === session.bankId)?.name ?? modes[session.mode]
    const destination = session.mode === 'wrong' || session.mode === 'unsure' || session.mode === 'favorite'
      ? session.mode : session.bankId ? 'bank/' + session.bankId : session.mode
    const matches = (attempt: StudyData['attempts'][number]) => attempt.sessionId === roundId && attempt.questionId === question.id
    function updateRound(change: (current: StudyData, live: Session) => StudyData) {
      update(current => {
        const live = current.sessions.find(item => item.id === roundId)
        if (!live || live.finished || live.order[live.position] !== question.id) return current
        return change(current, live)
      })
    }
    content = <PracticeScreen key={session.id + '/' + question.id} session={session} attempts={attempts} title={title} question={question}
      direction={direction} questionHistory={questionHistory}
      favorite={data.favorites.includes(question.id)} note={data.notes[question.id] ?? ''}
      unsure={data.unsure.includes(question.id)} onUnsure={() => update(current => ({
        ...current, unsure: current.unsure.includes(question.id)
          ? current.unsure.filter(id => id !== question.id) : [...current.unsure, question.id],
      }))}
      autoNext={preferences.autoNext} delayMs={preferences.delayMs}
      hasApiKey={Boolean(preferences.apiKey.trim())} aiExplanation={data.aiExplanations[question.id]}
      onEditAi={text => update(current => {
        const edited = { [question.id]: { ...current.aiExplanations[question.id], text } }
        return { ...current, banks: saveBankExplanations(current.banks, edited, current.aiExplanations),
          aiExplanations: { ...current.aiExplanations, ...edited } }
      })}
      onSettings={() => go('settings/key')}
      onExplain={() => {
        const pending = requests.current.get(question)
        if (pending) return pending
        const request = explainWithDeepSeek(question, preferences.apiKey, preferences.explanationPrompt,
          cost => recordApiCost('explanation', cost)).then(explanation => {
          update(current => {
            if (!current.banks.some(bank => bank.id === selected.bank.id && bank.questions.includes(question))) {
              throw new Error('题目已更新，请重新生成 AI 解析。')
            }
            const generated = { [question.id]: explanation }
            return { ...current, banks: saveBankExplanations(current.banks, generated),
              aiExplanations: { ...current.aiExplanations, ...generated } }
          })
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
        const last = findLast(current.attempts, matches)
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
      onToggleAnswer={() => updateRound((current, live) => replaceSession(current, { ...live, answersHidden: !live.answersHidden }))}
      onViewChange={view => updateRound((current, live) => replaceSession(current, { ...live, view, updatedAt: Date.now() }))}
      onRedo={() => {
        updateRound((current, live) => live.retrying || !current.attempts.some(matches) ? current
          : replaceSession(current, { ...live, draft: [], retrying: true, updatedAt: Date.now() }))
        window.scrollTo(0, 0)
      }}
      onRestart={() => {
        const nextId = makeId()
        updateRound((current, live) => ({
          ...current,
          sessions: current.sessions.map(item => item === live ? {
            ...live, id: nextId, position: 0, draft: [], parked: undefined, retrying: undefined, updatedAt: Date.now(),
          } : item),
        }))
        go('practice/' + nextId, true)
      }}
      onJump={position => {
        updateRound((current, live) => replaceSession(current, animateMove(live, position)))
        window.scrollTo(0, 0)
      }}
      onNext={() => {
        updateRound((current, live) => {
          if (live.position + 1 < live.order.length) return replaceSession(current, animateMove(live, live.position + 1))
          if (practiceView(live) === 'memorize') return live.mode === 'memorize'
            ? replaceSession(current, { ...live, finished: true, updatedAt: Date.now() }) : current
          if (live.retrying || !current.attempts.some(matches)) return current
          const answered = new Set(sessionResults(live, current.attempts).map(attempt => attempt.questionId))
          const skipped = live.order.findIndex(questionId => !answered.has(questionId))
          return replaceSession(current, skipped >= 0 ? animateMove(live, skipped)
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
          <button className="button secondary" onClick={() => go('import')}><Download size={16} />导入</button>
        </div>
      </header>
      <main className="main-content">
        {page === 'home' && (preferences.acknowledgedVersion !== version
          ? <UpdateNotice version={version} onClose={() => changePreferences({ acknowledgedVersion: version })} />
          : available && available.version !== preferences.ignoredRelease && available.version !== dismissedRelease &&
            <UpdateNotice key={available.version} version={version} release={available} onClose={ignore => closeRelease(available.version, ignore)} />)}
        {saveFailed && <div className="notice error" role="alert">本次更改尚未写入设备。<button className="text-button" onClick={retrySave}>重试保存</button></div>}
        {content}
      </main>
      <nav className="mobile-nav" aria-label="手机导航">
        {mobileNavigation.map(({ path, mobile, icon: Icon }) =>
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
