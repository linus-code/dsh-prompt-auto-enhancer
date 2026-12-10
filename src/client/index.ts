/** Browser half：在 dsh 输入框工具行注入「增强提示词」按钮 + 预览浮层。 */
import * as React from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'

const ROUTE = 'api/prompt-enhancer/enhance'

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
    color: 'inherit', background: 'var(--dsw-specific-input-minor, rgba(128,128,128,.08))',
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
    font: '12px/1.45 inherit', whiteSpace: 'nowrap', textAlign: 'left',
    background: 'var(--dsw-specific-input-major, #fff)',
    color: 'var(--dsw-alias-text-primary, #111)',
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
}

function PromptEnhancer({ useInput, inputActions, sessionId }: Props) {
  const draft = String(useInput(state => state.draft) ?? '')
  const phase = String(useInput(state => state.phase) ?? 'plain')
  const [view, setView] = React.useState<ViewState>(CLOSED)
  const controller = React.useRef<AbortController | null>(null)
  const mounted = React.useRef(true)
  const wrapRef = React.useRef<HTMLDivElement | null>(null)
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)
  const [box, setBox] = React.useState<{ dx: number; lift: number; width: number; maxHeight: number } | null>(null)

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
      // 卡片贴近视口顶部时压缩浮层高度，避免超出屏幕
      const maxHeight = Math.max(200, Math.min(window.innerHeight * 0.7, c.top - 24))
      setBox({ dx: Math.round(dx), lift, width: Math.round(width), maxHeight: Math.round(maxHeight) })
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
      if (!response.ok) throw new Error(data?.error?.message ?? `增强失败（HTTP ${response.status}）`)
      if (typeof data.enhanced !== 'string' || data.enhanced.trim() === '') throw new Error('增强结果为空，请重试')
      update({
        status: 'ready',
        enhanced: data.enhanced,
        model: data.model ? `${data.model.provider} / ${data.model.model}` : '',
        truncated: data.truncated === true,
      })
    } catch (error) {
      if (active.signal.aborted) return
      const message = error instanceof Error ? error.message : String(error)
      update({ status: 'error', error: `增强失败：${message}` })
    }
  }, [sessionId])

  const close = () => {
    controller.current?.abort()
    setView(CLOSED)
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
    ? '会话正在处理中，暂时无法替换草稿；处理完即可增强'
    : loading
      ? '正在生成增强结果…'
      : draft.trim() === ''
        ? '增强提示词：先在输入框写点内容'
        : '增强提示词：让内容更清晰、具体、结构化'

  // 键盘绑定挂在 document 上：加载态没有 textarea 抢焦点，焦点还在触发按钮上，
  // 挂在浮层 div 上的 onKeyDown 收不到 Esc / Ctrl+Enter。
  React.useEffect(() => {
    if (!view.open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        controller.current?.abort()
        setView(CLOSED)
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
      if (triggerRef.current) toast(triggerRef.current, card, '输入框还是空的，先写点内容再点增强')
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
      'aria-label': '增强提示词',
      'aria-busy': loading,
      onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
      onClick,
    }, React.createElement(Sparkle), loading ? '增强中…' : '增强'),

    view.open && React.createElement('div', {
      style: box === null ? { ...s.panel, visibility: 'hidden' } : {
        ...s.panel, left: box.dx, bottom: `calc(100% + ${box.lift}px)`,
        width: box.width, maxHeight: box.maxHeight,
      },
      role: 'dialog',
      'aria-label': '增强提示词预览',
      onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
      onClick: (e: React.MouseEvent) => e.stopPropagation(),
    },
      React.createElement('div', { style: s.head },
        React.createElement('span', { style: s.title }, '增强提示词'),
        loading && React.createElement('span', { style: s.loading }, '生成中…'),
        view.model !== '' && React.createElement('span', { style: s.badge }, view.model),
      ),
      React.createElement('div', { style: s.body },
        view.status === 'loading' && React.createElement('div', { style: s.meta }, '正在改写草稿，原输入不会被修改…'),
        view.status === 'error' && React.createElement('div', { style: s.error, role: 'alert' }, view.error),
        view.status === 'ready' && React.createElement(React.Fragment, null,
          React.createElement('textarea', {
            style: s.textarea,
            value: view.enhanced,
            'aria-label': '增强后的提示词（可编辑）',
            autoFocus: true,
            onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => update({ enhanced: e.target.value }),
          }),
          React.createElement('div', { style: s.meta },
            `原文 ${view.original.length} 字符 · 增强后 ${view.enhanced.length} 字符 · 可直接编辑后替换或发送`,
          ),
          view.truncated && React.createElement('div', { style: s.warning, role: 'status' },
            '结果较长，已保留已生成部分；如需更完整，可精简原文后重新生成。',
          ),
        ),
      ),
      React.createElement('div', { style: s.foot },
        React.createElement('button', {
          type: 'button', style: { ...s.btn, ...s.primary },
          disabled: view.status !== 'ready' || view.enhanced.trim() === '',
          onClick: () => applyToDraft(true),
        }, '发送增强结果'),
        React.createElement('button', {
          type: 'button', style: s.btn,
          disabled: view.status !== 'ready' || view.enhanced.trim() === '',
          onClick: () => applyToDraft(false),
        }, '替换原输入'),
        React.createElement('button', {
          type: 'button', style: s.btn,
          disabled: view.status === 'loading',
          onClick: () => { void run(view.original) },
        }, view.status === 'error' ? '重试' : '重新生成'),
        React.createElement('button', { type: 'button', style: s.btn, onClick: close }, '取消'),
      ),
    ),
  )
}

export const inject = ['slots']

export function apply(ctx: Context): void {
  ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
    name: 'conversation.input.right',
    id: 'dsh-prompt-enhancer',
    order: 50,
  }, PromptEnhancer))
}
