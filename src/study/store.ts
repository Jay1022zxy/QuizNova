import { createStore, getMany, setMany } from 'idb-keyval'
import { useEffect, useRef, useState } from 'react'
import type { StudyData } from './model'
import { sampleBank } from './sample'

const keys = ['banks', 'sessions', 'attempts', 'favorites', 'notes', 'aiExplanations', 'unsure'] as const
type Key = (typeof keys)[number]
const database = createStore('quiznova', 'study')

function defaultStudy(): StudyData {
  return { banks: [sampleBank], sessions: [], attempts: [], favorites: [], unsure: [], notes: {}, aiExplanations: {} }
}

export function useStudy() {
  const [data, setData] = useState<StudyData>()
  const [loadFailed, setLoadFailed] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const current = useRef<StudyData>(defaultStudy())
  const dirty = useRef(new Set<Key>())

  useEffect(() => {
    let mounted = true
    getMany([...keys], database).then(([banks, sessions, attempts, favorites, notes, aiExplanations, unsure]) => {
      if (!mounted) return
      const initial = defaultStudy()
      current.current = {
        banks: banks ?? initial.banks, sessions: sessions ?? initial.sessions,
        attempts: attempts ?? initial.attempts, favorites: favorites ?? initial.favorites, notes: notes ?? initial.notes,
        aiExplanations: aiExplanations ?? initial.aiExplanations,
        unsure: unsure ?? initial.unsure,
      }
      setData(current.current)
    }).catch(() => { if (mounted) setLoadFailed(true) })
    return () => { mounted = false }
  }, [])

  function save() {
    const snapshot = current.current
    const changes = [...dirty.current]
    if (!changes.length) return

    void setMany(changes.map(key => [key, snapshot[key]]), database).then(() => {
      for (const key of changes) {
        if (snapshot[key] === current.current[key]) dirty.current.delete(key)
      }
      setSaveFailed(false)
    }).catch(() => setSaveFailed(true))
  }

  function update(change: (current: StudyData) => StudyData) {
    const before = current.current
    const next = change(before)
    if (next === before) return
    for (const key of keys) {
      if (before[key] !== next[key]) dirty.current.add(key)
    }
    current.current = next
    setData(next)
    save()
  }

  return { data, update, loadFailed, saveFailed, retrySave: save }
}
