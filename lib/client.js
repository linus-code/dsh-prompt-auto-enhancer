window.__ModuleLoader__.load({
	id: "dsh-prompt-auto-enhancer",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		// \0rolldown/runtime.js
		var __create = Object.create;
		var __defProp = Object.defineProperty;
		var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
		var __getOwnPropNames = Object.getOwnPropertyNames;
		var __getProtoOf = Object.getPrototypeOf;
		var __hasOwnProp = Object.prototype.hasOwnProperty;
		var __copyProps = (to, from, except, desc) => {
			if (from && typeof from === "object" || typeof from === "function") {
				for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
					desc = __getOwnPropDesc(from, key);
					__defProp(to, key, {
						get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
						enumerable: !desc || desc.enumerable
					});
				}
			}
			return to;
		};
		var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
			value: mod,
			enumerable: true
		}) : target, mod));
		let react = require("react");
		react = __toESM(react, 1);
		// src/client/index.ts
		/** Browser half：在 dsh 输入框工具行注入「增强提示词」按钮 + 预览浮层。 */
		const ROUTE = "api/prompt-enhancer/enhance";
		const NS = "dsh-prompt-enhancer";
		const DICT = {
			zh: {
				trigger: "增强",
				triggerBusy: "增强中…",
				triggerAria: "增强提示词",
				titleBusy: "会话正在处理中，暂时无法替换草稿；处理完即可增强",
				titleLoading: "正在生成增强结果…",
				titleEmpty: "增强提示词：先在输入框写点内容",
				titleReady: "增强提示词：让内容更清晰、具体、结构化",
				toastEmpty: "输入框还是空的，先写点内容再点增强",
				panelAria: "增强提示词预览",
				headTitle: "增强提示词",
				headLoading: "生成中…",
				bodyLoading: "正在改写草稿，原输入不会被修改…",
				textareaAria: "增强后的提示词（可编辑）",
				meta: "原文 {a} 字符 · 增强后 {b} 字符 · 可直接编辑后替换或发送",
				warning: "结果较长，已保留已生成部分；如需更完整，可精简原文后重新生成。",
				send: "发送增强结果",
				replace: "替换原输入",
				retry: "重试",
				regenerate: "重新生成",
				cancel: "取消",
				errHttp: "增强失败（HTTP {status}）",
				errEmpty: "增强结果为空，请重试",
				errPrefix: "增强失败：{message}"
			},
			en: {
				trigger: "Enhance",
				triggerBusy: "Enhancing…",
				triggerAria: "Enhance prompt",
				titleBusy: "A session is processing — the draft cannot be replaced until it finishes",
				titleLoading: "Generating an enhanced result…",
				titleEmpty: "Enhance prompt: write something in the composer first",
				titleReady: "Enhance prompt: make it clearer, more specific, more structured",
				toastEmpty: "The composer is empty — write something before enhancing",
				panelAria: "Enhanced prompt preview",
				headTitle: "Enhance prompt",
				headLoading: "Generating…",
				bodyLoading: "Rewriting the draft; your original input is untouched…",
				textareaAria: "Enhanced prompt (editable)",
				meta: "{a} chars original · {b} chars enhanced · edit before replacing or sending",
				warning: "Result was long — the generated part is kept. Shorten the original and retry for a fuller result.",
				send: "Send enhanced",
				replace: "Replace input",
				retry: "Retry",
				regenerate: "Regenerate",
				cancel: "Cancel",
				errHttp: "Enhancement failed (HTTP {status})",
				errEmpty: "Enhancement returned empty — please retry",
				errPrefix: "Enhancement failed: {message}"
			}
		};
		function makeFallback(locale) {
			const dict = DICT[locale === "en" ? "en" : "zh"];
			return (key, vars) => (dict[key] ?? DICT.zh[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => String(vars?.[k] ?? ""));
		}
		const CLOSED = {
			open: false,
			status: "ready",
			original: "",
			enhanced: "",
			error: "",
			model: "",
			truncated: false
		};
		const s = {
			wrap: {
				position: "relative",
				display: "inline-flex",
				alignItems: "center"
			},
			trigger: {
				display: "inline-flex",
				alignItems: "center",
				gap: 5,
				height: 28,
				padding: "0 9px",
				borderRadius: 999,
				border: "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.28))",
				background: "transparent",
				color: "inherit",
				cursor: "pointer",
				fontSize: 12,
				lineHeight: 1,
				fontFamily: "inherit",
				whiteSpace: "nowrap"
			},
			triggerBusy: {
				opacity: .68,
				cursor: "progress"
			},
			panel: {
				position: "absolute",
				left: 0,
				bottom: "calc(100% + 10px)",
				zIndex: 1e4,
				width: 680,
				maxHeight: "70vh",
				display: "flex",
				flexDirection: "column",
				boxSizing: "border-box",
				overflow: "hidden",
				textAlign: "left",
				background: "var(--dsw-specific-input-major, #fff)",
				color: "inherit",
				border: "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.28))",
				borderRadius: "var(--dsw-radius-panel, 10px)",
				boxShadow: "var(--dsw-elevation-soft, 0 10px 36px rgba(0,0,0,.22))",
				fontFamily: "inherit",
				fontSize: 14,
				lineHeight: 1.55
			},
			head: {
				display: "flex",
				alignItems: "center",
				gap: 8,
				padding: "10px 12px",
				borderBottom: "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.18))"
			},
			title: {
				fontWeight: 600,
				fontSize: 13,
				flex: 1
			},
			badge: {
				fontFamily: "var(--ds-font-family-code, ui-monospace, monospace)",
				fontSize: 11,
				opacity: .65
			},
			body: {
				padding: "10px 12px",
				overflowY: "auto",
				flex: "1 1 auto",
				minHeight: 0
			},
			textarea: {
				boxSizing: "border-box",
				width: "100%",
				minHeight: 160,
				maxHeight: "46vh",
				resize: "vertical",
				padding: 10,
				borderRadius: 8,
				fontFamily: "inherit",
				fontSize: 14,
				lineHeight: 1.6,
				color: "inherit",
				background: "var(--dsw-alias-bg-base, transparent)",
				border: "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.28))",
				outline: "none"
			},
			meta: {
				marginTop: 8,
				fontSize: 11,
				opacity: .65
			},
			warning: {
				marginTop: 6,
				color: "#b7791f",
				fontSize: 12
			},
			error: {
				color: "#e5484d",
				fontSize: 12
			},
			foot: {
				display: "flex",
				flexWrap: "wrap",
				alignItems: "center",
				gap: 8,
				padding: "10px 12px",
				borderTop: "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.18))"
			},
			btn: {
				padding: "6px 11px",
				borderRadius: 7,
				cursor: "pointer",
				fontSize: 12,
				border: "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.28))",
				background: "transparent",
				color: "inherit",
				fontFamily: "inherit"
			},
			primary: {
				background: "var(--dsw-alias-state-business-primary, #2563eb)",
				color: "#fff",
				borderColor: "transparent"
			},
			loading: {
				fontSize: 11,
				opacity: .7
			},
			panelDown: {
				top: "calc(100% + 10px)",
				bottom: "auto"
			}
		};
		function Sparkle() {
			return react.createElement("svg", {
				width: 13,
				height: 13,
				viewBox: "0 0 16 16",
				"aria-hidden": true
			}, react.createElement("path", {
				d: "M8 1.5 9.4 5.6 13.5 7 9.4 8.4 8 12.5 6.6 8.4 2.5 7 6.6 5.6Z",
				fill: "currentColor"
			}), react.createElement("path", {
				d: "M12.5 10.5 13 12l1.5.5L13 13l-.5 1.5L12 13l-1.5-.5L12 12Z",
				fill: "currentColor"
			}));
		}
		/**
		* 轻量提示气泡：挂到 document.body 并用 fixed 定位。
		* 输入框卡片带 overflow 裁剪，行内绝对定位的气泡会被切掉，所以必须脱离卡片。
		*/
		function toast(anchor, lift, text) {
			const el = document.createElement("div");
			el.setAttribute("role", "status");
			el.textContent = text;
			Object.assign(el.style, {
				position: "fixed",
				zIndex: "10001",
				padding: "6px 10px",
				borderRadius: "8px",
				font: "12px/1.45 inherit",
				whiteSpace: "normal",
				textAlign: "left",
				maxWidth: "calc(100vw - 16px)",
				background: "var(--dsw-specific-input-major, #fff)",
				color: "var(--dsw-alias-label-primary, currentColor)",
				border: "1px solid var(--dsw-alias-border-l2, rgba(128,128,128,.32))",
				boxShadow: "var(--dsw-elevation-soft, 0 8px 24px rgba(0,0,0,.18))",
				pointerEvents: "none",
				opacity: "0",
				transition: "opacity .16s ease"
			});
			document.body.appendChild(el);
			const r = anchor.getBoundingClientRect();
			const above = (lift ?? anchor).getBoundingClientRect();
			const top = Math.max(8, above.top - el.offsetHeight - 8);
			const left = Math.min(Math.max(8, r.left + r.width / 2 - el.offsetWidth / 2), window.innerWidth - el.offsetWidth - 8);
			el.style.top = `${Math.round(top)}px`;
			el.style.left = `${Math.round(left)}px`;
			requestAnimationFrame(() => {
				el.style.opacity = "1";
			});
			window.setTimeout(() => {
				el.style.opacity = "0";
				window.setTimeout(() => el.remove(), 200);
			}, 2400);
		}
		/** 把焦点送回输入框（替换草稿后继续编辑）。 */
		function focusComposer(from) {
			const editor = (from?.closest("[data-composer-card]") ?? document.querySelector("[data-composer-card]"))?.querySelector("[contenteditable=\"true\"]");
			if (!editor) return;
			editor.focus();
			const range = document.createRange();
			range.selectNodeContents(editor);
			range.collapse(false);
			const selection = window.getSelection();
			selection?.removeAllRanges();
			selection?.addRange(range);
		}
		function PromptEnhancer({ useInput, inputActions, sessionId, t }) {
			const tr = react.useMemo(() => t ?? makeFallback("zh"), [t]);
			const draft = String(useInput((state) => state.draft) ?? "");
			const phase = String(useInput((state) => state.phase) ?? "plain");
			const [view, setView] = react.useState(CLOSED);
			const controller = react.useRef(null);
			const mounted = react.useRef(true);
			const wrapRef = react.useRef(null);
			const triggerRef = react.useRef(null);
			const [box, setBox] = react.useState(null);
			const returnFocusRef = react.useRef(null);
			react.useLayoutEffect(() => {
				if (!view.open) {
					setBox(null);
					return;
				}
				const wrap = wrapRef.current;
				if (!wrap) return;
				const card = wrap.closest("[data-composer-card]") ?? wrap;
				const measure = () => {
					const w = wrap.getBoundingClientRect();
					const c = card.getBoundingClientRect();
					const viewportW = window.innerWidth;
					const width = Math.min(680, viewportW - 32);
					const centered = c.left + c.width / 2 - width / 2;
					const dx = Math.min(Math.max(centered - w.left, 12 - w.left), viewportW - 12 - width - w.left);
					const lift = Math.round(w.top - c.top) + 10;
					const above = c.top - 24;
					const below = window.innerHeight - c.bottom - 24;
					const placement = above >= 240 || above >= below ? "up" : "down";
					const room = placement === "up" ? above : below;
					const maxHeight = Math.max(120, Math.min(window.innerHeight * .7, room));
					setBox({
						dx: Math.round(dx),
						lift,
						width: Math.round(width),
						maxHeight: Math.round(maxHeight),
						placement
					});
				};
				measure();
				const observer = new ResizeObserver(measure);
				observer.observe(card);
				window.addEventListener("resize", measure);
				return () => {
					observer.disconnect();
					window.removeEventListener("resize", measure);
				};
			}, [view.open]);
			react.useEffect(() => {
				mounted.current = true;
				return () => {
					mounted.current = false;
					controller.current?.abort();
				};
			}, []);
			const update = (patch) => {
				if (mounted.current) setView((prev) => ({
					...prev,
					...patch
				}));
			};
			const run = react.useCallback(async (text) => {
				if (!view.open) returnFocusRef.current = document.activeElement;
				controller.current?.abort();
				const active = new AbortController();
				controller.current = active;
				update({
					open: true,
					status: "loading",
					original: text,
					enhanced: "",
					error: "",
					model: "",
					truncated: false
				});
				try {
					const response = await (globalThis.__DSH_TRANSPORT__?.fetch ?? fetch)(new URL(ROUTE, document.baseURI).toString(), {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify(sessionId === void 0 || sessionId === "" ? { text } : {
							text,
							sessionId
						}),
						signal: active.signal
					});
					const data = await response.json();
					if (!response.ok) throw new Error(data?.error?.message ?? tr("errHttp", { status: response.status }));
					if (typeof data.enhanced !== "string" || data.enhanced.trim() === "") throw new Error(tr("errEmpty"));
					update({
						status: "ready",
						enhanced: data.enhanced,
						model: data.model ? `${data.model.provider} / ${data.model.model}` : "",
						truncated: data.truncated === true
					});
				} catch (error) {
					if (active.signal.aborted) return;
					const message = error instanceof Error ? error.message : String(error);
					update({
						status: "error",
						error: tr("errPrefix", { message })
					});
				}
			}, [
				sessionId,
				view.open,
				tr
			]);
			const close = () => {
				controller.current?.abort();
				setView(CLOSED);
				const target = returnFocusRef.current;
				returnFocusRef.current = null;
				if (target && document.contains(target)) target.focus();
			};
			const applyToDraft = (send) => {
				const text = view.enhanced.trim();
				if (text === "") return;
				const anchor = wrapRef.current;
				inputActions.setDraft(text);
				setView(CLOSED);
				if (send) inputActions.submit();
				else window.setTimeout(() => focusComposer(anchor), 0);
			};
			const busy = phase !== "plain";
			const loading = view.open && view.status === "loading";
			const disabled = busy || loading;
			const title = busy ? tr("titleBusy") : loading ? tr("titleLoading") : draft.trim() === "" ? tr("titleEmpty") : tr("titleReady");
			react.useEffect(() => {
				if (!view.open) return;
				const onKeyDown = (event) => {
					const target = event.target;
					if (!(target !== null && wrapRef.current !== null && wrapRef.current.contains(target))) return;
					if (event.key === "Escape") {
						event.preventDefault();
						event.stopPropagation();
						close();
						return;
					}
					if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && view.status === "ready") {
						event.preventDefault();
						event.stopPropagation();
						const text = view.enhanced.trim();
						if (text === "") return;
						inputActions.setDraft(text);
						setView(CLOSED);
						inputActions.submit();
					}
				};
				document.addEventListener("keydown", onKeyDown, true);
				return () => document.removeEventListener("keydown", onKeyDown, true);
			}, [
				view.open,
				view.status,
				view.enhanced,
				inputActions
			]);
			const onClick = () => {
				const text = draft.trim();
				if (text === "") {
					const card = wrapRef.current?.closest("[data-composer-card]");
					if (triggerRef.current) toast(triggerRef.current, card, tr("toastEmpty"));
					focusComposer(wrapRef.current);
					return;
				}
				run(text);
			};
			return react.createElement("div", {
				style: s.wrap,
				ref: wrapRef
			}, react.createElement("button", {
				ref: triggerRef,
				type: "button",
				style: {
					...s.trigger,
					...disabled ? s.triggerBusy : {}
				},
				disabled,
				title,
				"aria-label": tr("triggerAria"),
				"aria-busy": loading,
				onMouseDown: (e) => e.stopPropagation(),
				onClick
			}, react.createElement(Sparkle), loading ? tr("triggerBusy") : tr("trigger")), view.open && react.createElement("div", {
				style: box === null ? {
					...s.panel,
					visibility: "hidden"
				} : {
					...s.panel,
					left: box.dx,
					...box.placement === "down" ? s.panelDown : { bottom: `calc(100% + ${box.lift}px)` },
					width: box.width,
					maxHeight: box.maxHeight
				},
				role: "dialog",
				"aria-label": tr("panelAria"),
				onMouseDown: (e) => e.stopPropagation(),
				onClick: (e) => e.stopPropagation()
			}, react.createElement("div", { style: s.head }, react.createElement("span", { style: s.title }, tr("headTitle")), loading && react.createElement("span", { style: s.loading }, tr("headLoading")), view.model !== "" && react.createElement("span", { style: s.badge }, view.model)), react.createElement("div", { style: s.body }, view.status === "loading" && react.createElement("div", { style: s.meta }, tr("bodyLoading")), view.status === "error" && react.createElement("div", {
				style: s.error,
				role: "alert"
			}, view.error), view.status === "ready" && react.createElement(react.Fragment, null, react.createElement("textarea", {
				style: s.textarea,
				value: view.enhanced,
				"aria-label": tr("textareaAria"),
				autoFocus: true,
				onChange: (e) => update({ enhanced: e.target.value })
			}), react.createElement("div", { style: s.meta }, tr("meta", {
				a: view.original.length,
				b: view.enhanced.length
			})), view.truncated && react.createElement("div", {
				style: s.warning,
				role: "status"
			}, tr("warning")))), react.createElement("div", { style: s.foot }, react.createElement("button", {
				type: "button",
				style: {
					...s.btn,
					...s.primary
				},
				disabled: view.status !== "ready" || view.enhanced.trim() === "",
				onClick: () => applyToDraft(true)
			}, tr("send")), react.createElement("button", {
				type: "button",
				style: s.btn,
				disabled: view.status !== "ready" || view.enhanced.trim() === "",
				onClick: () => applyToDraft(false)
			}, tr("replace")), react.createElement("button", {
				type: "button",
				style: s.btn,
				disabled: view.status === "loading",
				onClick: () => {
					run(view.original);
				}
			}, view.status === "error" ? tr("retry") : tr("regenerate")), react.createElement("button", {
				type: "button",
				style: s.btn,
				onClick: close
			}, tr("cancel")))));
		}
		const inject = ["slots", "locale"];
		function apply(ctx) {
			const host = ctx;
			if (host.locale?.register) {
				ctx.effect(() => host.locale.register(NS, "zh", DICT.zh));
				ctx.effect(() => host.locale.register(NS, "en", DICT.en));
			}
			host.slots.inject("conversation.input.right", () => host.slots.register({
				name: "conversation.input.right",
				id: "dsh-prompt-enhancer",
				order: 50,
				locale: NS
			}, PromptEnhancer));
		}
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
