import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deserializeBank, serializeBank } from '../src/study/bankFile.ts'
import type { Bank } from '../src/study/model'

test('题库导出和导入保留答案与解析，并包含用户补写的题解', () => {
  const original: Bank = {
    id: 'original', name: '练习题库', source: 'pdf',
    questions: [
      { id: 'q1', kind: 'text', prompt: '什么是与门？', choices: [], answer: ['逻辑乘'], explanation: '已有解析' },
      { id: 'q2', kind: 'text', prompt: '什么是或门？', choices: [], answer: ['逻辑加'], explanation: '' },
    ],
  }
  const file = serializeBank(original, { q1: '个人笔记', q2: '补写解析' })
  assert.doesNotMatch(file, /q1|q2|个人笔记/)
  const restored = deserializeBank(file)
  assert.equal(restored.name, original.name)
  assert.deepEqual(restored.questions.map(question => question.answer[0]), ['逻辑乘', '逻辑加'])
  assert.deepEqual(restored.questions.map(question => question.explanation), ['已有解析', '补写解析'])
  assert.throws(() => deserializeBank('{"name":"其他 JSON"}'), /请选择题境/)
})
