import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseQuestions } from '../src/import/parse.ts'

test('行内答案、同一行的选项与文末解析可同时使用', () => {
  const [first, second] = parseQuestions([
    '一、单选题',
    '1. （B）哪个电路有记忆？',
    'Ａ．组合电路 B. 时序电路',
    '2. 一个字节有多少位？ a. 8 b. 16 【答案】A',
    '参考答案与解析',
    '1. B 解析：触发器可以保存状态。',
    '2. A 解析：一个字节是 8 位。',
  ].join('\n'))
  assert.equal(first.prompt, '哪个电路有记忆？')
  assert.deepEqual(first.answer, ['B'])
  assert.equal(first.choices.length, 2)
  assert.equal(first.explanation, '触发器可以保存状态。')
  assert.deepEqual(second.answer, ['A'])
  assert.equal(second.explanation, '一个字节是 8 位。')
})

test('分题型重新编号时，答案与同一题型配对', () => {
  const [choice, judgment] = parseQuestions([
    '一、单选题',
    '1. 问题一',
    'A. 第一个选项 B. 第二个选项',
    '二、判断题',
    '1. 判断题干。',
    'A. 错误 B. 正确',
    '答案',
    '单选题',
    '1. B',
    '判断题',
    '1. A',
  ].join('\n'))
  assert.deepEqual(choice.answer, ['B'])
  assert.equal(judgment.kind, 'boolean')
  assert.deepEqual(judgment.answer, ['F'])
})

test('只有答案能唯一匹配时才使用文末答案', () => {
  const [first, second, multiple] = parseQuestions([
    '一、单选题',
    '1. 第一个题干',
    'A. 第一个选项 B. 第二个选项',
    '二、判断题',
    '1. 同题号的判断题',
    '三、多选题',
    '9. 选择所有正确选项',
    'A. 第一项 B. 第二项 C. 第三项',
    '答案：1.B 9.AC',
  ].join('\n'))
  assert.deepEqual(first.answer, [])
  assert.deepEqual(second.answer, [])
  assert.equal(multiple.kind, 'multiple')
  assert.deepEqual(multiple.answer, ['A', 'C'])
})

test('题型没有答案时仍保留题目，数字格式保持原样', () => {
  const [question] = parseQuestions('1. x² 的导函数是什么？\nA. 2x B. x')
  assert.equal(question.prompt, 'x² 的导函数是什么？')
  assert.deepEqual(question.answer, [])
})

test('缺失选项的有类型题目留给导入预览补全', () => {
  const [question] = parseQuestions('一、单选题\n1. 哪个选项正确？\n答案 B')
  assert.equal(question.kind, 'single')
  assert.deepEqual(question.choices, [])
  assert.deepEqual(question.answer, [])
})

test('正文中的 Unit 标签、无冒号答案和跨行讲解可导入为判断题', () => {
  const [question] = parseQuestions([
    '21. Unit 2 英国政治制度 The centre of political system in the UK is the Privy Council.',
    '答案 F（错误）',
    '讲解 教材所说的英国日常政治决策中心是内阁。',
    '枢密院向君主提供正式建议。',
  ].join('\n'))
  assert.match(question.prompt, /^The centre/)
  assert.equal(question.kind, 'boolean')
  assert.deepEqual(question.answer, ['F'])
  assert.equal(question.explanation, '教材所说的英国日常政治决策中心是内阁。\n枢密院向君主提供正式建议。')
})

test('独立数字题号、两栏选项和同行答案解析', () => {
  const [question] = parseQuestions([
    '01 信息的这一定义出自哪本书？',
    'A. 《控制论》  B. 《人有人的用处》',
    'C. 《信息论》  D. 《通信的数学原理》',
    '答案 B    解析 这个定义出现在《人有人的用处》。',
  ].join('\n'))
  assert.equal(question.choices.length, 4)
  assert.deepEqual(question.answer, ['B'])
  assert.equal(question.explanation, '这个定义出现在《人有人的用处》。')
})
test('识别同行选项、漏写标点的选项和题干中的数字', () => {
  const imported = parseQuestions([
    '一、单选题',
    '1.研究对象是（ A ）。A.电路 B.开关 C.电池',
    '2.10.主要用途是（ B ）。',
    'A测量',
    'B.发电',
    '3.20世纪出现的技术是（ B ）。',
    'A.古法测量',
    'B.激光测量',
    '三 判断题',
    '79. The rule applies until the age of',
    '15.',
    '答案 F（错误）',
    '讲解 正确年龄见教材。',
  ].join('\n'))
  assert.deepEqual(imported.map(question => question.answer), [['A'], ['B'], ['B'], ['F']])
  assert.match(imported[3].prompt, /15\.$/)
  assert.equal(imported[3].explanation, '正确年龄见教材。')
})
test('保留章名和 Unit，分章重复题号只配对本章答案', () => {
  const imported = parseQuestions([
    '第一章 基础', '一、单选题', '1. 第一章题目', 'A. 甲', 'B. 乙', '参考答案', '1. A',
    '第二章 应用', '一、单选题', '1. 第二章题目', 'A. 甲', 'B. 乙', '参考答案', '1. B',
    '第三章 复习', '一 判断题', 'Unit 6 美国地理、历史与文化',
    '1. Unit 6 美国地理、历史与文化 The statement is true.', '答案 T（正确）',
  ].join('\n'))
  assert.deepEqual(imported.map(question => [question.chapter, question.answer]), [
    ['第一章 基础', ['A']], ['第二章 应用', ['B']], ['Unit 6 美国地理、历史与文化', ['T']],
  ])
})
