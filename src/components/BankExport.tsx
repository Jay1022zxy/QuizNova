import { Capacitor, registerPlugin } from '@capacitor/core'
import { Download, Share2 } from 'lucide-react'
import { useState } from 'react'
import type { Bank } from '../study/model'
import { serializeBank } from '../study/bankFile'
import { Dialog } from './ui'

interface Payload { name: string; data: string }
const nativeFiles = registerPlugin<{
  save(payload: Payload): Promise<{ saved: boolean }>
  share(payload: Payload): Promise<void>
}>('BankFiles')

export function BankExport({ bank, notes, onClose }: { bank: Bank; notes: Record<string, string>; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const android = Capacitor.getPlatform() === 'android'
  const name = bank.name.replace(/[<>:"/\\|?*]/g, '_').slice(0, 58) + '-题境题库.json'
  const data = serializeBank(bank, notes)
  const file = new File([data], name, { type: 'application/json' })
  const canShare = android || Boolean(navigator.canShare?.({ files: [file] }))

  async function exportFile(share: boolean) {
    setError('')
    setBusy(true)
    try {
      if (android) {
        if (share) await nativeFiles.share({ name, data })
        else if (!(await nativeFiles.save({ name, data })).saved) return
      } else if (share) {
        await navigator.share({ files: [file], title: bank.name })
      } else {
        const url = URL.createObjectURL(file)
        const link = document.createElement('a')
        link.href = url
        link.download = file.name
        link.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
      onClose()
    } catch (problem) {
      if (!(problem instanceof DOMException && problem.name === 'AbortError')) setError('文件导出失败，请重试或选择其他保存位置。')
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title="导出题库" onClose={onClose}>
    <p className="muted">文件包含题目、答案和解析。收到的人可以在题境中选择它导入。</p>
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="actions">
      <button className="button secondary" disabled={busy} onClick={() => void exportFile(false)}><Download size={17} />保存文件</button>
      {canShare && <button className="button primary" disabled={busy} onClick={() => void exportFile(true)}><Share2 size={17} />发送文件</button>}
    </div>
  </Dialog>
}
