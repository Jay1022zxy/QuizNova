import { Capacitor, registerPlugin } from '@capacitor/core'
import { Share2, Upload } from 'lucide-react'
import { useState } from 'react'
import { selectStudyBanks, type Bank, type StudyData } from '../study/model'
import { serializeBackup, serializeBank } from '../study/bankFile'
import { Dialog } from './ui'

interface Payload { name: string; data: string }
const nativeFiles = registerPlugin<{
  save(payload: Payload): Promise<{ saved: boolean }>
  share(payload: Payload): Promise<{ completed?: boolean } | void>
}>('BankFiles')

export function BankExport({ bank, selected, study, onClose }: {
  bank?: Bank; selected?: ReadonlySet<string>; study: StudyData; onClose: () => void
}) {
  const [includeRecords, setIncludeRecords] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const platform = Capacitor.getPlatform()
  const android = platform === 'android'
  const ios = platform === 'ios'
  const suffix = includeRecords ? '-题境练习备份.json' : '-题境题库.json'
  const name = bank ? bank.name.replace(/[<>:"/\\|?*]/g, '_').slice(0, 58) + suffix
    : `题境-${selected ? '所选题库' : '全量备份'}-${new Date().toISOString().slice(0, 10)}.json`
  const title = bank ? '导出题库' : selected ? `导出 ${selected.size} 个题库` : '备份全部题库'
  const canShare = android || ios || Boolean(navigator.canShare?.({ files: [new File([], name, { type: 'application/json' })] }))

  async function exportFile(share: boolean) {
    setError('')
    setBusy(true)
    try {
      const data = bank ? serializeBank(bank, includeRecords ? study : undefined)
        : selected ? serializeBackup({ ...selectStudyBanks(study, selected), apiUsage: [] }, includeRecords) : serializeBackup(study)
      if (android) {
        if (share) await nativeFiles.share({ name, data })
        else if (!(await nativeFiles.save({ name, data })).saved) return
      } else if (ios) {
        const result = await nativeFiles.share({ name, data })
        if (!result?.completed) return
      } else {
        const file = new File([data], name, { type: 'application/json' })
        if (share) {
          await navigator.share({ files: [file], title: bank?.name ?? title })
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

  return <Dialog title={title} onClose={onClose}>
    {bank || selected ? <fieldset className="radio-options" aria-label="导出内容" disabled={busy}>
      <label className="radio-option">
        <input type="radio" name="export-content" checked={!includeRecords} onChange={() => setIncludeRecords(false)} />
        <span><strong>空白题库</strong><small>保留题目、答案和题库解析，导入后从头练习。</small></span>
      </label>
      <label className="radio-option">
        <input type="radio" name="export-content" checked={includeRecords} onChange={() => setIncludeRecords(true)} />
        <span><strong>题库与练习记录</strong><small>一并保存续做进度、作答记录、错题、收藏和笔记。</small></span>
      </label>
    </fieldset> : <p>将 {study.banks.length} 个题库及练习记录、收藏、待巩固题目和笔记保存到一个文件。可在「导入」中恢复。</p>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="actions">
      {!ios && <button className="button secondary" disabled={busy} onClick={() => void exportFile(false)}><Upload size={17} />保存文件</button>}
      {canShare && <button className="button primary" disabled={busy} onClick={() => void exportFile(true)}><Share2 size={17} />{ios ? '导出文件' : '发送文件'}</button>}
    </div>
  </Dialog>
}
