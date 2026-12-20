import { createStore, getMany, setMany } from 'idb-keyval'
import { useEffect, useRef, useState } from 'react'
import { saveBankExplanations, type StudyData } from './model'
import { sampleBank } from './sample'
import { usageFromCachedExplanations } from './bankFile'

const keys = ['banks', 'sessions', 'attempts', 'favorites', 'notes', 'aiExplanations', 'unsure', 'apiUsage'] as const
type Key = (typeof keys)[number]
const database = createStore('quiznova', 'study')

function defaultStudy(): StudyData {
  return { banks: [sampleBank], sessions: [], attempts: [], favorites: [], unsure: [], notes: {}, aiExplanations: {}, apiUsage: [] }
}

export function useStudy() {
  const [data, setData] = useState<StudyData>()
  const [loadFailed, setLoadFailed] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const current = useRef<StudyData>(defaultStudy())
  const dirty = useRef(new Set<Key>())

  useEffect(() => {
    let mounted = true
    getMany([...keys], database).then(([banks, sessions, attempts, favorites, notes, aiExplanations, unsure, apiUsage]) => {
      if (!mounted) return
      const initial = defaultStudy()
      const loadedBanks = banks ?? initial.banks
      const generated = aiExplanations ?? initial.aiExplanations
      const updatedBanks = saveBankExplanations(loadedBanks, generated)
      current.current = {
        banks: updatedBanks, sessions: sessions ?? initial.sessions,
        attempts: attempts ?? initial.attempts, favorites: favorites ?? initial.favorites, notes: notes ?? initial.notes,
        aiExplanations: generated,
        unsure: unsure ?? initial.unsure,
        apiUsage: apiUsage ?? usageFromCachedExplanations(generated),
      }
      setData(current.current)
      if (updatedBanks !== loadedBanks) dirty.current.add('banks')
      if (!apiUsage && current.current.apiUsage.length) dirty.current.add('apiUsage')
      save()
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
