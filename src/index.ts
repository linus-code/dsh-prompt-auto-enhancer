/** Host half：注册输入框增强 API，用 dsh 当前配置的模型做一次性文本改写。 */
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import {
  DEFAULT_SYSTEM_PROMPT, buildConversationContext, buildSystemPrompt, buildUserMessage,
  normalizeEnhancedText, preferOutcome, validateEnhanceRequest, type ValidRequest, type StreamChoice,
} from './fragment'

export const name = 'dsh-prompt-enhancer'
export const inject = ['connection']

export const ENHANCE_PATH = '/api/prompt-enhancer/enhance'

export interface Config {
  /** 留空则跟随 dsh 当前默认模型。 */
  provider: string
  model: string
  systemPrompt: string
  maxInputChars: number
  maxTokens: number
  temperature: number
  timeoutMs: number
  /** 自定义 systemPrompt 与内置策略的组合方式；默认替换，保持既有语义。 */
  strategyMode: 'replace-default' | 'extend-default'
  /** 推理预算；inherit 表示沿用原来跟随默认模型的行为。 */
  reasoningEffort: 'off' | 'low' | 'high' | 'inherit'
  /** 可选会话上下文；默认关闭，避免把会话历史发给模型。 */
  contextAware: boolean
  contextMaxMessages: number
  contextMaxChars: number
}

export const Config = z.object({
  provider: z.string().default(''),
  model: z.string().default(''),
  systemPrompt: z.string().default(DEFAULT_SYSTEM_PROMPT),
  maxInputChars: z.natural().min(1).default(8000),
  // 推理模型会挤占输出预算；1200 太小，正文没生成完就触发 max-tokens 截断。
  maxTokens: z.natural().min(1).default(4096),
  temperature: z.number().min(0).max(2).default(0.2),
  timeoutMs: z.natural().min(1000).default(30000),
  strategyMode: z.union(['replace-default', 'extend-default']).default('replace-default'),
  reasoningEffort: z.union(['off', 'low', 'high', 'inherit']).default('inherit'),
  contextAware: z.boolean().default(false),
  contextMaxMessages: z.number().step(1).min(0).max(50).default(8),
  contextMaxChars: z.number().step(1).min(0).max(100000).default(4000),
}) as unknown as z<Config>

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

interface LlmChunk {
  type?: string
  text?: string
  block?: { type?: string; text?: string }
  reason?: { kind?: string; failure?: { code?: string; message?: string } }
}

/**
 * 读一次模型流。用 iterator + abort 竞速，保证上游迟迟不吐字时超时也能生效；
 * 超时后主动关闭迭代器，避免连接悬挂。纯文本块才计入结果。
 */
async function readStream(stream: AsyncIterable<LlmChunk>, signal: AbortSignal): Promise<StreamChoice> {
  // 预置 abort 时提前退出：否则下面同步 reject 的 aborted 承诺无人消费，
  // 会成为 unhandledRejection（Node 22/24 默认使进程退出）。
  signal.throwIfAborted()
  const iterator = stream[Symbol.asyncIterator]()
  let onAbort: (() => void) | undefined
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => {
      const error = new Error('aborted')
      error.name = 'AbortError'
      reject(error)
    }
    if (signal.aborted) onAbort()
    else signal.addEventListener('abort', onAbort, { once: true })
  })
  // 始终挂一个 handler：即便调用方在竞速前就抛出，也不会产生未处理的拒绝。
  void aborted.catch(() => {})

  const outcome: StreamChoice = {
    raw: '', finishKind: undefined, finishCode: undefined, finishMessage: undefined, sawToolCall: false,
  }
  let sawDelta = false
  let exhausted = false
  try {
    while (true) {
      signal.throwIfAborted()
      const next = await Promise.race([iterator.next(), aborted])
      if (next.done) { exhausted = true; break }
      const chunk = next.value
      if (chunk?.type === 'text-delta' && typeof chunk.text === 'string') {
        outcome.raw += chunk.text
        sawDelta = true
      }
      if (!sawDelta && chunk?.type === 'block-end' && chunk.block?.type === 'text' && typeof chunk.block.text === 'string') {
        outcome.raw = chunk.block.text
      }
      if (chunk?.type === 'tool-call' || chunk?.type === 'tool-call-delta') outcome.sawToolCall = true
      if (chunk?.type === 'finish') {
        outcome.finishKind = chunk.reason?.kind
        outcome.finishCode = chunk.reason?.failure?.code
        outcome.finishMessage = chunk.reason?.failure?.message
      }
    }
  } finally {
    if (onAbort !== undefined && !signal.aborted) signal.removeEventListener('abort', onAbort)
    if (!exhausted) void Promise.resolve(iterator.return?.()).catch(() => {})
  }
  return outcome
}

const UNSUPPORTED_EFFORT = 'UNSUPPORTED_REASONING_EFFORT'

/** 会话上下文是可选优化：读不到、开关关闭或历史为空时一律降级为单条增强。 */
function readContext(ctx: Context, sessionId: string | undefined, config: Config, draft: string): string | undefined {
  if (config.contextAware !== true || sessionId === undefined || sessionId === '') return undefined
  try {
    const sessions = ctx.get('sessions') as { get?: (id: string) => unknown } | null | undefined
    if (typeof sessions?.get !== 'function') return undefined
    const session = sessions.get(sessionId) as { deriveMessages?: unknown } | undefined
    if (typeof session?.deriveMessages !== 'function') return undefined
    const messages = (session.deriveMessages as () => unknown).call(session)
    return buildConversationContext(messages as readonly unknown[] | undefined, {
      maxMessages: config.contextMaxMessages ?? 8,
      maxChars: config.contextMaxChars ?? 4000,
    }, draft)
  } catch {
    return undefined
  }
}

/** Host 侧 connection service 的最小形状：只声明本插件用到的 fetch.register。 */
interface ConnectionFetchRoute {
  path: string
  methods: readonly ('GET' | 'HEAD' | 'POST')[]
  requestBody: 'buffered' | 'streaming'
  fetch: (request: Request) => Promise<Response>
}
interface ConnectionService {
  fetch: { register(route: ConnectionFetchRoute): () => Promise<void> | void }
}

export function apply(ctx: Context, config: Config): void {
  const connection = ctx.get('connection') as ConnectionService | null
  if (connection === null || typeof connection?.fetch?.register !== 'function') {
    throw new Error('未找到 dsh connection 服务（webserver），提示词增强路由无法注册')
  }
  ctx.effect(() => connection.fetch.register({
    path: ENHANCE_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: async (request: Request): Promise<Response> => {
      let body: unknown
      try {
        body = await request.json()
      } catch {
        return json({ error: { code: 'invalid-json', message: '请求体不是合法 JSON' } }, 400)
      }

      const admitted = validateEnhanceRequest(body, config.maxInputChars)
      if (admitted.ok !== true) {
        const failure = admitted as Extract<ValidRequest, { ok: false }>
        return json({ error: { code: failure.code, message: failure.message } }, 400)
      }

      try {
        const llm = ctx.get('llm') as { stream?: (options: unknown) => AsyncIterable<LlmChunk> }
        if (typeof llm?.stream !== 'function') {
          throw new Error('未找到 dsh LLM 服务，请检查 profile 是否加载了模型插件')
        }
        let selection: { provider?: string; model?: string; reasoningEffort?: string } | undefined
        try {
          selection = (ctx.get('agentDefaultModel') as { currentSelection?: () => typeof selection })?.currentSelection?.()
        } catch {
          selection = undefined
        }
        const provider = config.provider.trim() || selection?.provider
        const model = config.model.trim() || selection?.model
        if (!provider || !model) {
          throw new Error('未配置模型：请在 dsh 中选择默认模型，或在插件配置中指定 provider/model')
        }

        const configuredEffort = config.reasoningEffort ?? 'inherit'
        // inherit 沿用原有行为：跟随默认模型选择，字段缺失就不传。
        const effort = configuredEffort === 'inherit' ? selection?.reasoningEffort : configuredEffort
        const context = readContext(ctx, admitted.sessionId, config, admitted.text)
        const system = buildSystemPrompt(config.strategyMode, config.systemPrompt)
        const messages = [{ role: 'user', content: [{ type: 'text', text: buildUserMessage(admitted.text, context) }] }]

        const budget = Math.max(1, config.maxTokens)
        const retryBudget = Math.min(budget * 2, 16384)
        // 请求级记住上游是否支持显式推理预算，避免重试时反复加回已知不支持的字段。
        const effortSupported = { value: true }

        // 每次生成各建一个超时信号（仍继承客户端断开信号），让重试有独立预算；
        // 超时信号不再跨重试共享，避免首流耗时把二次结果误判为 504。
        const runOnce = async (maxTokens: number): Promise<StreamChoice> => {
          const callSignal = AbortSignal.any([request.signal, AbortSignal.timeout(config.timeoutMs)])
          const withEffort = effort !== undefined && effortSupported.value
          const streamOptions = {
            provider,
            model,
            ...withEffort ? { reasoningEffort: effort } : {},
            messages,
            system,
            temperature: config.temperature,
            maxTokens,
            purpose: 'prompt-enhancer/enhance',
            signal: callSignal,
          }
          let result = await readStream(llm.stream!(streamOptions), callSignal)
          // 某些模型声明不支持显式推理预算；摘掉该字段重试一次，不让配置把增强变成失败。
          if (result.finishCode === UNSUPPORTED_EFFORT && withEffort) {
            effortSupported.value = false
            const retrySignal = AbortSignal.any([request.signal, AbortSignal.timeout(config.timeoutMs)])
            const retryOptions = { ...streamOptions, signal: retrySignal }
            delete (retryOptions as { reasoningEffort?: unknown }).reasoningEffort
            result = await readStream(llm.stream!(retryOptions), retrySignal)
          }
          return result
        }

        let outcome = await runOnce(budget)
        if (outcome.sawToolCall || outcome.finishKind === 'tool-calls') {
          throw new Error('模型请求了工具调用，提示词增强只需要纯文本；请更换模型后重试')
        }

        // 输出被截断：先用更大预算重试一次；重试失败（含超时）就保留首次已生成内容。
        let truncated = false
        if (outcome.finishKind === 'max-tokens' && retryBudget > budget) {
          let retried: StreamChoice | undefined
          try {
            retried = await runOnce(retryBudget)
          } catch {
            retried = undefined
          }
          if (retried !== undefined) {
            if (retried.sawToolCall || retried.finishKind === 'tool-calls') {
              throw new Error('模型请求了工具调用，提示词增强只需要纯文本；请更换模型后重试')
            }
            outcome = preferOutcome(outcome, retried)
          }
        }
        if (outcome.finishKind === 'max-tokens') truncated = true

        if (outcome.finishKind !== undefined && outcome.finishKind !== 'stop' && outcome.finishKind !== 'max-tokens') {
          const detail = outcome.finishCode ? `（${outcome.finishCode}）` : ''
          throw new Error(`模型生成未完成（${outcome.finishKind}）${detail}`)
        }

        const enhanced = normalizeEnhancedText(outcome.raw)
        if (enhanced === '') throw new Error('模型没有返回可用内容，请精简草稿后重试')
        return json({ enhanced, model: { provider, model }, ...(truncated ? { truncated: true } : {}) })
      } catch (error) {
        const aborted = error instanceof Error && error.name === 'AbortError'
        const message = aborted
          ? '增强超时或已取消，请重试'
          : error instanceof Error ? error.message : String(error)
        return json({ error: { code: aborted ? 'timeout' : 'enhance-failed', message } }, aborted ? 504 : 500)
      }
    },
  }), 'dsh-prompt-enhancer: enhance route')
}
