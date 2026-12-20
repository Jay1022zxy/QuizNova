import { booleanChoices, type Bank, type Question } from './model'

const sample: Omit<Question, 'id'>[] = [
  {
    kind: 'single', prompt: '在二输入与门中，什么情况下输出为 1？',
    choices: [
      { key: 'A', text: '两个输入都为 0' }, { key: 'B', text: '两个输入都为 1' },
      { key: 'C', text: '至少一个输入为 1' }, { key: 'D', text: '两个输入不同' },
    ],
    answer: ['B'], explanation: '与门执行逻辑乘。只有两个输入同时为 1 时，A · B 才等于 1。',
  },
  {
    kind: 'multiple', prompt: '下列哪些门电路单独使用就能实现任意组合逻辑？',
    choices: [
      { key: 'A', text: '与非门' }, { key: 'B', text: '异或门' },
      { key: 'C', text: '或非门' }, { key: 'D', text: '与门' },
    ],
    answer: ['A', 'C'], explanation: '与非门和或非门都具有功能完备性。仅使用其中一种门，就可以构造出非、与、或三种基本运算。',
  },
  {
    kind: 'boolean', prompt: '组合逻辑电路的输出只由当前的输入决定。',
    choices: booleanChoices, answer: ['T'], explanation: '组合逻辑电路没有存储状态。时序逻辑电路的输出则可能同时取决于输入与内部状态。',
  },
  {
    kind: 'single', prompt: '二进制数 10110 对应的十进制值是多少？',
    choices: [
      { key: 'A', text: '18' }, { key: 'B', text: '20' }, { key: 'C', text: '22' }, { key: 'D', text: '24' },
    ],
    answer: ['C'], explanation: '按位权展开，10110₂ = 16 + 4 + 2 = 22。',
  },
  {
    kind: 'boolean', prompt: '异或门的两个输入相同时，输出为 1。',
    choices: booleanChoices, answer: ['F'], explanation: '',
  },
  {
    kind: 'text', prompt: 'D 触发器在有效时钟沿到来后，输出 Q 的新值由什么决定？',
    choices: [], answer: ['由有效时钟沿到来时的 D 输入决定。'],
    explanation: 'D 触发器在有效沿采样 D，经过传播延迟后将采样值送到 Q，并保持到下一次采样。',
  },
  {
    kind: 'single', prompt: '实现一个四选一数据选择器，需要几个选择输入？',
    choices: [
      { key: 'A', text: '1 个' }, { key: 'B', text: '2 个' }, { key: 'C', text: '3 个' }, { key: 'D', text: '4 个' },
    ],
    answer: ['B'], explanation: '两个选择位共有 00、01、10、11 四种组合，正好对应四路输入。',
  },
  {
    kind: 'boolean', prompt: '对同一个逻辑变量连续取反两次，结果等于原变量。',
    choices: booleanChoices, answer: ['T'], explanation: '双重否定律成立。对 0 连续取反得到 0，对 1 连续取反得到 1。',
  },
]

export const sampleBank: Bank = {
  id: 'sample-logic', name: '数字逻辑 · 基础练习', source: 'sample',
  questions: sample.map((question, index) => ({ ...question, id: `logic-${index + 1}` })),
}
