import { Capacitor, registerPlugin } from '@capacitor/core'
import { Download, Share2 } from 'lucide-react'
import { useState } from 'react'
import type { Bank } from '../study/model'
import { serializeBank, type StudyRecords } from '../study/bankFile'
import { Dialog } from './ui'

interface Payload { name: string; data: string }
const nativeFiles = registerPlugin<{
  save(payload: Payload): Promise<{ saved: boolean }>
  share(payload: Payload): Promise<void>
}>('BankFiles')

export function BankExport({ bank, study, onClose }: { bank: Bank; study: StudyRecords; onClose: () => void }) {
  const [includeRecords, setIncludeRecords] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const android = Capacitor.getPlatform() === 'android'
  const suffix = includeRecords ? '-题境练习备份.json' : '-题境题库.json'
  const name = bank.name.replace(/[<>:"/\\|?*]/g, '_').slice(0, 58) + suffix
  const canShare = android || Boolean(navigator.canShare?.({ files: [new File([], name, { type: 'application/json' })] }))

  async function exportFile(share: boolean) {
    setError('')
    setBusy(true)
    try {
      const data = serializeBank(bank, includeRecords ? study : undefined)
      if (android) {
        if (share) await nativeFiles.share({ name, data })
        else if (!(await nativeFiles.save({ name, data })).saved) return
      } else {
        const file = new File([data], name, { type: 'application/json' })
        if (share) {
          await navigator.share({ files: [file], title: bank.name })
        } else {
          const url = URL.createObjectURL(file)
          const link = document.createElement('a')
          link.href = url
          link.download = file.name
          link.click()
          setTimeout(() => URL.revokeObjectURL(url), 1000)
        }
      }
      onClose()
    } catch (problem) {
      if (!(problem instanceof DOMException && problem.name === 'AbortError')) setError('文件导出失败，请重试或选择其他保存位置。')
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title="导出题库" onClose={onClose}>
    <fieldset className="export-options" aria-label="导出内容" disabled={busy}>
      <label className="export-option">
        <input type="radio" name="export-content" checked={!includeRecords} onChange={() => setIncludeRecords(false)} />
        <span><strong>空白题库</strong><small>保留题目、答案和题库解析，导入后从头练习。</small></span>
      </label>
      <label className="export-option">
        <input type="radio" name="export-content" checked={includeRecords} onChange={() => setIncludeRecords(true)} />
        <span><strong>题库与练习记录</strong><small>一并保存续做进度、作答记录、错题、收藏和笔记。</small></span>
      </label>
    </fieldset>
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="actions">
      <button className="button secondary" disabled={busy} onClick={() => void exportFile(false)}><Download size={17} />保存文件</button>
      {canShare && <button className="button primary" disabled={busy} onClick={() => void exportFile(true)}><Share2 size={17} />发送文件</button>}
    </div>
  </Dialog>
}
