import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deserializeBank, readTijingFile, restoreBackup, restoreBankRecords, serializeBackup, serializeBank, type StudyRecords } from '../src/study/bankFile.ts'
import { accuracyLimits, answerHistory, getWeakIds, sameScope, createExam, createSession, deleteBankQuestions, finishExam, getWrongIds, grade, homeBanks, moveSession, practiceChoices, practiceView, saveBankExplanations, selectQuestions, selectStudyBanks, sessionResults, shufflePracticeOptions } from '../src/study/model.ts'
import type { Bank, StudyData } from '../src/study/model'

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

test('薄弱题按本题库历史正确率筛选，包含边界但排除全对、未做和未判分', () => {
  const attempts: StudyRecords['attempts'] = []
  for (const rate of [0, ...accuracyLimits, 81]) {
    for (let i = 0; i < 100; i++) {
      attempts.push({ ...study.attempts[0], questionId: String(rate), outcome: i < rate ? 'correct' : 'wrong' })
    }
  }
  attempts.push({ ...study.attempts[0], outcome: 'ungraded' },
    { ...study.attempts[0], bankId: 'other' },
    { ...study.attempts[0], questionId: '81', outcome: 'ungraded' },
    { ...study.attempts[0], questionId: '81', outcome: 'ungraded' })
  for (const limit of accuracyLimits) {
    const ids = getWeakIds(attempts, bank.id, limit)
    assert.deepEqual(ids, new Set([0, 20, 40, 60, 80, 81, 85, 90, 95].filter(rate => rate <= limit).map(String)))
  }
  assert.deepEqual(getWeakIds([], bank.id, 100), new Set())
})

test('薄弱题练习按正确率上限区分进度，导出后保留筛选条件', () => {
  const session = createSession(['q3'], 'weak', bank.id, 1, { maxAccuracy: 85, kind: 'text' })
  const backup = deserializeBank(serializeBank(bank, { ...study, sessions: [session] }))
  const saved = backup.records!.sessions[0]
  assert.equal(saved.mode, 'weak')
  assert.ok(sameScope(saved, session))
  assert.ok(!sameScope(saved, { maxAccuracy: 80, kind: 'text' }))
})

test('所有记录从首次作答到当前，按时间倒序，连续空月合并，单个空月保留', () => {
  const today = new Date(2026, 11, 27, 18)
  const attempts = [9, 4, 11, 9].map((month, i) => ({
    ...study.attempts[0], at: new Date(2026, month - 1, 10 + i).getTime(),
  }))
  const history = answerHistory(attempts, 'all', today, today)
  assert.equal(history.start.getTime(), new Date(2026, 3, 11).getTime())
  assert.deepEqual(history.groups.map(g => [g.date.getMonth() + 1, g.through && g.through.getMonth() + 1, g.total]), [
    [4, undefined, 1], [5, 8, 0], [9, undefined, 2], [10, undefined, 0], [11, undefined, 1], [12, undefined, 0],
  ])
  assert.deepEqual(history.entries, [attempts[2], attempts[3], attempts[0], attempts[1]])
  assert.equal(answerHistory(attempts, 'year', today, today).groups.length, 12)
})

test('跨年空月合并到当月，周统计从周一到周日，重复作答和未判分分别计数', () => {
  const today = new Date(2026, 3, 11)
  const attempts = [new Date(2025, 11, 28, 23, 59), new Date(2025, 11, 29), new Date(2026, 0, 4, 23, 59),
    new Date(2026, 0, 4), new Date(2026, 0, 5)].map(date => ({ ...study.attempts[1], at: +date }))
  attempts[2].outcome = 'wrong'
  attempts[3].outcome = 'ungraded'
  const week = answerHistory(attempts, 'week', new Date(2026, 0, 1), today)
  assert.equal(week.total, 3)
  assert.equal(week.days, 2)
  assert.equal(week.accuracy, 50)
  assert.deepEqual(week.groups.map(g => g.total), [1, 0, 0, 0, 0, 0, 2])
  const all = answerHistory([{ ...attempts[0], at: +new Date(2025, 9, 1) }], 'all', today, today)
  assert.equal(all.groups.length, 2)
  assert.equal(all.groups[1].date.getTime(), +new Date(2025, 10, 1))
  assert.equal(all.groups.at(-1)?.through?.getTime(), +new Date(2026, 3, 1))
})

test('闰年二月包含 29 日，未判分和空记录不显示正确率', () => {
  const today = new Date(2024, 2, 1)
  const leap = new Date(2024, 1, 29)
  const month = answerHistory([{ ...study.attempts[0], at: +leap, outcome: 'ungraded' },
    { ...study.attempts[0], at: +today }], 'month', leap, today)
  assert.equal(month.groups.length, 29)
  assert.equal(month.groups[28].total, 1)
  assert.equal(month.accuracy, null)
  assert.equal(answerHistory([], 'all', today, today).total, 0)
})

test('首页优先置顶，按最近作答补齐三个题库，未练习时保留列表顺序', () => {
  const banks: Bank[] = ['a', 'b', 'c', 'd', 'e'].map(id => ({ ...bank, id }))
  const attempts = ['d', 'c', 'd'].map((bankId, i) => ({ ...study.attempts[0], bankId, at: i + 1 })).reverse()
  const visible = () => homeBanks({ banks, attempts }).map(item => item.id)
  assert.deepEqual(visible(), ['d', 'c', 'a'])
  banks[4].pinned = true
  assert.deepEqual(visible(), ['e', 'd', 'c'])
  banks[0].pinned = banks[1].pinned = true
  assert.deepEqual(visible(), ['a', 'b', 'e'])
  banks[1].pinned = false
  assert.deepEqual(visible(), ['a', 'e', 'd'])
})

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

test('随机练习重排普通选项，保留引用原字母或顺序的题目', () => {
  const choice: Bank['questions'][number] = {
    id: 'choice', kind: 'multiple', prompt: '选择正确答案',
    choices: [{ key: 'A', text: '第一项' }, { key: 'B', text: '第二项' }, { key: 'C', text: '第三项' }],
    answer: ['A', 'B'], explanation: '原题 A、B 正确',
  }
  const referenceQuestions = ['以上都是', 'both a and b', 'Both (A) and (B)', 'A 和 B 都正确'].map((text, index) => ({
    ...choice, id: 'ref' + index, choices: [...choice.choices, { key: 'D', text }],
  }))
  const optionOrder = shufflePracticeOptions([choice, ...referenceQuestions, bank.questions[0]])
  assert.deepEqual(Object.keys(optionOrder), [choice.id])
  assert.deepEqual([...optionOrder[choice.id]].sort(), ['A', 'B', 'C'])
  const order = ['C', 'A', 'B']
  const displayed = practiceChoices(choice, order)
  assert.deepEqual(displayed.map(({ label, key, sourceIndex }) => [label, key, sourceIndex]),
    [['A', 'C', 2], ['B', 'A', 0], ['C', 'B', 1]])
  assert.equal(grade(choice, displayed.slice(1).map(option => option.key)), 'correct')
  assert.deepEqual(practiceChoices(referenceQuestions[1], order).map(option => option.key), ['A', 'B', 'C', 'D'])
  assert.deepEqual(practiceChoices(choice).map(option => option.key), ['A', 'B', 'C'])

  for (const mode of ['shuffle', 'draw'] as const) {
    const session = { ...createSession([choice.id], mode, bank.id), optionOrder: { [choice.id]: order }, draft: ['A'] }
    const imported = deserializeBank(serializeBank({ ...bank, questions: [choice] }, { ...study, sessions: [session], attempts: [], favorites: [], notes: {} }))
    assert.ok(imported.records)
    assert.deepEqual(imported.questions[0].choices, choice.choices)
    assert.deepEqual(imported.questions[0].answer, choice.answer)
    const restored = restoreBankRecords(imported.records, 'copy', new Map([[choice.id, 'new-choice']]), () => 'new-round')
    assert.deepEqual(restored.sessions[0].mode, mode)
    assert.deepEqual(restored.sessions[0].optionOrder, { 'new-choice': order })
    assert.deepEqual(restored.sessions[0].draft, ['A'])
  }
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

test('全量备份恢复章节、待巩固、跨题库续做及考试草稿', () => {
  const other: Bank = { id: 'other-bank', name: '第二份题库', source: 'docx', questions: [{
    id: 'other', kind: 'boolean', prompt: '一道判断题。', choices: [{ key: 'T', text: '正确' }, { key: 'F', text: '错误' }],
    answer: ['T'], explanation: '解析', chapter: '第二章',
  }] }
  const exam = createExam(other.questions, other.id, { boolean: 1 }, 5, { chapter: '第二章' }, 100)
  assert.ok(exam?.exam)
  exam.exam.responses.other = ['T']
  const data: StudyData = {
    ...study, banks: [bank, other], unsure: ['other'], aiExplanations: { other: { text: '扩展解释', cost: 0.00001 } },
    apiUsage: [{ id: 'saved-request', kind: 'import', cost: 0.00234 }],
    sessions: [study.sessions[0], exam, { ...study.sessions[0], id: 'mixed', bankId: null, mode: 'unsure',
      order: ['q1', 'other'], position: 1, draft: ['T'] }],
    attempts: [{ ...study.attempts[0], sessionId: 'mixed', questionId: 'q1' }, {
      ...study.attempts[0], sessionId: 'mixed', questionId: 'other', bankId: other.id,
    }],
  }
  const backup = readTijingFile(serializeBackup(data))
  assert.equal(backup.type, 'backup')
  if (backup.type !== 'backup') return
  let id = 0
  const restored = restoreBackup(backup, () => `restored-${++id}`)
  const copied = restored.banks[1].questions[0]
  const resumed = restored.sessions.find(session => session.mode === 'unsure')!
  const restoredExam = restored.sessions.find(session => session.mode === 'exam')!
  assert.equal(copied.chapter, '第二章')
  assert.deepEqual(restored.unsure, [copied.id])
  assert.equal(resumed.order[resumed.position], copied.id)
  assert.deepEqual(resumed.draft, ['T'])
  assert.equal(sessionResults(resumed, restored.attempts).length, 2)
  assert.deepEqual(restoredExam.exam?.responses, { [copied.id]: ['T'] })
  assert.equal(restoredExam.exam?.endsAt, exam.exam.endsAt)
  assert.equal(restored.aiExplanations[copied.id].text, '扩展解释')
  assert.deepEqual(restored.apiUsage, data.apiUsage)
  const legacy = JSON.parse(serializeBackup(data))
  delete legacy.apiUsage
  const oldBackup = readTijingFile(JSON.stringify(legacy))
  if (oldBackup.type !== 'backup') throw new Error('Expected a full backup')
  assert.deepEqual(oldBackup.apiUsage, [{ id: 'explanation:other', kind: 'explanation', cost: 0.00001 }])
})

test('只抽所选范围的未做题，考试交卷按截止时间记录且只结算一次', () => {
  const template = { kind: 'single' as const, choices: [{ key: 'A', text: '甲' }, { key: 'B', text: '乙' }],
    answer: ['A'], explanation: '', chapter: '第一章' }
  const questions = [
    { ...template, id: 'new', prompt: '第一题' }, { ...template, id: 'done', prompt: '第二题' },
    { ...template, id: 'elsewhere', prompt: '其他章', chapter: '第二章' }, { ...template, id: 'missing', prompt: '缺答案', answer: [] },
  ]
  const scope = { chapter: '第一章', unansweredOnly: true }
  const available = selectQuestions(questions, scope, new Set(['done']))
  assert.deepEqual(available.map(question => question.id), ['new', 'missing'])
  const exam = createExam(available, bank.id, { single: 2 }, 1, scope, 1_000)
  assert.ok(exam?.exam)
  assert.deepEqual(exam.order, ['new'])
  exam.exam.responses.new = ['B']
  const data: StudyData = {
    banks: [{ ...bank, questions }], sessions: [exam], notes: {}, aiExplanations: {}, apiUsage: [], favorites: [], unsure: [],
    attempts: [{ bankId: bank.id, sessionId: 'later', questionId: 'new', response: ['A'], outcome: 'correct', at: 62_000 }],
  }
  const finished = finishExam(data, exam, 80_000)
  assert.equal(finished.attempts.at(-1)?.at, 61_000)
  assert.equal(finished.attempts.at(-1)?.outcome, 'wrong')
  assert.deepEqual([...getWrongIds(finished.attempts)], [])
  assert.equal(finishExam(finished, finished.sessions[0], 85_000), finished)
})

test('生成的讲解追加到题目解析，重复读取时不再追加，空白题库也携带解析', () => {
  const generated = { q1: { text: 'AI 补充解题思路', cost: 0.00012 }, q2: { text: '无原解析时直接保存', cost: null } }
  const updated = saveBankExplanations([bank], generated)
  assert.equal(saveBankExplanations(updated, generated), updated)
  const exported = deserializeBank(serializeBank(updated[0]))
  assert.equal(exported.questions[0].explanation, '已有解析\n\nAI 解析\nAI 补充解题思路')
  assert.equal(exported.questions[1].explanation, '无原解析时直接保存')
  assert.equal(exported.records, undefined)
})

test('编辑 AI 解析后导出保留原解析，重新加载不重复追加', () => {
  const old = { q1: { text: '旧内容', cost: 0.00012 }, q2: { text: '旧内容', cost: null } }
  const edited = { q1: { ...old.q1, text: '第一行\n第二行' }, q2: { ...old.q2, text: '新内容' } }
  const updated = saveBankExplanations(saveBankExplanations([bank], old), edited, old)
  assert.equal(saveBankExplanations(updated, edited), updated)
  const exported = deserializeBank(serializeBank(updated[0]))
  assert.equal(exported.questions[0].explanation, '已有解析\n\nAI 解析\n第一行\n第二行')
  assert.equal(exported.questions[1].explanation, '新内容')
})

test('带记录的题库保留独立背题断点和隐藏答案偏好', () => {
  const memorizing = { ...study.sessions[0], mode: 'memorize' as const, answersHidden: true }
  const file = deserializeBank(serializeBank(bank, { ...study, sessions: [memorizing] }))
  assert.ok(file.records)
  const restored = restoreBankRecords(file.records, 'copy', new Map([['q1', 'new1'], ['q2', 'new2'], ['q3', 'new3']]), () => 'saved-round')
  assert.equal(restored.sessions[0].mode, 'memorize')
  assert.equal(practiceView(restored.sessions[0]), 'memorize')
  assert.equal(restored.sessions[0].answersHidden, true)
  assert.equal(restored.sessions[0].order[restored.sessions[0].position], 'new1')
})

test('切到背题的普通练习能连同答题草稿一起恢复', () => {
  const session = { ...study.sessions[0], view: 'memorize' as const, answersHidden: true }
  const backup = deserializeBank(serializeBank(bank, { ...study, sessions: [session] }))
  assert.ok(backup.records)
  const restored = restoreBankRecords(backup.records, 'copy', new Map([['q1', 'new1'], ['q2', 'new2'], ['q3', 'new3']]), () => 'copy-round')
  const resumed = restored.sessions[0]
  assert.equal(resumed.mode, 'shuffle')
  assert.equal(practiceView(resumed), 'memorize')
  assert.equal(resumed.order[resumed.position], 'new1')
  assert.equal(resumed.answersHidden, true)
  assert.deepEqual(resumed.draft, ['草稿'])
})

test('批量导出只包含所选题库，删除其他题库时保留混合练习断点', () => {
  const other: Bank = { ...bank, id: 'another-bank', name: '其他题库', questions: [{ ...bank.questions[0], id: 'other' }] }
  const third: Bank = { ...bank, id: 'third-bank', name: '第三个题库', questions: [{ ...bank.questions[0], id: 'third' }] }
  const data: StudyData = {
    ...study, banks: [bank, other, third], unsure: ['other', 'third'], aiExplanations: {},
    apiUsage: [{ id: 'saved-request', kind: 'import', cost: 0.00234 }],
    sessions: [...study.sessions, { ...study.sessions[0], id: 'mixed', bankId: null, mode: 'wrong',
      order: ['q1', 'other', 'third'], position: 1, parked: { third: { draft: ['第三题草稿'] } } }],
  }
  const selected = selectStudyBanks(data, new Set([bank.id, third.id]))
  assert.deepEqual(selected.banks.map(item => item.id), [bank.id, third.id])
  assert.deepEqual(selected.sessions.map(item => item.id), ['round', 'mixed'])
  assert.deepEqual(selected.sessions[1].order, ['q1', 'third'])
  assert.equal(selected.sessions[1].position, 1)
  assert.deepEqual(selected.sessions[1].draft, ['第三题草稿'])
  assert.deepEqual(selected.unsure, ['third'])
  assert.deepEqual(selected.apiUsage, data.apiUsage)

  const exportData = { ...selected, apiUsage: [] }
  const withRecords = readTijingFile(serializeBackup(exportData, true))
  const blank = readTijingFile(serializeBackup(exportData, false))
  assert.equal(withRecords.type, 'backup')
  assert.equal(blank.type, 'backup')
  assert.deepEqual(withRecords.banks.map(item => item.name), [bank.name, third.name])
  assert.deepEqual(withRecords.banks[0].records.attempts.map(item => item.questionId), ['q3', 'q2'])
  assert.deepEqual(withRecords.banks[0].records.notes, { q1: '个人笔记', q2: '补写解析' })
  assert.deepEqual(withRecords.apiUsage, [])
  assert.deepEqual(blank.banks.map(item => item.questions), withRecords.banks.map(item => item.questions))
  assert.deepEqual(blank.banks[0].records.attempts, [])
  assert.deepEqual(blank.banks[0].records.notes, {})
  assert.deepEqual(blank.sessions, [])
})

test('批量删除题目后，续做移到保留的题目并恢复该题草稿', () => {
  const data: StudyData = { ...study, banks: [bank], unsure: ['q1', 'q3'], apiUsage: [],
    aiExplanations: { q1: { text: '移除的解析', cost: null } },
    sessions: [{ ...study.sessions[0], parked: { q3: { draft: ['保留草稿'], retrying: true } } }],
  }
  const updated = deleteBankQuestions(data, bank.id, new Set(['q1']))
  assert.deepEqual(updated.banks[0].questions.map(question => question.id), ['q2', 'q3'])
  assert.deepEqual(updated.sessions[0].order, ['q2', 'q3'])
  assert.equal(updated.sessions[0].position, 1)
  assert.equal(updated.sessions[0].retrying, true)
  assert.deepEqual(updated.sessions[0].draft, ['保留草稿'])
  assert.deepEqual(updated.unsure, ['q3'])
  assert.equal(updated.notes.q1, undefined)
  assert.equal(updated.aiExplanations.q1, undefined)
})
