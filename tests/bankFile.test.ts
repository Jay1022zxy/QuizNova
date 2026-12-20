import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deserializeBank, restoreBankRecords, serializeBank, type StudyRecords } from '../src/study/bankFile.ts'
import { moveSession, sessionResults } from '../src/study/model.ts'
import type { Bank } from '../src/study/model'

const bank: Bank = {
  id: 'original', name: '练习题库', source: 'pdf',
  questions: [
    { id: 'q1', kind: 'text', prompt: '什么是与门？', choices: [], answer: ['逻辑乘'], explanation: '已有解析' },
    { id: 'q2', kind: 'text', prompt: '什么是或门？', choices: [], answer: ['逻辑加'], explanation: '' },
    { id: 'q3', kind: 'text', prompt: '什么是非门？', choices: [], answer: ['逻辑取反'], explanation: '' },
  ],
}

const study: StudyRecords = {
  sessions: [
    { id: 'round', bankId: bank.id, mode: 'shuffle', order: ['q2', 'q1', 'q3'], position: 1, draft: ['草稿'], finished: false, updatedAt: 100 },
    { id: 'others', bankId: 'another-bank', mode: 'ordered', order: ['other'], position: 0, draft: [], finished: false, updatedAt: 100 },
  ],
  attempts: [
    { sessionId: 'review', bankId: bank.id, questionId: 'q3', response: ['回答'], outcome: 'wrong', at: 70 },
    { sessionId: 'round', bankId: bank.id, questionId: 'q2', response: ['逻辑加'], outcome: 'correct', at: 85 },
    { sessionId: 'others', bankId: 'another-bank', questionId: 'other', response: ['其他回答'], outcome: 'correct', at: 100 },
  ],
  favorites: ['q2', 'other'],
  notes: { q1: '个人笔记', q2: '补写解析', other: '其他题库的笔记' },
}

test('空白题库保留题库原有答案和解析，不携带记录', () => {
  const file = serializeBank(bank)
  assert.equal(JSON.parse(file).version, 1)
  assert.doesNotMatch(file, /records|q1|个人笔记|补写解析/)
  const imported = deserializeBank(file)
  assert.equal(imported.name, bank.name)
  assert.deepEqual(imported.questions.map(question => [question.answer[0], question.explanation]), [
    ['逻辑乘', '已有解析'], ['逻辑加', ''], ['逻辑取反', ''],
  ])
  assert.equal(imported.records, undefined)
  assert.throws(() => deserializeBank('{"name":"其他 JSON"}'), /请选择题境/)
})

test('带记录的题库恢复到同一题，保留草稿、历史结果、笔记和收藏', () => {
  const file = serializeBank(bank, study)
  assert.equal(JSON.parse(file).version, 2)
  assert.doesNotMatch(file, /another-bank|其他回答|其他题库的笔记/)
  const backup = deserializeBank(file)
  assert.ok(backup.records)
  const ids = new Map([['q1', 'new1'], ['q2', 'new2'], ['q3', 'new3']])
  let number = 0
  const restored = restoreBankRecords(backup.records, 'copy', ids, () => 'session-' + (++number))
  assert.deepEqual(restored.sessions, [{
    id: 'session-1', bankId: 'copy', mode: 'shuffle', order: ['new2', 'new1', 'new3'],
    position: 1, draft: ['草稿'], finished: false, updatedAt: 100,
  }])
  assert.deepEqual(restored.attempts.map(({ questionId, sessionId, outcome, at }) => [questionId, sessionId, outcome, at]), [
    ['new3', 'session-2', 'wrong', 70], ['new2', 'session-1', 'correct', 85],
  ])
  assert.deepEqual(restored.favorites, ['new2'])
  assert.deepEqual(restored.notes, { new1: '个人笔记', new2: '补写解析' })
})

test('从导入预览移除当前题时，续做跳到下一道保留的题并清除旧草稿', () => {
  const backup = deserializeBank(serializeBank(bank, study))
  assert.ok(backup.records)
  const ids = new Map([['q2', 'new2'], ['q3', 'new3']])
  const restored = restoreBankRecords(backup.records, 'copy', ids, () => 'copy-round')
  assert.deepEqual(restored.sessions[0].order, ['new2', 'new3'])
  assert.equal(restored.sessions[0].position, 1)
  assert.deepEqual(restored.sessions[0].draft, [])
  assert.deepEqual(restored.notes, { new2: '补写解析' })
})

test('带记录的题库可续做进行中的重做', () => {
  const restarting = { ...study.sessions[0], position: 0, retrying: true, draft: [] }
  const backup = deserializeBank(serializeBank(bank, { ...study, sessions: [restarting] }))
  assert.ok(backup.records)
  const restored = restoreBankRecords(backup.records, 'copy', new Map([['q2', 'new2']]), () => 'copy-round')
  assert.equal(restored.sessions[0].retrying, true)
  assert.equal(restored.attempts[0].outcome, 'correct')
})

test('从总览跳走时保存各题草稿和重做状态，导出后可恢复', () => {
  const first = { ...study.sessions[0], mode: 'wrong' as const, kind: 'text' as const, position: 0, retrying: true, draft: ['第二题重做草稿'] }
  const moved = moveSession(first, 1)
  assert.deepEqual(sessionResults(moved, study.attempts), [])
  const backup = deserializeBank(serializeBank(bank, { ...study, sessions: [moved] }))
  assert.ok(backup.records)
  const restored = restoreBankRecords(backup.records, 'copy', new Map([['q1', 'new1'], ['q2', 'new2'], ['q3', 'new3']]), () => 'copy-round')
  const returned = moveSession(restored.sessions[0], 0)
  assert.equal(returned.mode, 'wrong')
  assert.equal(returned.kind, 'text')
  assert.equal(returned.retrying, true)
  assert.deepEqual(returned.draft, ['第二题重做草稿'])
})

test('旧版空白题库仍可导入，损坏的练习记录不会串到其他题', () => {
  const legacy = {
    format: 'tijing-bank', version: 1, name: '旧题库',
    questions: [{ kind: 'text', prompt: '题目', choices: [], answer: [], explanation: '原解析' }],
  }
  assert.equal(deserializeBank(JSON.stringify(legacy)).questions[0].explanation, '原解析')
  const invalid = { ...legacy, version: 2, records: { questionIds: ['q1'], attempts: [], sessions: [], favorites: ['other'], notes: {} } }
  assert.throws(() => deserializeBank(JSON.stringify(invalid)), /练习记录格式不正确/)
})
