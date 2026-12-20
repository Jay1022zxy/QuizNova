import { Capacitor } from '@capacitor/core'
import { useState } from 'react'
import type { Question } from '../study/model'
import { hasEnglish, translateEnglish } from '../study/translation'

export function useQuestionTranslation(question: Question) {
  const source = [question.prompt, ...question.choices.map(choice => choice.text)]
  const english = source.flatMap((text, index) => hasEnglish(text) ? [{ index, text }] : [])
  const [result, setResult] = useState<{ source: string[]; texts: (string | undefined)[] }>()
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const current = result && source.length === result.source.length && source.every((text, index) => text === result.source[index])

  async function toggle() {
    if (current) {
      setVisible(value => !value)
      return
    }
    if (pending) return
    setPending(true)
    setError('')
    try {
      const translated = await translateEnglish(english.map(item => item.text))
      const texts = english.reduce<(string | undefined)[]>((items, field, index) => {
        items[field.index] = translated[index]
        return items
      }, [])
      setResult({ source, texts })
      setVisible(true)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : '本地翻译暂不可用，请稍后重试。')
    } finally {
      setPending(false)
    }
  }

  return { available: Capacitor.getPlatform() !== 'ios' && english.length > 0, result: visible && current ? result.texts : undefined, pending, error, toggle }
}
