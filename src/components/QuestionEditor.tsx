import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { booleanChoices, kinds, type DraftQuestion, type Question, type QuestionKind } from '../study/model'
import { Dialog } from './ui'

const optionKeys = 'ABCDEFGH'

export function cleanQuestion(question: DraftQuestion): DraftQuestion {
  const choices = question.kind === 'boolean' ? booleanChoices
    : question.kind === 'text' ? []
    : question.choices.map(option => ({ ...option, text: option.text.trim() }))
  const answer = question.kind === 'text'
    ? question.answer.map(value => value.trim()).filter(Boolean)
    : question.answer.filter(key => choices.some(option => option.key === key))
  return { ...question, choices, answer, prompt: question.prompt.trim(), explanation: question.explanation.trim(),
    chapter: question.chapter?.trim() || undefined }
}

export function questionValid(question: DraftQuestion) {
  return Boolean(question.prompt.trim()) && (
    question.kind === 'text' || question.kind === 'boolean' ||
    (question.choices.length >= 2 && question.choices.every(option => option.text.trim()))
  )
}

export function QuestionEditDialog({ question, onSave, onClose }: {
  question: Question; onSave: (updated: Question) => void; onClose: () => void
}) {
  const [draft, setDraft] = useState<DraftQuestion>(question)
  const [originalExplanation] = useState(question.explanation)
  return <Dialog title="编辑题目" onClose={onClose}>
    <QuestionEditor question={draft} onChange={setDraft} />
    <div className="actions">
      <button className="button secondary" onClick={onClose}>取消</button>
      <button className="button primary" disabled={!questionValid(draft)} onClick={() => {
        const explanation = draft.explanation === originalExplanation ? question.explanation : draft.explanation
        onSave({ ...cleanQuestion({ ...draft, explanation }), id: question.id })
        onClose()
      }}>保存题目</button>
    </div>
  </Dialog>
}

export function QuestionEditor({ question, onChange }: { question: DraftQuestion; onChange: (next: DraftQuestion) => void }) {
  function changeKind(kind: QuestionKind) {
    if (kind === question.kind) return
    const fromChoice = question.kind === 'single' || question.kind === 'multiple'
    const toChoice = kind === 'single' || kind === 'multiple'
    if (fromChoice && toChoice) {
      onChange({ ...question, kind, answer: kind === 'single' ? question.answer.slice(0, 1) : question.answer })
      return
    }
    const choices = kind === 'boolean' ? booleanChoices
      : toChoice ? ['A', 'B'].map(key => ({ key, text: '' })) : []
    onChange({ ...question, kind, choices, answer: [] })
  }

  function toggleAnswer(key: string) {
    const selected = question.answer.includes(key)
    const answer = selected ? question.answer.filter(item => item !== key)
      : question.kind === 'multiple' ? [...question.answer, key] : [key]
    onChange({ ...question, answer })
  }

  return (
    <div className="question-editor">
      <label className="field">题型
        <select value={question.kind} onChange={event => changeKind(event.target.value as QuestionKind)}>
          {Object.entries(kinds).map(([kind, title]) => <option key={kind} value={kind}>{title}</option>)}
        </select>
      </label>
      <label className="field">章节
        <input value={question.chapter ?? ''} placeholder="可选，例如 Unit 2"
          onChange={event => onChange({ ...question, chapter: event.target.value })} />
      </label>
      <label className="field">题干<textarea rows={3} value={question.prompt} onChange={event => onChange({ ...question, prompt: event.target.value })} /></label>
      {question.kind === 'text'
        ? <label className="field">参考答案<textarea rows={2} value={question.answer[0] ?? ''} onChange={event => onChange({ ...question, answer: [event.target.value] })} /></label>
        : <fieldset className="edit-choices">
          <legend>选项与答案</legend>
          <p>点选字母设置正确答案，可留空。</p>
          {question.choices.map((option, index) => (
            <div className="edit-choice" key={option.key}>
              <button type="button" className={'answer-key' + (question.answer.includes(option.key) ? ' checked' : '')}
                aria-label={'将 ' + option.key + ' 设为正确答案'} aria-pressed={question.answer.includes(option.key)}
                onClick={() => toggleAnswer(option.key)}>{question.kind === 'boolean' ? option.text : option.key}</button>
              {question.kind !== 'boolean' && <>
                <input aria-label={'选项 ' + option.key} value={option.text}
                  onChange={event => onChange({ ...question, choices: question.choices.map((item, i) => i === index ? { ...item, text: event.target.value } : item) })} />
                <button type="button" className="icon-button" aria-label={'移除选项 ' + option.key} disabled={question.choices.length <= 2}
                  onClick={() => onChange({ ...question, choices: question.choices.filter(item => item.key !== option.key), answer: question.answer.filter(key => key !== option.key) })}><Trash2 size={16} /></button>
              </>}
            </div>
          ))}
          {question.kind !== 'boolean' && question.choices.length < optionKeys.length &&
            <button type="button" className="text-button" onClick={() => {
              const key = [...optionKeys].find(letter => !question.choices.some(option => option.key === letter))
              if (key) onChange({ ...question, choices: [...question.choices, { key, text: '' }] })
            }}><Plus size={16} />添加选项</button>}
        </fieldset>}
      <label className="field">解析<textarea rows={3} value={question.explanation} placeholder="可选，提交答案后显示"
        onChange={event => onChange({ ...question, explanation: event.target.value })} /></label>
    </div>
  )
}
