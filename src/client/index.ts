/** Browser half：在 dsh 输入框工具行注入「增强提示词」按钮 + 预览浮层。 */
import * as React from 'react'
import type { Context } from '@deepseek-ai/cordis'

const ROUTE = 'api/prompt-enhancer/enhance'
const NS = 'dsh-prompt-enhancer'

/** 插件自有字典；zh 作兜底，老宿主未注入 t 时仍能显示中文。 */
type Vars = Record<string, string | number>
const DICT: Record<'zh' | 'en', Record<string, string>> = {
  zh: {
    trigger: '增强', triggerBusy: '增强中…', triggerAria: '增强提示词',
    titleBusy: '会话正在处理中，暂时无法替换草稿；处理完即可增强',
    titleLoading: '正在生成增强结果…',
    titleEmpty: '增强提示词：先在输入框写点内容',
    titleReady: '增强提示词：让内容更清晰、具体、结构化',
    toastEmpty: '输入框还是空的，先写点内容再点增强',
    panelAria: '增强提示词预览', headTitle: '增强提示词', headLoading: '生成中…',
    bodyLoading: '正在改写草稿，原输入不会被修改…',
    textareaAria: '增强后的提示词（可编辑）',
    meta: '原文 {a} 字符 · 增强后 {b} 字符 · 可直接编辑后替换或发送',
    warning: '结果较长，已保留已生成部分；如需更完整，可精简原文后重新生成。',
    send: '发送增强结果', replace: '替换原输入', retry: '重试', regenerate: '重新生成', cancel: '取消',
    errHttp: '增强失败（HTTP {status}）', errEmpty: '增强结果为空，请重试', errPrefix: '增强失败：{message}',
  },
  en: {
    trigger: 'Enhance', triggerBusy: 'Enhancing…', triggerAria: 'Enhance prompt',
    titleBusy: 'A session is processing — the draft cannot be replaced until it finishes',
    titleLoading: 'Generating an enhanced result…',
    titleEmpty: 'Enhance prompt: write something in the composer first',
    titleReady: 'Enhance prompt: make it clearer, more specific, more structured',
    toastEmpty: 'The composer is empty — write something before enhancing',
    panelAria: 'Enhanced prompt preview', headTitle: 'Enhance prompt', headLoading: 'Generating…',
    bodyLoading: 'Rewriting the draft; your original input is untouched…',
    textareaAria: 'Enhanced prompt (editable)',
    meta: '{a} chars original · {b} chars enhanced · edit before replacing or sending',
    warning: 'Result was long — the generated part is kept. Shorten the original and retry for a fuller result.',
    send: 'Send enhanced', replace: 'Replace input', retry: 'Retry', regenerate: 'Regenerate', cancel: 'Cancel',
    errHttp: 'Enhancement failed (HTTP {status})', errEmpty: 'Enhancement returned empty — please retry', errPrefix: 'Enhancement failed: {message}',
  },
}
type T = (key: string, vars?: Vars) => string
function makeFallback(locale: string): T {
  const dict = DICT[locale === 'en' ? 'en' : 'zh']
  return (key, vars) => (dict[key] ?? DICT.zh[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => String(vars?.[k] ?? ''))
}

type Status = 'loading' | 'ready' | 'error'
interface ViewState {
  open: boolean
  status: Status
  original: string
  enhanced: string
  error: string
  model: string
  truncated: boolean
}

const CLOSED: ViewState = { open: false, status: 'ready', original: '', enhanced: '', error: '', model: '', truncated: false }

const s = {
  wrap: { position: 'relative', display: 'inline-flex', alignItems: 'center' } as React.CSSProperties,
  trigger: {
    display: 'inline-flex', alignItems: 'center', gap: 5, height: 28, padding: '0 9px',
    borderRadius: 999, border: '1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.28))',
    background: 'transparent', color: 'inherit', cursor: 'pointer', fontSize: 12,
    lineHeight: 1, fontFamily: 'inherit', whiteSpace: 'nowrap',
  } as React.CSSProperties,
  triggerBusy: { opacity: .68, cursor: 'progress' } as React.CSSProperties,
  panel: {
    position: 'absolute', left: 0,
    bottom: 'calc(100% + 10px)', zIndex: 10000,
    width: 680, maxHeight: '70vh', display: 'flex', flexDirection: 'column',
    boxSizing: 'border-box', overflow: 'hidden', textAlign: 'left',
    background: 'var(--dsw-specific-input-major, #fff)',
    color: 'inherit',
    border: '1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.28))',
    borderRadius: 'var(--dsw-radius-panel, 10px)',
    boxShadow: 'var(--dsw-elevation-soft, 0 10px 36px rgba(0,0,0,.22))',
    fontFamily: 'inherit', fontSize: 14, lineHeight: 1.55,
  } as React.CSSProperties,
  head: {
    display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px',
    borderBottom: '1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.18))',
  } as React.CSSProperties,
  title: { fontWeight: 600, fontSize: 13, flex: 1 } as React.CSSProperties,
  badge: {
    fontFamily: 'var(--ds-font-family-code, ui-monospace, monospace)',
    fontSize: 11, opacity: .65,
  } as React.CSSProperties,
  body: { padding: '10px 12px', overflowY: 'auto', flex: '1 1 auto', minHeight: 0 } as React.CSSProperties,
  textarea: {
    boxSizing: 'border-box', width: '100%', minHeight: 160, maxHeight: '46vh', resize: 'vertical',
    padding: 10, borderRadius: 8, fontFamily: 'inherit', fontSize: 14, lineHeight: 1.6,
    color: 'inherit', background: 'var(--dsw-alias-bg-base, transparent)',
    border: '1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.28))', outline: 'none',
  } as React.CSSProperties,
  meta: { marginTop: 8, fontSize: 11, opacity: .65 } as React.CSSProperties,
  warning: { marginTop: 6, color: '#b7791f', fontSize: 12 } as React.CSSProperties,
  error: { color: '#e5484d', fontSize: 12 } as React.CSSProperties,
  foot: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: '10px 12px',
    borderTop: '1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.18))',
  } as React.CSSProperties,
  btn: {
    padding: '6px 11px', borderRadius: 7, cursor: 'pointer', fontSize: 12,
    border: '1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.28))',
    background: 'transparent', color: 'inherit', fontFamily: 'inherit',
  } as React.CSSProperties,
  primary: {
    background: 'var(--dsw-alias-state-business-primary, #2563eb)', color: '#fff',
    borderColor: 'transparent',
  } as React.CSSProperties,
  loading: { fontSize: 11, opacity: .7 } as React.CSSProperties,
  panelDown: {
    top: 'calc(100% + 10px)', bottom: 'auto',
  } as React.CSSProperties,
}

function Sparkle() {
  return React.createElement('svg', { width: 13, height: 13, viewBox: '0 0 16 16', 'aria-hidden': true },
    React.createElement('path', {
      d: 'M8 1.5 9.4 5.6 13.5 7 9.4 8.4 8 12.5 6.6 8.4 2.5 7 6.6 5.6Z',
      fill: 'currentColor',
    }),
    React.createElement('path', { d: 'M12.5 10.5 13 12l1.5.5L13 13l-.5 1.5L12 13l-1.5-.5L12 12Z', fill: 'currentColor' }),
  )
}

/**
 * 轻量提示气泡：挂到 document.body 并用 fixed 定位。
 * 输入框卡片带 overflow 裁剪，行内绝对定位的气泡会被切掉，所以必须脱离卡片。
 */
function toast(anchor: HTMLElement, lift: HTMLElement | null, text: string): void {
  const el = document.createElement('div')
  el.setAttribute('role', 'status')
  el.textContent = text
  const base: Partial<CSSStyleDeclaration> = {
    position: 'fixed', zIndex: '10001',
    padding: '6px 10px', borderRadius: '8px',
    font: '12px/1.45 inherit', whiteSpace: 'normal', textAlign: 'left',
    maxWidth: 'calc(100vw - 16px)',
    background: 'var(--dsw-specific-input-major, #fff)',
    color: 'var(--dsw-alias-label-primary, currentColor)',
    border: '1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.32))',
    boxShadow: 'var(--dsw-elevation-soft, 0 8px 24px rgba(0,0,0,.18))',
    pointerEvents: 'none', opacity: '0', transition: 'opacity .16s ease',
  }
  Object.assign(el.style, base)
  document.body.appendChild(el)
  const r = anchor.getBoundingClientRect()
  // 抬到整张输入框卡片之上，避免气泡压住正文
  const above = (lift ?? anchor).getBoundingClientRect()
  const top = Math.max(8, above.top - el.offsetHeight - 8)
  const left = Math.min(Math.max(8, r.left + r.width / 2 - el.offsetWidth / 2), window.innerWidth - el.offsetWidth - 8)
  el.style.top = `${Math.round(top)}px`
  el.style.left = `${Math.round(left)}px`
  requestAnimationFrame(() => { el.style.opacity = '1' })
  window.setTimeout(() => {
    el.style.opacity = '0'
    window.setTimeout(() => el.remove(), 200)
  }, 2400)
}

/** 把焦点送回输入框（替换草稿后继续编辑）。 */
function focusComposer(from: HTMLElement | null): void {
  const card = from?.closest('[data-composer-card]') ?? document.querySelector('[data-composer-card]')
  const editor = card?.querySelector('[contenteditable="true"]') as HTMLElement | null
  if (!editor) return
  editor.focus()
  const range = document.createRange()
  range.selectNodeContents(editor)
  range.collapse(false)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

interface Props {
  useInput: (selector: (state: { draft: string; phase: string }) => unknown) => unknown
  inputActions: {
    setDraft: (text: string) => void
    submit: () => void
  }
  /** 老宿主可能不提供；仅用于可选的会话上下文，缺失时增强照常工作。 */
  sessionId?: string
  /** 框架按 slot 的 locale:NS 注入；缺失时用中文兜底。 */
  t?: T
}

function PromptEnhancer({ useInput, inputActions, sessionId, t }: Props) {
  const tr: T = React.useMemo(() => t ?? makeFallback('zh'), [t])
  const draft = String(useInput(state => state.draft) ?? '')
  const phase = String(useInput(state => state.phase) ?? 'plain')
  const [view, setView] = React.useState<ViewState>(CLOSED)
  const controller = React.useRef<AbortController | null>(null)
  const mounted = React.useRef(true)
  const wrapRef = React.useRef<HTMLDivElement | null>(null)
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)
  const [box, setBox] = React.useState<{ dx: number; lift: number; width: number; maxHeight: number; placement: 'up' | 'down' } | null>(null)
  const returnFocusRef = React.useRef<HTMLElement | null>(null)

  // 浮层挂在按钮所在的行内，若只按“按钮上方”定位会压住输入框正文。
  // 这里测量输入框卡片的实际位置，把浮层整体抬到卡片顶部之上，并居中于卡片。
  React.useLayoutEffect(() => {
    if (!view.open) { setBox(null); return }
    const wrap = wrapRef.current
    if (!wrap) return
    const card = (wrap.closest('[data-composer-card]') ?? wrap) as HTMLElement
    const measure = () => {
      const w = wrap.getBoundingClientRect()
      const c = card.getBoundingClientRect()
      const viewportW = window.innerWidth
      const width = Math.min(680, viewportW - 32)
      const centered = c.left + c.width / 2 - width / 2
      const dx = Math.min(Math.max(centered - w.left, 12 - w.left), viewportW - 12 - width - w.left)
      const lift = Math.round(w.top - c.top) + 10
      // 优先向上弹出；上方空间不足（<240px）时改为向下弹出，避免浮层顶部超出视口且无法滚动到。
      const above = c.top - 24
      const below = window.innerHeight - c.bottom - 24
      const placement: 'up' | 'down' = above >= 240 || above >= below ? 'up' : 'down'
      const room = placement === 'up' ? above : below
      const maxHeight = Math.max(120, Math.min(window.innerHeight * 0.7, room))
      setBox({ dx: Math.round(dx), lift, width: Math.round(width), maxHeight: Math.round(maxHeight), placement })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(card)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [view.open])

  React.useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      controller.current?.abort()
    }
  }, [])

  const update = (patch: Partial<ViewState>) => {
    if (mounted.current) setView(prev => ({ ...prev, ...patch }))
  }

  const run = React.useCallback(async (text: string) => {
    // 记录打开前的焦点，关闭浮层后归还，避免键盘用户焦点丢失。
    if (!view.open) returnFocusRef.current = document.activeElement as HTMLElement | null
    controller.current?.abort()
    const active = new AbortController()
    controller.current = active
    update({ open: true, status: 'loading', original: text, enhanced: '', error: '', model: '', truncated: false })
    try {
      const carrier = (globalThis as { __DSH_TRANSPORT__?: { fetch?: typeof fetch } }).__DSH_TRANSPORT__?.fetch ?? fetch
      const response = await carrier(new URL(ROUTE, document.baseURI).toString(), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(sessionId === undefined || sessionId === '' ? { text } : { text, sessionId }),
        signal: active.signal,
      })
      const data = await response.json() as { enhanced?: string; error?: { message?: string }; model?: { provider: string; model: string }; truncated?: boolean }
      if (!response.ok) throw new Error(data?.error?.message ?? tr('errHttp', { status: response.status }))
      if (typeof data.enhanced !== 'string' || data.enhanced.trim() === '') throw new Error(tr('errEmpty'))
      update({
        status: 'ready',
        enhanced: data.enhanced,
        model: data.model ? `${data.model.provider} / ${data.model.model}` : '',
        truncated: data.truncated === true,
      })
    } catch (error) {
      if (active.signal.aborted) return
      const message = error instanceof Error ? error.message : String(error)
      update({ status: 'error', error: tr('errPrefix', { message }) })
    }
  }, [sessionId, view.open, tr])

  const close = () => {
    controller.current?.abort()
    setView(CLOSED)
    const target = returnFocusRef.current
    returnFocusRef.current = null
    if (target && document.contains(target)) target.focus()
  }

  const applyToDraft = (send: boolean) => {
    const text = view.enhanced.trim()
    if (text === '') return
    const anchor = wrapRef.current
    inputActions.setDraft(text)
    setView(CLOSED)
    if (send) inputActions.submit()
    else window.setTimeout(() => focusComposer(anchor), 0)
  }

  const busy = phase !== 'plain'
  const loading = view.open && view.status === 'loading'
  const disabled = busy || loading
  const title = busy
    ? tr('titleBusy')
    : loading
      ? tr('titleLoading')
      : draft.trim() === ''
        ? tr('titleEmpty')
        : tr('titleReady')

  // 键盘绑定挂在 document 上：加载态没有 textarea 抢焦点，焦点还在触发按钮上，
  // 挂在浮层 div 上的 onKeyDown 收不到 Esc / Ctrl+Enter。
  React.useEffect(() => {
    if (!view.open) return
    const onKeyDown = (event: KeyboardEvent) => {
      // 只拦截焦点确实在浮层内的按键；焦点在主输入框等外部时放行给 dsh 自身快捷键。
      const target = event.target as Node | null
      const inside = target !== null && wrapRef.current !== null && wrapRef.current.contains(target)
      if (!inside) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        close()
        return
      }
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && view.status === 'ready') {
        event.preventDefault()
        event.stopPropagation()
        const text = view.enhanced.trim()
        if (text === '') return
        inputActions.setDraft(text)
        setView(CLOSED)
        inputActions.submit()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [view.open, view.status, view.enhanced, inputActions])

  // 空输入不再把按钮做成灰色死按钮：点击时给出原因并聚焦输入框。
  const onClick = () => {
    const text = draft.trim()
    if (text === '') {
      const card = wrapRef.current?.closest('[data-composer-card]') as HTMLElement | null
      if (triggerRef.current) toast(triggerRef.current, card, tr('toastEmpty'))
      focusComposer(wrapRef.current)
      return
    }
    void run(text)
  }

  return React.createElement('div', { style: s.wrap, ref: wrapRef },
    React.createElement('button', {
      ref: triggerRef,
      type: 'button',
      style: { ...s.trigger, ...(disabled ? s.triggerBusy : {}) },
      disabled,
      title,
      'aria-label': tr('triggerAria'),
      'aria-busy': loading,
      onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
      onClick,
    }, React.createElement(Sparkle), loading ? tr('triggerBusy') : tr('trigger')),

    view.open && React.createElement('div', {
      style: box === null ? { ...s.panel, visibility: 'hidden' } : {
        ...s.panel, left: box.dx,
        ...(box.placement === 'down'
          ? s.panelDown
          : { bottom: `calc(100% + ${box.lift}px)` }),
        width: box.width, maxHeight: box.maxHeight,
      },
      role: 'dialog',
      'aria-label': tr('panelAria'),
      onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
      onClick: (e: React.MouseEvent) => e.stopPropagation(),
    },
      React.createElement('div', { style: s.head },
        React.createElement('span', { style: s.title }, tr('headTitle')),
        loading && React.createElement('span', { style: s.loading }, tr('headLoading')),
        view.model !== '' && React.createElement('span', { style: s.badge }, view.model),
      ),
      React.createElement('div', { style: s.body },
        view.status === 'loading' && React.createElement('div', { style: s.meta }, tr('bodyLoading')),
        view.status === 'error' && React.createElement('div', { style: s.error, role: 'alert' }, view.error),
        view.status === 'ready' && React.createElement(React.Fragment, null,
          React.createElement('textarea', {
            style: s.textarea,
            value: view.enhanced,
            'aria-label': tr('textareaAria'),
            autoFocus: true,
            onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => update({ enhanced: e.target.value }),
          }),
          React.createElement('div', { style: s.meta },
            tr('meta', { a: view.original.length, b: view.enhanced.length }),
          ),
          view.truncated && React.createElement('div', { style: s.warning, role: 'status' },
            tr('warning'),
          ),
        ),
      ),
      React.createElement('div', { style: s.foot },
        React.createElement('button', {
          type: 'button', style: { ...s.btn, ...s.primary },
          disabled: view.status !== 'ready' || view.enhanced.trim() === '',
          onClick: () => applyToDraft(true),
        }, tr('send')),
        React.createElement('button', {
          type: 'button', style: s.btn,
          disabled: view.status !== 'ready' || view.enhanced.trim() === '',
          onClick: () => applyToDraft(false),
        }, tr('replace')),
        React.createElement('button', {
          type: 'button', style: s.btn,
          disabled: view.status === 'loading',
          onClick: () => { void run(view.original) },
        }, view.status === 'error' ? tr('retry') : tr('regenerate')),
        React.createElement('button', { type: 'button', style: s.btn, onClick: close }, tr('cancel')),
      ),
    ),
  )
}

export const inject = ['slots', 'locale']

export function apply(ctx: Context): void {
  // 这两个服务由 dsh 宿主在运行时注入；独立仓库类型检查没有宿主包，用窄断言消除噪音。
  const host = ctx as unknown as {
    locale?: { register(ns: string, lang: string, dict: Record<string, string>): () => void }
    slots: {
      inject(name: string, factory: () => unknown): void
      register(spec: Record<string, unknown>, component: unknown): void
    }
  }
  // 注册插件自有字典；框架按 slot 的 locale:NS 注入 t，文案随语言切换实时更新。
  if (host.locale?.register) {
    ctx.effect(() => host.locale!.register(NS, 'zh', DICT.zh))
    ctx.effect(() => host.locale!.register(NS, 'en', DICT.en))
  }
  host.slots.inject('conversation.input.right', () => host.slots.register({
    name: 'conversation.input.right',
    id: 'dsh-prompt-enhancer',
    order: 50,
    locale: NS,
  }, PromptEnhancer))
}
