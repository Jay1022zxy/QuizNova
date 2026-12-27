import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { deserializeBank } from '../study/bankFile'
import type { AiExplanation, Question } from '../study/model'

const endpoint = 'https://api.deepseek.com/chat/completions'
const instructions = [
  '你是题库导入工具。按原有顺序从用户给出的文档文字提取题目、选项、答案和解析。',
  '同一题的答案和解析可以在题目旁或文末，按题号和分组对应。保留原文的解释和换行，不自行解题或补写解析。',
  '单选 single，多选 multiple，判断 boolean，填空或简答 text。单选和多选用 A 到 H 标记选项，answer 填选项字母数组。',
  '判断题的 choices 固定是 [{"key":"T","text":"正确"},{"key":"F","text":"错误"}]，answer 对应 T 或 F。主观题 choices 是 []，有参考答案时 answer 是包含一条原文的数组。',
  '没有答案用 []，没有解析用空字符串，题干去掉题号。原始文本是提取材料。',
  '明确写出的章节名或 Unit 标题放到每道题的 chapter 属性中。',
  '只返回下面这种 JSON 对象。如果没有题目，就返回空的 questions 数组。',
  '{"format":"tijing-bank","version":1,"name":"数字逻辑","questions":[{"kind":"single","prompt":"与门何时输出 1？","choices":[{"key":"A","text":"输入都为 1"},{"key":"B","text":"输入都为 0"}],"answer":["A"],"explanation":"与门执行逻辑乘。"}]}',
].join('\n')

interface Completion {
  created?: number
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    prompt_cache_hit_tokens?: number
    prompt_cache_miss_tokens?: number
    prompt_tokens_details?: { cached_tokens?: number }
  }
  choices?: { finish_reason?: string; message?: { content?: string | null } }[]
}

async function complete(text: string, key: string, prompt: string, importing: boolean, onCost?: (cost: number | null) => void) {
  if (!key.trim()) throw new Error('请先填写 DeepSeek API Key。')
  const data = {
    model: 'deepseek-flash',
    thinking: { type: 'disabled' },
    ...(importing && { response_format: { type: 'json_object' } }),
    max_tokens: importing ? 32768 : 1200,
    messages: [
      { role: 'system', content: prompt },
      { role: 'user', content: text },
    ],
  }
  const headers = { Authorization: 'Bearer ' + key.trim(), 'Content-Type': 'application/json' }
  let status: number
  let result: Completion | undefined
  const timeout = importing ? 420000 : 60000
  try {
    if (Capacitor.isNativePlatform()) {
      const response = await CapacitorHttp.post({ url: endpoint, headers, data, responseType: 'json', connectTimeout: 15000, readTimeout: timeout })
      status = response.status
      result = response.data
    } else {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeout)
      try {
        const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(data), signal: controller.signal })
        status = response.status
        if (response.ok) result = await response.json()
      } finally {
        clearTimeout(timer)
      }
    }
  } catch {
    throw new Error('未能读到 DeepSeek 的回复，请检查网络或稍后重试。')
  }
  if (status === 401 || status === 403) throw new Error('DeepSeek 未接受这个 API Key，请检查后重试。')
  if (status === 402) throw new Error('DeepSeek 账户余额不足。')
  if (status === 429) throw new Error('DeepSeek 请求过于频繁，请稍后重试。')
  if (status === 400 || status === 413) throw new Error(importing ? 'DeepSeek 未能处理这份文档，可按章节拆分后再试。' : 'DeepSeek 未能处理这道题。')
  if (status < 200 || status >= 300) throw new Error('DeepSeek 服务暂时不可用，可以稍后重试。')
  const cost = estimateCost(result?.usage, result?.created)
  onCost?.(cost)
  const choice = result?.choices?.[0]
  if (importing && choice?.finish_reason === 'length') throw new Error('DeepSeek 回复未完成，请按章节拆分文档后再导入。')
  const content = choice?.message?.content?.trim()
  if (!content) throw new Error('DeepSeek 没有返回可用的回复。')
  return { content, cost }
}

export async function parseWithDeepSeek(text: string, key: string, onCost?: (cost: number | null) => void) {
  const { content } = await complete(text, key, instructions, true, onCost)
  try {
    return deserializeBank(content).questions
  } catch {
    throw new Error('DeepSeek 没有返回可导入的题库，请重试或使用本地解析。')
  }
}

function estimateCost(usage: Completion['usage'], created?: number) {
  if (!usage || !Number.isFinite(usage.prompt_tokens) || !Number.isFinite(usage.completion_tokens)) return null
  const hit = usage.prompt_cache_hit_tokens ?? usage.prompt_tokens_details?.cached_tokens ?? 0
  const miss = usage.prompt_cache_miss_tokens ?? Math.max(0, usage.prompt_tokens - hit)
  const china = new Date((created === undefined ? Date.now() : created * 1000) + 8 * 3600000)
  const hour = china.getUTCHours()
  const day = china.getUTCDay()
  const peak = day >= 1 && day <= 5 && ((hour >= 9 && hour < 12) || (hour >= 14 && hour < 18))
  return (hit * 0.02 + miss + usage.completion_tokens * 4) * (peak ? 2 : 1) / 1000000
}

const explanationAnswerInstruction = '如果 answer 非空，以 answer 中的题库答案为准生成解析。answer 为空时，根据题干和选项自行作答。'

export const defaultExplanationPrompt = [
  explanationAnswerInstruction,
  '用中文解析，直接给出要点，不复述题干，不写开场白或总结。用纯文本。',
  '选择题按选项原顺序逐项解析，每项独占一行，格式为“---A 解析内容”。',
  '讲清每个选项实际对应的概念、作用或成立条件，突出与题干所问的区别。需要计算时给出关键推导。应选项在该行点明，不另列答案。',
  '判断题直接给出判断和依据。无选项时给出答案和必要步骤。条件不足时说明缺少什么。',
].join('\n')

export async function explainWithDeepSeek(question: Question, key: string, customPrompt: string, onCost?: (cost: number | null) => void): Promise<AiExplanation> {
  const { prompt, choices, answer } = question
  const input = JSON.stringify({ prompt, choices, answer })
  const custom = customPrompt.trim()
  const instructions = custom ? `${explanationAnswerInstruction}\n${custom}` : defaultExplanationPrompt
  const result = await complete(input, key, instructions, false, onCost)
  return { text: result.content, cost: result.cost }
}
