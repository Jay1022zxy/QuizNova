import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { useEffect, useLayoutEffect, useState } from 'react'

const storageKey = 'tijing.preferences'
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')

export const accents = [
  { value: 'pine', label: '松绿' },
  { value: 'purple', label: '亮紫' },
  { value: 'ocean', label: '海蓝' },
  { value: 'coral', label: '珊瑚' },
  { value: 'amber', label: '琥珀' },
  { value: 'rose', label: '玫瑰' },
] as const

export interface Preferences {
  theme: 'system' | 'light' | 'dark'
  accent: typeof accents[number]['value']
  font: 'system' | 'serif'
  fontSize: 'small' | 'normal' | 'large'
  apiKey: string
  explanationPrompt: string
  acknowledgedVersion: string
  ignoredRelease?: string
  autoNext: boolean
  delayMs: number
  slideQuestions: boolean
}

const defaults: Preferences = {
  theme: 'system', accent: 'pine', font: 'system', fontSize: 'normal',
  apiKey: '', explanationPrompt: '', acknowledgedVersion: '', autoNext: true, delayMs: 0, slideQuestions: true,
}

function loadPreferences(): Preferences {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(storageKey) ?? '{}') }
  } catch {
    return defaults
  }
}

export function usePreferences() {
  const [preferences, setPreferences] = useState(loadPreferences)
  const [systemDark, setSystemDark] = useState(systemTheme.matches)
  const theme = preferences.theme === 'system' ? (systemDark ? 'dark' : 'light') : preferences.theme
  const { accent, font, fontSize } = preferences

  useEffect(() => {
    const change = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    systemTheme.addEventListener('change', change)
    return () => systemTheme.removeEventListener('change', change)
  }, [])

  useLayoutEffect(() => {
    const root = document.documentElement
    Object.assign(root.dataset, { theme, accent, font, fontSize })
    const background = getComputedStyle(root).backgroundColor
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background)
  }, [theme, accent, font, fontSize])

  useEffect(() => {
    if (Capacitor.getPlatform() === 'android') {
      void SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
    }
  }, [theme])

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(preferences))
    } catch {
      // The selection still applies to this session.
    }
  }, [preferences])

  function changePreferences(changes: Partial<Preferences>) {
    setPreferences(current => ({ ...current, ...changes }))
  }

  return { preferences, changePreferences }
}
