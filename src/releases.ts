import { useCallback, useEffect, useRef, useState } from 'react'
import { version } from '../package.json'

const releaseApi = 'https://api.github.com/repos/Jay1022zxy/QuizNova/releases/latest'
const releasePage = 'https://github.com/Jay1022zxy/QuizNova/releases'
export const latestReleaseUrl = releasePage + '/latest'

export interface Release {
  version: string
  notes: string
  url: string
}

export class ReleaseRateLimit extends Error {
  constructor(headers: Headers) {
    const reset = Number(headers.get('X-RateLimit-Reset')) * 1000
    const delay = Number(headers.get('Retry-After')) || 60
    const retryAt = reset > Date.now() ? reset : Date.now() + delay * 1000
    const time = new Date(retryAt).toLocaleTimeString('zh-CN')
    super(`GitHub 请求已达上限，请在 ${time} 后重试，或直接打开发布页。`)
  }
}

async function fetchUpdate(): Promise<Release | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(releaseApi, { signal: controller.signal, cache: 'no-cache' })
    if (response.status === 429 || (response.status === 403 && response.headers.get('X-RateLimit-Remaining') === '0')) {
      throw new ReleaseRateLimit(response.headers)
    }
    if (!response.ok) throw new Error('GitHub ' + response.status)
    const { tag_name: tag, body, draft, prerelease } = await response.json()
    if (draft || prerelease) return null
    const match = /^v?(\d+\.\d+\.\d+)$/.exec(tag)
    if (!match) throw new Error('无法识别发布版本号')
    const current = version.split('.').map(Number)
    const next = match[1].split('.').map(Number)
    const difference = next.findIndex((part, index) => part !== current[index])
    if (difference < 0 || next[difference] < current[difference]) return null
    return { version: match[1], notes: body?.trim() || '', url: releasePage + '/tag/' + tag }
  } finally {
    clearTimeout(timer)
  }
}

export function useReleaseCheck() {
  const [available, setAvailable] = useState<Release | null>(null)
  const pending = useRef<Promise<Release | null> | null>(null)
  const check = useCallback(() => {
    if (!pending.current) {
      pending.current = fetchUpdate().then(release => {
        setAvailable(release)
        return release
      }).finally(() => { pending.current = null })
    }
    return pending.current
  }, [])

  useEffect(() => {
    if (navigator.onLine) void check().catch(() => {})
  }, [check])

  return { available, check }
}
