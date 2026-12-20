import { ArrowLeft, Check, ChevronDown, CloudUpload, FileText, LoaderCircle, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { readDocument } from '../import/document'
import { parseWithDeepSeek } from '../import/deepseek'
import { parseQuestions } from '../import/parse'
import { restoreBankRecords, type StudyRecords } from '../study/bankFile'
import { kinds, makeId, type Bank, type DraftQuestion } from '../study/model'
import { cleanQuestion, QuestionEditor, questionValid } from './QuestionEditor'

const initialLimit = 30
const formatExample = '1. 二输入与门何时输出 1？\nA. 两个输入都为 0\nB. 两个输入都为 1\n答案：B\n解析：两个输入均为 1 时，与门输出 1。'
const formatPrompt = '请按示例整理题库。每题单独编号，选项分行，答案和解析紧跟题目。保留原文，缺失的答案或解析留空。\n\n' + formatExample

export function ImportScreen({ onBack, onImport, apiKey, onKeyChange }: {
  onBack: () => void; onImport: (bank: Bank, records?: StudyRecords) => void; apiKey: string; onKeyChange: (value: string) => void
}) {
  const picker = useRef<HTMLInputElement>(null)
  const [document, setDocument] = useState<Awaited<ReturnType<typeof readDocument>>>()
  const [name, setName] = useState('')
  const [rows, setRows] = useState<{ id: string; question: DraftQuestion; originalId?: string }[]>([])
  const [openRow, setOpenRow] = useState('')
  const [limit, setLimit] = useState(initialLimit)
  const [raw, setRaw] = useState('')
  const [progress, setProgress] = useState('')
  const [problem, setProblem] = useState('')
  const [dragging, setDragging] = useState(false)
  const [method, setMethod] = useState<'local' | 'deepseek'>('local')

  function preview(questions: DraftQuestion[], originalIds?: string[]) {
    setRows(questions.map((question, index) => ({ id: makeId(), question, originalId: originalIds?.[index] })))
    setOpenRow('')
    setLimit(initialLimit)
  }

  async function parse(text: string) {
    if (!text.trim()) throw new Error('请输入需要识别的题库文字。')
    if (method === 'local') {
      preview(parseQuestions(text))
    } else {
      setProgress('DeepSeek 正在提取题目与解析…')
      preview(await parseWithDeepSeek(text, apiKey))
    }
  }

  async function reparse() {
    if (progress || (rows.length && !window.confirm('重新识别会用新结果替换当前预览。'))) return
    setProblem('')
    try { await parse(raw) }
    catch (error) { setProblem(error instanceof Error ? error.message : '识别失败，请重试。') }
    finally { setProgress('') }
  }

  async function load(file: File) {
    if (progress) return
    setProblem('')
    setProgress('正在读取题库…')
    try {
      const result = await readDocument(file, setProgress)
      setDocument(result)
      setName(result.name)
      if (result.type === 'tijing') {
        setMethod('local')
        setRaw('')
        preview(result.questions, result.records?.questionIds)
      } else {
        setRaw(result.text)
        preview([])
        await parse(result.text)
      }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : '文件读取失败。')
    } finally {
      setProgress('')
    }
  }

  const missing = rows.filter(({ question }) => !cleanQuestion(question).answer.length).length
  const invalid = rows.filter(({ question }) => !questionValid(question)).length
  const records = document?.type === 'tijing' ? document.records : undefined

  function saveBank() {
    if (!document) return
    const bank: Bank = {
      id: makeId(), name: name.trim(), source: document.type,
      questions: rows.map(({ id, question }) => ({ ...cleanQuestion(question), id })),
    }
    const ids = new Map(rows.flatMap(({ id, originalId }) => originalId === undefined ? [] : [[originalId, id] as const]))
    onImport(bank, records && restoreBankRecords(records, bank.id, ids, makeId))
  }

  return (
    <div className="narrow-page">
      <button className="text-button back-link" onClick={onBack}><ArrowLeft size={17} />返回题库</button>
      <div className="page-heading"><div><h1>导入题库</h1><p>选择 PDF、Word 或收到的题境题库。</p></div></div>
      <input ref={picker} hidden type="file" accept=".pdf,.docx,.json,application/json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        aria-label="选择题库文件" onChange={event => {
          const file = event.target.files?.[0]
          if (file) void load(file)
          event.target.value = ''
        }} />
      {problem && <p className="notice error" role="alert">{problem}</p>}
      {progress && <p className="notice" role="status"><LoaderCircle size={18} className="spinner" />{progress}</p>}

      {document?.type !== 'tijing' && <section className="panel import-method">
        <fieldset disabled={Boolean(progress)}>
          <legend>解析方式</legend>
          <div className="method-options">
            <label><input type="radio" name="import-method" checked={method === 'local'} onChange={() => setMethod('local')} />本地解析</label>
            <label><input type="radio" name="import-method" checked={method === 'deepseek'} onChange={() => setMethod('deepseek')} />DeepSeek API</label>
          </div>
          {method === 'deepseek' && <>
            <label className="field">DeepSeek API Key
              <input type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="输入你的 API Key"
                value={apiKey} onChange={event => onKeyChange(event.target.value)} />
            </label>
            <p className="muted">提取出的文字将发送到 DeepSeek，费用计入你的 DeepSeek 账号。</p>
          </>}
        </fieldset>
      </section>}

      {!document ? <>
        <section className={'drop-zone' + (dragging ? ' dragging' : '')}
          onDragOver={event => { event.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={event => {
            event.preventDefault()
            setDragging(false)
            const file = event.dataTransfer.files[0]
            if (file) void load(file)
          }}>
          <span className="icon-tile"><CloudUpload size={28} /></span>
          <h2>选择题库文件</h2>
          <p>PDF、Word（.docx）或题境题库（.json）</p>
          <button className="button primary" disabled={Boolean(progress)} onClick={() => picker.current?.click()}>选择文件</button>
        </section>
        <details className="panel import-format">
          <summary>查看推荐排版</summary>
          <p>每题用数字编号，选项用 A、B、C 等标记。答案和解析可以紧跟每题，也可以放在文末并注明题号。</p>
          <p>本地识别不准时，可以请 AI 按推荐格式整理，再保存在 Word 或 PDF 中导入。</p>
          <pre>{formatPrompt}</pre>
        </details>
      </> : <>
        <section className="panel import-details">
          <div className="panel-heading"><h2><FileText size={19} />导入预览</h2>
            <button className="text-button" disabled={Boolean(progress)} onClick={() => picker.current?.click()}>更换文件</button>
          </div>
          <label className="field">题库名称<input value={name} onChange={event => setName(event.target.value)} /></label>
          <p className="muted" role="status">识别到 {rows.length} 道题{missing ? ' · ' + missing + ' 道待补答案' : ''}{invalid ? ' · ' + invalid + ' 道题干或选项待补全' : ''}</p>
          {records && <p className="muted">保存时会新建题库，并恢复文件中的练习记录和笔记。</p>}
          {document.type !== 'tijing' && method === 'local' && <details className="format-help">
            <summary>识别不准？查看推荐格式</summary>
            <p className="muted">可以请 AI 按下面的格式整理，再把结果粘贴到「调整提取文字」中重新识别。</p>
            <pre className="format-prompt">{formatPrompt}</pre>
          </details>}
          {document.type !== 'tijing' && <details className="raw-editor" open={!rows.length || undefined}>
            <summary>调整提取文字</summary>
            {!rows.length && <p>给每道题加上编号，再识别一次。</p>}
            <label className="field">题库文字<textarea rows={8} value={raw} onChange={event => setRaw(event.target.value)} /></label>
            <button className="button secondary" disabled={Boolean(progress)} onClick={() => void reparse()}>重新识别</button>
          </details>}
        </section>
        <section className="preview-list" aria-label="待导入题目">
          {rows.slice(0, limit).map(({ id, question }, index) =>
            <article className="panel preview-item" key={id}>
              <button className="preview-toggle" aria-expanded={openRow === id} onClick={() => setOpenRow(openRow === id ? '' : id)}>
                <span className="number-tile">{index + 1}</span>
                <span className="row-copy"><strong>{question.prompt || '新题目'}</strong>
                  <small>{kinds[question.kind]} · {cleanQuestion(question).answer.length ? '已识别答案' : '待补答案'}{question.explanation.trim() ? ' · 有解析' : ''}</small>
                </span>
                <ChevronDown size={18} className={openRow === id ? 'rotated' : ''} />
              </button>
              {openRow === id && <div className="preview-edit">
                <QuestionEditor question={question} onChange={next => setRows(items => items.map(item => item.id === id ? { ...item, question: next } : item))} />
                <button className="text-button danger" onClick={() => setRows(items => items.filter(item => item.id !== id))}><Trash2 size={16} />从预览移除</button>
              </div>}
            </article>
          )}
          {rows.length > limit && <button className="button secondary" onClick={() => setLimit(limit + initialLimit)}>显示更多题目</button>}
        </section>
        <div className="import-actions">
          <button className="button secondary" onClick={() => {
            const id = makeId()
            setRows([{ id, question: { kind: 'text', prompt: '', choices: [], answer: [], explanation: '' } }, ...rows])
            setOpenRow(id)
          }}><Plus size={18} />补录题目</button>
          <button className="button primary" disabled={!rows.length || !name.trim() || Boolean(invalid) || Boolean(progress)} onClick={saveBank}><Check size={18} />保存题库</button>
        </div>
      </>}
    </div>
  )
}
