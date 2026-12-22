import { ArrowUpRight, ChevronRight, Monitor, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import type { Preferences } from '../preferences'
import { version } from '../../package.json'
import { logoUrl } from './ui'
import { usesAndroidTranslation } from '../study/translation'

const githubProfile = 'https://github.com/Jay1022zxy'
const releases = githubProfile + '/QuizNova/releases/latest'
const releaseApi = 'https://api.github.com/repos/Jay1022zxy/QuizNova/releases/latest'
const themes = [
  { value: 'system', label: '跟随系统', icon: Monitor },
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
] as const

function newerVersion(candidate: string) {
  const match = candidate.match(/^v?(\d+)\.(\d+)\.(\d+)$/)
  if (!match) return false
  const parts = match.slice(1).map(Number)
  const current = version.split('.').map(Number)
  const difference = parts.findIndex((part, index) => part !== current[index])
  return difference >= 0 && parts[difference] > current[difference]
}

export function SettingsScreen({ preferences, onChange }: {
  preferences: Preferences; onChange: (changes: Partial<Preferences>) => void
}) {
  const [checking, setChecking] = useState(false)
  const [update, setUpdate] = useState('')

  async function checkUpdates() {
    setChecking(true)
    setUpdate('')
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)
    try {
      const response = await fetch(releaseApi, { signal: controller.signal })
      if (response.status === 404 || response.status === 403 || response.status === 401) {
        setUpdate('请打开发布页，登录 GitHub 查看最新版本。')
      } else if (response.ok) {
        const latest = (await response.json()).tag_name
        setUpdate(typeof latest === 'string' && newerVersion(latest) ? '已有新版本 ' + latest + '。' : '当前已是最新版本。')
      } else {
        setUpdate('暂时无法检查更新，可以打开发布页查看。')
      }
    } catch {
      setUpdate('未能连接 GitHub，请检查网络或打开发布页。')
    } finally {
      clearTimeout(timer)
      setChecking(false)
    }
  }

  return <>
    <div className="page-heading"><div><h1>设置</h1></div></div>
    <div className="settings-grid">
      <section className="panel settings-panel">
        <h2>外观</h2>
        <fieldset className="radio-options settings-choices">
          <legend>显示模式</legend>
          {themes.map(({ value, label, icon: Icon }) =>
            <label className="radio-option appearance-option" key={value}>
              <Icon size={19} aria-hidden="true" /><strong>{label}</strong>
              <input type="radio" name="theme" checked={preferences.theme === value} onChange={() => onChange({ theme: value })} />
            </label>
          )}
        </fieldset>
        <fieldset className="radio-options settings-choices">
          <legend>配色</legend>
          <label className="radio-option appearance-option">
            <span className="swatch pine" aria-hidden="true" /><strong>松绿</strong>
            <input type="radio" name="accent" checked={preferences.accent === 'pine'} onChange={() => onChange({ accent: 'pine' })} />
          </label>
          <label className="radio-option appearance-option">
            <span className="swatch purple" aria-hidden="true" /><strong>亮紫</strong>
            <input type="radio" name="accent" checked={preferences.accent === 'purple'} onChange={() => onChange({ accent: 'purple' })} />
          </label>
        </fieldset>
        <div className="settings-fields">
          <label className="field">字体
            <select value={preferences.font} onChange={event => onChange({ font: event.target.value === 'serif' ? 'serif' : 'system' })}>
              <option value="system">系统字体</option><option value="serif">衬线字体</option>
            </select>
          </label>
          <label className="field">字号
            <select value={preferences.fontSize} onChange={event => onChange({ fontSize: event.target.value as Preferences['fontSize'] })}>
              <option value="small">小</option><option value="normal">标准</option><option value="large">大</option>
            </select>
          </label>
        </div>
        <p className="font-preview">题干和解析的字号预览</p>
      </section>
      <section className="panel settings-panel">
        <h2>答题</h2>
        <label className="settings-toggle">答对后自动跳题
          <input type="checkbox" role="switch" checked={preferences.autoNext} onChange={event => onChange({ autoNext: event.target.checked })} />
        </label>
        <label className="field">跳题延迟（毫秒）
          <input type="number" min={0} max={1000} step={1} inputMode="numeric" disabled={!preferences.autoNext}
            value={preferences.delayMs} onChange={event => onChange({ delayMs: Math.min(1000, Math.max(0, Math.round(Number(event.target.value)))) || 0 })} />
        </label>
        <p className="muted">可设为 0 到 1000 ms，0 ms 表示立即跳题。答错会停在本题。</p>
        <label className="settings-toggle">切题滑动动画
          <input type="checkbox" role="switch" checked={preferences.slideQuestions}
            onChange={event => onChange({ slideQuestions: event.target.checked })} />
        </label>
      </section>
      <section className="panel settings-panel">
        <h2>DeepSeek</h2>
        <label className="field">DeepSeek API Key
          <input type="password" autoComplete="off" autoCapitalize="none" spellCheck={false}
            value={preferences.apiKey} onChange={event => onChange({ apiKey: event.target.value })} />
        </label>
        <p className="muted">Key 保存在此设备。题目解析由你在答题页点选后请求，费用计入你的 DeepSeek 账号。</p>
      </section>
      <section className="panel settings-panel">
        <h2>关于</h2>
        <div className="about-brand">
          <img src={logoUrl} width={38} height={38} alt="" />
          <div><strong>题境</strong><span className="muted">v{version}</span></div>
        </div>
        <a className="settings-link" href={githubProfile} target="_blank" rel="noreferrer">
          <span>开发者 GitHub</span><strong>Jay1022zxy</strong><ArrowUpRight size={16} />
        </a>
        <div className="about-actions">
          <button className="button secondary" disabled={checking} onClick={() => void checkUpdates()}>{checking ? '正在检查…' : '检查更新'}</button>
          <a className="text-button" href={releases} target="_blank" rel="noreferrer">打开发布页<ChevronRight size={16} /></a>
        </div>
        {update && <p className="muted" role="status">{update}</p>}
        {usesAndroidTranslation && <details className="muted">
          <summary>翻译说明</summary>
          <p>题境包含由 Google 提供的机器翻译。Google 对译文不作明示或暗示的保证，包括准确性、可靠性、适销性、特定用途适用性和不侵权。</p>
        </details>}
      </section>
    </div>
  </>
}
