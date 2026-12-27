import { ArrowUpRight, CircleArrowUp, Lightbulb, Megaphone, Pin, Shuffle, Sparkles, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Release } from '../releases'

const updates = [
  { icon: Pin, title: '常用题库置顶', text: '首页最多展示 3 个题库。在「我的题库」点图钉即可置顶，其余位置按最近作答时间补齐。' },
  { icon: Shuffle, title: '练习进度与选项顺序', text: '题库详情新增进度条。随机练习和抽题练习可直接点选「不打乱」或「打乱」。' },
  { icon: Lightbulb, title: 'AI 解析逐项讲解', text: '生成解析时只发送题干和选项。答题后可编辑解析，也可在「设置」中自定义提示词。' },
  { icon: Sparkles, title: '六种主题配色', text: '「设置」按功能分组。进入「外观」试试海蓝、珊瑚、琥珀和玫瑰，深浅模式都能用。' },
  { icon: CircleArrowUp, title: '新版本提醒', text: '启动时自动检查更新，从后台返回不重复检查。「不再提醒」仅忽略该版本。可在「关于题境」查看公告或手动检查。' },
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
