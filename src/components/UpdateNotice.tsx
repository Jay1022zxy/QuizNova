import { ArrowUpRight, ChartColumn, CircleArrowUp, History, Lightbulb, Megaphone, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Release } from '../releases'

const updates = [
  { icon: ChartColumn, title: '学习统计按题库查看', text: '在「学习统计」和「答题记录」右上角可切换全部题库或单个题库，查看对应的正确率、趋势和作答明细。' },
  { icon: History, title: '历史记录与作答明细', text: '可按所有、周、月、年查看。所有记录中的连续空月会合并显示。点日期或月份筛选明细，展开可查看自己的答案和当前参考答案。' },
  { icon: Lightbulb, title: 'AI 解析参考题库答案', text: 'DeepSeek 会收到题干、选项和题库参考答案。提示词要求以题库答案为准，无参考答案时由 DeepSeek 自行作答。' },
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
