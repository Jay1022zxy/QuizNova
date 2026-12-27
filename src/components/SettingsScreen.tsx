import {
  ArrowLeft, ArrowUpRight, Check, ChevronRight, CircleArrowUp, Info, KeyRound, ListChecks,
  Megaphone, MessageSquareText, Monitor, Moon, Palette, Sun,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { accents, type Preferences } from '../preferences'
import { defaultExplanationPrompt } from '../import/deepseek'
import { version } from '../../package.json'
import { logoUrl } from './ui'
import { UpdateNotice } from './UpdateNotice'
import { latestReleaseUrl, ReleaseRateLimit, type Release } from '../releases'
import { usesAndroidTranslation } from '../study/translation'

const githubProfile = 'https://github.com/Jay1022zxy'
const themes = [
  { value: 'system', label: '跟随系统', icon: Monitor },
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
] as const
const fonts = { system: '系统字体', serif: '衬线字体' }
const sizes = { small: '小', normal: '标准', large: '大' }
const groups = [
  { title: '学习偏好', items: [
    { id: 'appearance', title: '外观', icon: Palette },
    { id: 'practice', title: '答题', icon: ListChecks },
  ] },
  { title: 'DeepSeek', items: [
    { id: 'key', title: 'API Key', icon: KeyRound },
    { id: 'prompt', title: 'AI 解析提示词', icon: MessageSquareText },
  ] },
  { title: '应用', items: [
    { id: 'about', title: '关于题境', icon: Info },
  ] },
] as const
const sections = groups.flatMap(group => [...group.items])

export function SettingsScreen({ section, preferences, onChange, onBack, onCheck, onCloseRelease }: {
  section?: string; onBack: () => void
  onCheck: () => Promise<Release | null>; onCloseRelease: (version: string, ignore: boolean) => void
  preferences: Preferences; onChange: (changes: Partial<Preferences>) => void
}) {
  const [checking, setChecking] = useState(false)
  const [notice, setNotice] = useState<'current' | Release | null>(null)
  const openedFromMenu = useRef(false)
  const [update, setUpdate] = useState('')
  const activePrompt = preferences.explanationPrompt || defaultExplanationPrompt
  const [draft, setDraft] = useState(activePrompt)
  const changed = draft !== activePrompt

  function savePrompt(text: string) {
    setDraft(text)
    onChange({ explanationPrompt: text === defaultExplanationPrompt ? '' : text })
  }

  async function checkUpdates() {
    setChecking(true)
    setUpdate('')
    try {
      const release = await onCheck()
      if (release) setNotice(release)
      else setUpdate('当前已是最新版本。')
    } catch (error) {
      setUpdate(error instanceof ReleaseRateLimit ? error.message : '暂时无法检查更新，请稍后重试或打开发布页。')
    } finally {
      setChecking(false)
    }
  }

  const current = sections.find(item => item.id === section)
  if (!current) {
    const summaries = {
      appearance: [themes.find(t => t.value === preferences.theme)?.label, accents.find(a => a.value === preferences.accent)?.label,
        fonts[preferences.font], sizes[preferences.fontSize] + '字号'].join(' · '),
      practice: [preferences.autoNext ? '答对后自动跳题' : '手动跳题', preferences.slideQuestions ? '滑动动画已开启' : '滑动动画已关闭'].join(' · '),
      key: preferences.apiKey.trim() ? '已填写' : '未填写',
      prompt: preferences.explanationPrompt ? '自定义提示词' : '默认提示词',
      about: 'v' + version + ' · 更新公告 · 检查更新',
    }
    return <div className="narrow-page settings-page">
      <div className="page-heading"><h1>设置</h1></div>
      {groups.map(group => <section className="settings-group" key={group.title}>
        <h2>{group.title}</h2>
        <div className="panel">
          {group.items.map(({ id, title, icon: Icon }) =>
            <a key={id} className="settings-row" href={'#settings/' + id} onClick={() => { openedFromMenu.current = true }}>
              <span className="icon-tile"><Icon size={21} /></span>
              <span><strong>{title}</strong><small>{summaries[id]}</small></span>
              <ChevronRight size={18} />
            </a>)}
        </div>
      </section>)}
    </div>
  }

  return <div className="narrow-page settings-page">
    <div className="page-heading settings-heading">
      <button className="icon-button" aria-label="返回设置" onClick={() => openedFromMenu.current ? window.history.back() : onBack()}>
        <ArrowLeft size={22} />
      </button>
      <h1>{current.title}</h1>
    </div>
    {current.id === 'appearance' && <>
      <section className="panel settings-panel">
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
          <legend>主题配色</legend>
          {accents.map(({ value, label }) =>
            <label className="radio-option appearance-option" key={value}>
              <span className={'swatch ' + value} aria-hidden="true">
                {preferences.accent === value && <Check size={16} strokeWidth={3} />}
              </span>
              <strong>{label}</strong>
              <input type="radio" name="accent" value={value} checked={preferences.accent === value} onChange={() => onChange({ accent: value })} />
            </label>
          )}
        </fieldset>
      </section>
      <section className="panel settings-panel reading-settings">
        <fieldset className="radio-options settings-choices">
          <legend>字体</legend>
          {(['system', 'serif'] as const).map(font => <label className="radio-option appearance-option" key={font}>
            <strong>{fonts[font]}</strong>
            <input type="radio" name="font" checked={preferences.font === font} onChange={() => onChange({ font })} />
          </label>)}
        </fieldset>
        <fieldset className="radio-options settings-choices">
          <legend>字号</legend>
          {(['small', 'normal', 'large'] as const).map(fontSize => <label className="radio-option appearance-option" key={fontSize}>
            <strong>{sizes[fontSize]}</strong>
            <input type="radio" name="fontSize" checked={preferences.fontSize === fontSize} onChange={() => onChange({ fontSize })} />
          </label>)}
        </fieldset>
        <p className="font-preview">题干和解析的字号预览</p>
      </section>
    </>}
    {current.id === 'practice' && <section className="panel settings-panel">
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
    </section>}
    {current.id === 'key' && <section className="panel settings-panel">
      <label className="field">DeepSeek API Key
        <input type="password" autoComplete="off" autoCapitalize="none" spellCheck={false}
          value={preferences.apiKey} onChange={event => onChange({ apiKey: event.target.value })} />
      </label>
      <p className="muted">Key 保存在此设备。题目解析由你在答题页点选后请求，费用计入你的 DeepSeek 账号。</p>
    </section>}
    {current.id === 'prompt' && <section className="panel settings-panel">
      <label className="field">当前提示词
        <textarea rows={11} value={draft} onChange={event => setDraft(event.target.value)}
          aria-describedby="prompt-hint" />
      </label>
      <p className="muted" id="prompt-hint">建议保留默认提示词。修改可能影响解析质量和费用，仅对新生成的解析生效。</p>
      <details className="format-help">
        <summary>查看默认提示词</summary>
        <p className="question-text">{defaultExplanationPrompt}</p>
      </details>
      <div className="actions">
        <button className="button secondary" disabled={!changed && !preferences.explanationPrompt}
          onClick={() => savePrompt(defaultExplanationPrompt)}>恢复默认</button>
        <button className="button primary" disabled={!changed || !draft.trim()}
          onClick={() => savePrompt(draft.trim())}>保存提示词</button>
      </div>
      <p className="muted" role="status">{!draft.trim() ? '提示词不能为空。' : changed ? '修改尚未保存。'
        : preferences.explanationPrompt ? '已使用自定义提示词。' : '正在使用默认提示词。'}</p>
    </section>}
    {current.id === 'about' && <section className="panel settings-panel">
      <div className="about-brand">
        <img src={logoUrl} width={38} height={38} alt="" />
        <div><strong>题境</strong><span className="muted">v{version}</span></div>
      </div>
      <button className="about-notice" aria-haspopup="dialog" disabled={checking} onClick={() => setNotice('current')}>
        <Megaphone size={19} />当前版本更新公告<ChevronRight size={17} />
      </button>
      {notice && <UpdateNotice version={version} release={notice === 'current' ? undefined : notice} onClose={ignore => {
        if (notice !== 'current') onCloseRelease(notice.version, ignore)
        setNotice(null)
      }} />}
      <a className="settings-link" href={githubProfile} target="_blank" rel="noreferrer">
        <span>开发者 GitHub</span><strong>Jay1022zxy</strong><ArrowUpRight size={16} />
      </a>
      <div className="about-actions">
        <button className="button secondary" disabled={checking} onClick={() => void checkUpdates()}><CircleArrowUp size={17} />{checking ? '正在检查…' : '检查更新'}</button>
        <a className="text-button" href={latestReleaseUrl} target="_blank" rel="noreferrer">打开发布页<ChevronRight size={16} /></a>
      </div>
      {update && <p className="muted" role="status">{update}</p>}
      {usesAndroidTranslation && <details className="muted">
        <summary>翻译说明</summary>
        <p>题境包含由 Google 提供的机器翻译。Google 对译文不作明示或暗示的保证，包括准确性、可靠性、适销性、特定用途适用性和不侵权。</p>
      </details>}
    </section>}
  </div>
}
