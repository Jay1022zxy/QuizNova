import { ArrowUpRight, CircleArrowUp, Dumbbell, History, SlidersHorizontal, Megaphone, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Release } from '../releases'

const updates = [
  { icon: Dumbbell, title: '薄弱题练习', text: '在题库中按每道题的历史正确率选题。默认练习正确率不超过 80% 的题，未做过的题不参与筛选。' },
  { icon: SlidersHorizontal, title: '八档正确率可选', text: '20% 至 95% 各档包含恰好达到所选正确率的题。选 100% 可练习所有曾经答错过的题。' },
  { icon: History, title: '分档续练', text: '可按章节和题型缩小范围。每个档位单独保存进度，选回原来的范围和档位即可继续。' },
]

function ReleaseNotes({ notes }: { notes: string }) {
  if (!notes) return <p>此版本未附更新说明，可前往 GitHub 发布页查看。</p>
  const lines = notes.split(/\r?\n|\\r\\n|\\n/)
  return lines.map((line, index) => {
    const text = line.trim().replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1')
    if (!text) return null
    if (/^#{1,6}\s/.test(text)) return <h3 key={index}>{text.replace(/^#+\s+/, '')}</h3>
    if (/^[-*+]\s/.test(text)) return <p className="release-item" key={index}>{text.slice(2)}</p>
    return <p key={index}>{text}</p>
  })
}

export function UpdateNotice({ version, release, onClose }: {
  version: string; release?: Release; onClose: (ignore: boolean) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return <dialog className="dialog update-notice" ref={ref} aria-labelledby="update-title" onCancel={() => onClose(false)}>
    <header>
      {release ? <>
        <div><span>当前版本 v{version}</span><h2 id="update-title">发现新版本 v{release.version}</h2></div>
        <button className="icon-button" aria-label="关闭" onClick={() => onClose(false)}><X size={21} /></button>
      </> : <>
        <div><span>题境 · v{version}</span><h2 id="update-title">更新公告</h2></div>
        <Megaphone size={52} strokeWidth={1.6} aria-hidden="true" />
      </>}
    </header>
    {release ? <div className="update-list release-notes">
      <h3><CircleArrowUp size={19} />更新内容</h3>
      <ReleaseNotes notes={release.notes} />
    </div> : <div className="update-list">
      {updates.map(({ icon: Icon, title, text }) => <section key={title}>
        <span className="icon-tile"><Icon size={19} /></span>
        <div><h3>{title}</h3><p>{text}</p></div>
      </section>)}
    </div>}
    <footer>{release ? <>
      <button className="button secondary" onClick={() => onClose(true)}>不再提醒</button>
      <a className="button primary" href={release.url} target="_blank" rel="noreferrer" onClick={() => onClose(false)}>
        前往下载<ArrowUpRight size={17} />
      </a>
    </> : <button className="button primary" onClick={() => onClose(false)}>我知道了</button>}</footer>
  </dialog>
}
