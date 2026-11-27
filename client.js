import { useCallback as e, useEffect as t, useMemo as n, useRef as r, useState as i } from "react";
import { createRoot as a } from "react-dom/client";
import { Fragment as o, jsx as s, jsxs as c } from "react/jsx-runtime";
//#region ui/entry.tsx
var l = {
	requests: 0,
	completedRequests: 0,
	failedRequests: 0,
	usageReportedRequests: 0,
	cacheReportedRequests: 0,
	cacheHitRequests: 0,
	inputTokens: 0,
	outputTokens: 0,
	totalTokens: 0,
	cacheInputTokens: 0,
	cacheHitTokens: 0,
	cacheMissTokens: 0,
	reasoningTokens: 0
}, u = (e) => e.toLocaleString("zh-CN"), d = (e) => e >= 1e6 ? `${(e / 1e6).toFixed(2)}M` : e >= 1e3 ? `${(e / 1e3).toFixed(1)}k` : u(e), f = (e, t) => t > 0 ? `${(e / t * 100).toFixed(2)}%` : "—", p = (e) => e ? new Date(e).toLocaleString() : "—";
function m(e, t) {
	let n = e instanceof Error ? e.message : String(e);
	return /RPC method not found/i.test(n) ? t === "snapshot" ? "DeepSeek 统计服务尚未启动或尚未完成加载。请确认扩展中心里的 server 模块已启用，稍等片刻后重试。" : "DeepSeek 余额服务尚未启动或尚未完成加载。请确认扩展中心里的 server 模块已启用，稍等片刻后重试。" : /not allowed to subscribe|events\.subscribe.*usage/i.test(n) ? "DeepSeek 统计服务缺少 usage 事件订阅权限。请在扩展中心勾选 server: events.subscribe: usage 并重载模块。" : /not allowed to read Provider Profiles|Provider Profile metadata is not available/i.test(n) ? "扩展缺少读取 Provider Profile 的权限，请重新启用并确认模块权限。" : /not allowed to request Provider endpoints|Provider endpoint requests are not available/i.test(n) ? "扩展缺少发起 Provider 账户查询的权限，请重新启用并确认模块权限。" : /unsupported_endpoint|Provider requests must stay on the configured HTTPS origin|Provider has no API base URL|request path or API base URL is invalid/i.test(n) ? "该 Provider Profile 的 API 地址不支持账户查询。" : /credential is not configured|credential field is missing|credential_missing/i.test(n) ? "该 DeepSeek Provider Profile 尚未配置有效的 API Key。" : /timed out|timeout/i.test(n) ? t === "balance" ? "DeepSeek 余额查询超时，请检查网络或代理设置。" : "DeepSeek 统计读取超时，请稍后重试。" : /request failed \(401\)|request failed \(403\)/i.test(n) ? "DeepSeek 余额查询被拒绝：API Key 无效或没有查询权限。" : /request failed \(404\)/i.test(n) ? "当前 DeepSeek 账户地址不支持余额接口。" : /request failed \(429\)/i.test(n) ? "DeepSeek 余额查询过于频繁，请稍后再试。" : /request failed/i.test(n) ? "DeepSeek 余额查询失败，请检查网络、代理和账户状态。" : /Provider response exceeds the size limit|Provider response could not be read|invalid response|invalid shape|missing required fields|余额数据/i.test(n) ? "DeepSeek 返回了无法识别的余额数据，请稍后重试。" : /Provider request requires a Profile ID and path|Provider endpoint request requires/i.test(n) ? "余额查询请求参数不完整，请重新选择 DeepSeek Provider Profile。" : n || "发生未知错误，请稍后重试。";
}
function h({ call: a, signal: h }) {
	let [_, y] = i(30), [b, x] = i(), [S, C] = i(), [w, T] = i(), [E, D] = i(!0), [O, k] = i(), [A, j] = i(!1), [M, N] = i(), P = r(0), F = e(async (e, t = _) => {
		let n = ++P.current;
		D(!0), k(void 0);
		try {
			let r = await a("snapshot", {
				days: t,
				...e ? { providerProfileId: e } : {}
			});
			if (h.aborted || n !== P.current) return;
			x(r), C(r.selectedProfileId), r.selectedProfileId || T(void 0);
		} catch (e) {
			if (h.aborted || n !== P.current) return;
			k(m(e, "snapshot"));
		} finally {
			!h.aborted && n === P.current && D(!1);
		}
	}, [
		a,
		_,
		h
	]), I = e(async (e) => {
		if (!e) {
			T(void 0);
			return;
		}
		j(!0), N(void 0);
		try {
			let t = await a("balance", { providerProfileId: e });
			h.aborted || T(t);
		} catch (e) {
			h.aborted || (T(void 0), N(m(e, "balance")));
		} finally {
			h.aborted || j(!1);
		}
	}, [a, h]);
	t(() => {
		F();
	}, [F]), t(() => {
		I(S);
	}, [I, S]), t(() => {
		if (h.aborted) return;
		let e = window.setInterval(() => {
			document.visibilityState === "visible" && F(S);
		}, 3e4);
		return () => window.clearInterval(e);
	}, [
		F,
		S,
		h
	]);
	let L = b?.profiles.find((e) => e.id === S), R = b?.totals ?? l, z = f(R.cacheHitTokens, R.cacheInputTokens), B = R.cacheReportedRequests > 0 ? `${(R.cacheHitRequests / R.cacheReportedRequests * 100).toFixed(0)}%` : "—", V = n(() => Math.max(1, ...(b?.days ?? []).map((e) => e.cacheInputTokens)), [b?.days]), H = n(() => [...b?.days ?? []].reverse(), [b?.days]);
	function U(e) {
		y(e);
	}
	return E && !b ? /* @__PURE__ */ s("div", {
		className: "ds-state",
		role: "status",
		children: "正在读取 DeepSeek 统计…"
	}) : O && !b ? /* @__PURE__ */ c("div", {
		className: "ds-state ds-error",
		role: "alert",
		children: [
			/* @__PURE__ */ s("strong", { children: "统计读取失败" }),
			/* @__PURE__ */ s("span", { children: O }),
			/* @__PURE__ */ s("button", {
				type: "button",
				onClick: () => void F(S),
				children: "重试"
			})
		]
	}) : b?.profiles.length ? /* @__PURE__ */ c("div", {
		className: "ds-page",
		children: [
			/* @__PURE__ */ s("style", { children: v }),
			/* @__PURE__ */ c("header", {
				className: "ds-header",
				children: [/* @__PURE__ */ c("div", { children: [
					/* @__PURE__ */ s("span", {
						className: "ds-eyebrow",
						children: "DEEPSEEK · OFFICIAL API"
					}),
					/* @__PURE__ */ s("h2", { children: "上下文缓存与余额" }),
					/* @__PURE__ */ s("p", { children: "数据由本扩展保存；宿主仅转发每次模型调用的 Token 用量。" })
				] }), /* @__PURE__ */ c("div", {
					className: "ds-actions",
					children: [
						/* @__PURE__ */ s("select", {
							"aria-label": "DeepSeek 账户",
							value: S ?? "",
							onChange: (e) => {
								let t = e.target.value;
								C(t), T(void 0), F(t, _);
							},
							children: b.profiles.map((e) => /* @__PURE__ */ s("option", {
								value: e.id,
								children: e.displayName
							}, e.id))
						}),
						/* @__PURE__ */ s("div", {
							className: "ds-range",
							role: "group",
							"aria-label": "统计范围",
							children: [
								7,
								30,
								90
							].map((e) => /* @__PURE__ */ c("button", {
								type: "button",
								"data-active": _ === e,
								onClick: () => U(e),
								children: [e, " 天"]
							}, e))
						}),
						/* @__PURE__ */ c("button", {
							type: "button",
							className: "ds-refresh",
							disabled: E,
							onClick: () => {
								F(S), I(S);
							},
							children: [/* @__PURE__ */ s("span", {
								"aria-hidden": "true",
								children: "↻"
							}), E ? "刷新中" : "刷新"]
						})
					]
				})]
			}),
			b.usageSubscribed === !1 && /* @__PURE__ */ c("div", {
				className: "ds-warning",
				role: "status",
				children: [/* @__PURE__ */ s("strong", { children: "尚未获得 usage 事件权限" }), /* @__PURE__ */ s("span", { children: "当前 DeepSeek 调用不会写入统计。请在扩展中心勾选 server: events.subscribe: usage，然后重载 server 模块。" })]
			}),
			O && /* @__PURE__ */ s("div", {
				className: "ds-inline-error",
				role: "alert",
				children: O
			}),
			/* @__PURE__ */ c("section", {
				className: "ds-section",
				children: [
					/* @__PURE__ */ c("div", {
						className: "ds-section-heading",
						children: [/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("h3", { children: "账户余额" }), /* @__PURE__ */ c("p", { children: [
							L?.displayName,
							" · ",
							L?.baseUrl
						] })] }), /* @__PURE__ */ c("div", {
							className: "ds-section-actions",
							children: [/* @__PURE__ */ s("span", { children: w ? `更新于 ${p(w.checkedAt)}` : "" }), /* @__PURE__ */ s("button", {
								type: "button",
								disabled: A,
								onClick: () => void I(S),
								children: A ? "查询中…" : "刷新余额"
							})]
						})]
					}),
					M && /* @__PURE__ */ c("div", {
						className: "ds-inline-error",
						role: "alert",
						children: [/* @__PURE__ */ s("span", { children: M }), /* @__PURE__ */ s("button", {
							type: "button",
							disabled: A,
							onClick: () => void I(S),
							children: "重试"
						})]
					}),
					!w && !M && A && /* @__PURE__ */ s("div", {
						className: "ds-placeholder",
						children: "正在查询 DeepSeek 余额…"
					}),
					w && /* @__PURE__ */ c(o, { children: [/* @__PURE__ */ s("div", {
						className: "ds-balance-state",
						"data-available": w.available,
						children: w.available ? "账户可用" : "余额不足或账户不可用"
					}), /* @__PURE__ */ s("div", {
						className: "ds-balance-grid",
						children: w.balances.map((e) => /* @__PURE__ */ c("article", {
							className: "ds-balance-card",
							children: [
								/* @__PURE__ */ s("span", { children: e.currency }),
								/* @__PURE__ */ s("strong", { children: e.totalBalance }),
								/* @__PURE__ */ c("dl", { children: [/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("dt", { children: "赠送余额" }), /* @__PURE__ */ s("dd", { children: e.grantedBalance })] }), /* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("dt", { children: "充值余额" }), /* @__PURE__ */ s("dd", { children: e.toppedUpBalance })] })] })
							]
						}, e.currency))
					})] })
				]
			}),
			/* @__PURE__ */ c("section", {
				className: "ds-section",
				children: [
					/* @__PURE__ */ s("div", {
						className: "ds-section-heading",
						children: /* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("h3", { children: "缓存命中" }), /* @__PURE__ */ c("p", { children: [
							"统计范围：最近 ",
							_,
							" 天 · 生成于 ",
							p(b.generatedAt)
						] })] })
					}),
					/* @__PURE__ */ c("div", {
						className: "ds-metrics",
						children: [
							/* @__PURE__ */ s(g, {
								label: "Token 命中率",
								value: z,
								note: `${d(R.cacheHitTokens)} / ${d(R.cacheInputTokens)} 可统计输入`
							}),
							/* @__PURE__ */ s(g, {
								label: "缓存命中",
								value: d(R.cacheHitTokens),
								note: "DeepSeek 上报的 cache hit tokens"
							}),
							/* @__PURE__ */ s(g, {
								label: "缓存未命中",
								value: d(R.cacheMissTokens),
								note: "按输入 Token 减去命中 Token 计算"
							}),
							/* @__PURE__ */ s(g, {
								label: "模型调用",
								value: u(R.requests),
								note: `${u(R.usageReportedRequests)} 次有 usage · ${u(R.failedRequests)} 次失败/取消`
							})
						]
					}),
					/* @__PURE__ */ c("div", {
						className: "ds-subgrid",
						children: [
							/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("span", { children: "输入 Token" }), /* @__PURE__ */ s("strong", { children: d(R.inputTokens) })] }),
							/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("span", { children: "输出 Token" }), /* @__PURE__ */ s("strong", { children: d(R.outputTokens) })] }),
							/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("span", { children: "总 Token" }), /* @__PURE__ */ s("strong", { children: d(R.totalTokens) })] }),
							/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("span", { children: "有缓存上报的命中请求" }), /* @__PURE__ */ s("strong", { children: B })] })
						]
					}),
					R.usageReportedRequests > R.cacheReportedRequests && /* @__PURE__ */ c("p", {
						className: "ds-note",
						children: [
							"有 ",
							u(R.usageReportedRequests - R.cacheReportedRequests),
							" 次调用没有返回可同时比较的输入与缓存字段，未计入命中率。"
						]
					})
				]
			}),
			/* @__PURE__ */ c("section", {
				className: "ds-section",
				children: [/* @__PURE__ */ s("div", {
					className: "ds-section-heading",
					children: /* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("h3", { children: "每日用量" }), /* @__PURE__ */ s("p", { children: "DeepSeek 缓存统计与余额数据均保存在本扩展中。" })] })
				}), H.length ? /* @__PURE__ */ s("div", {
					className: "ds-table-wrap",
					children: /* @__PURE__ */ c("table", {
						className: "ds-table",
						children: [/* @__PURE__ */ s("thead", { children: /* @__PURE__ */ c("tr", { children: [
							/* @__PURE__ */ s("th", { children: "日期" }),
							/* @__PURE__ */ s("th", { children: "请求" }),
							/* @__PURE__ */ s("th", { children: "输入" }),
							/* @__PURE__ */ s("th", { children: "命中" }),
							/* @__PURE__ */ s("th", { children: "未命中" }),
							/* @__PURE__ */ s("th", { children: "命中率" })
						] }) }), /* @__PURE__ */ s("tbody", { children: H.map((e) => /* @__PURE__ */ c("tr", { children: [
							/* @__PURE__ */ c("td", { children: [/* @__PURE__ */ s("strong", { children: e.date }), /* @__PURE__ */ c("span", {
								className: "ds-bar",
								children: [/* @__PURE__ */ s("i", { style: { width: `${e.cacheHitTokens / V * 100}%` } }), /* @__PURE__ */ s("b", { style: { width: `${e.cacheMissTokens / V * 100}%` } })]
							})] }),
							/* @__PURE__ */ s("td", { children: u(e.requests) }),
							/* @__PURE__ */ s("td", { children: d(e.inputTokens) }),
							/* @__PURE__ */ s("td", { children: d(e.cacheHitTokens) }),
							/* @__PURE__ */ s("td", { children: d(e.cacheMissTokens) }),
							/* @__PURE__ */ s("td", { children: f(e.cacheHitTokens, e.cacheInputTokens) })
						] }, e.date)) })]
					})
				}) : /* @__PURE__ */ s("div", {
					className: "ds-placeholder",
					children: "这个时间范围还没有 DeepSeek 调用。启用扩展后产生的新调用会按天聚合到这里。"
				})]
			})
		]
	}) : /* @__PURE__ */ c("div", {
		className: "ds-state",
		children: [/* @__PURE__ */ s("strong", { children: "还没有官方 DeepSeek 账户" }), /* @__PURE__ */ s("span", { children: "请先在模型设置中添加 Base URL 为 https://api.deepseek.com 的 Provider Profile。" })]
	});
}
function g({ label: e, value: t, note: n }) {
	return /* @__PURE__ */ c("div", {
		className: "ds-metric",
		children: [
			/* @__PURE__ */ s("span", { children: e }),
			/* @__PURE__ */ s("strong", { children: t }),
			/* @__PURE__ */ s("small", { children: n })
		]
	});
}
function _(e) {
	let t = (t, n) => e.rpc.call(`official.deepseek-statistics.${t}`, n);
	e.renderers.register({
		id: "statistics",
		name: "DeepSeek 统计",
		surface: "statistics.page",
		instanceScope: "workspace",
		adapter: "shadow"
	}, { mount(e, n) {
		e.style.height = "100%", e.style.minHeight = "0";
		let r = a(e);
		return r.render(/* @__PURE__ */ s(h, {
			call: t,
			signal: n.signal
		})), { dispose() {
			r.unmount();
		} };
	} });
}
var v = "\n:host { display:block; height:100%; min-height:0; color:var(--loom-color-text); }\n* { box-sizing:border-box; }\n.ds-page { height:100%; overflow:auto; padding:22px 24px 32px; font-size:13px; background:var(--loom-color-surface); }\n.ds-header { display:flex; align-items:flex-start; justify-content:space-between; gap:24px; padding-bottom:18px; border-bottom:1px solid var(--loom-color-divider); }\n.ds-eyebrow { color:var(--loom-color-accent); font-size:10px; letter-spacing:.12em; font-weight:600; }\n.ds-header h2 { margin:5px 0 6px; font-size:22px; line-height:1.2; }\n.ds-header p, .ds-section-heading p { margin:0; color:var(--loom-color-text-muted); font-size:12px; }\n.ds-actions { display:flex; align-items:center; flex-wrap:wrap; justify-content:flex-end; gap:8px; }\n.ds-actions select, .ds-actions button, .ds-section-actions button, .ds-state button { min-height:30px; border:1px solid var(--loom-color-border); border-radius:8px; background:var(--loom-color-surface-subtle); color:var(--loom-color-text); padding:0 10px; font:inherit; cursor:pointer; }\n.ds-actions select:focus-visible, .ds-actions button:focus-visible, .ds-section-actions button:focus-visible { outline:2px solid var(--loom-color-accent); outline-offset:2px; }\n.ds-range { display:flex; gap:2px; padding:2px; border:1px solid var(--loom-color-divider); border-radius:9px; }\n.ds-range button { border:0; background:transparent; min-height:24px; color:var(--loom-color-text-muted); }\n.ds-range button[data-active='true'] { background:var(--loom-color-surface-emphasis); color:var(--loom-color-text); }\n.ds-refresh { display:inline-flex; align-items:center; gap:6px; }\n.ds-section { margin-top:18px; padding:18px; border:1px solid var(--loom-color-divider); border-radius:12px; background:color-mix(in srgb, var(--loom-color-background) 28%, var(--loom-color-surface)); }\n.ds-section-heading { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; margin-bottom:14px; }\n.ds-section-heading h3 { margin:0 0 4px; font-size:15px; }\n.ds-section-actions { display:flex; align-items:center; gap:10px; color:var(--loom-color-text-subtle); font-size:11px; }\n.ds-section-actions button { color:var(--loom-color-text-muted); font-size:12px; }\n.ds-balance-state { display:inline-flex; align-items:center; padding:4px 8px; margin-bottom:12px; border-radius:99px; color:var(--loom-color-success); background:color-mix(in srgb, var(--loom-color-success) 12%, transparent); font-size:11px; }\n.ds-balance-state[data-available='false'] { color:var(--loom-color-danger); background:color-mix(in srgb, var(--loom-color-danger) 12%, transparent); }\n.ds-balance-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:12px; }\n.ds-balance-card { padding:15px; border:1px solid var(--loom-color-divider); border-radius:10px; background:var(--loom-color-surface-subtle); }\n.ds-balance-card > span { color:var(--loom-color-text-muted); font-size:11px; }\n.ds-balance-card > strong { display:block; margin:5px 0 14px; font-size:26px; font-variant-numeric:tabular-nums; }\n.ds-balance-card dl { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:0; }\n.ds-balance-card dl div { display:flex; flex-direction:column; gap:3px; }\n.ds-balance-card dt { color:var(--loom-color-text-muted); font-size:10px; }\n.ds-balance-card dd { margin:0; font-size:12px; font-variant-numeric:tabular-nums; }\n.ds-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); border-block:1px solid var(--loom-color-divider); }\n.ds-metric { display:flex; flex-direction:column; gap:6px; padding:14px 16px; border-left:1px solid var(--loom-color-divider); min-width:0; }\n.ds-metric:first-child { border-left:0; padding-left:0; }\n.ds-metric span { color:var(--loom-color-text-muted); font-size:11px; }\n.ds-metric strong { font-size:22px; font-variant-numeric:tabular-nums; }\n.ds-metric small { color:var(--loom-color-text-subtle); font-size:10px; line-height:1.4; }\n.ds-subgrid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin-top:14px; }\n.ds-subgrid > div { display:flex; justify-content:space-between; gap:8px; padding:9px 10px; border-radius:8px; background:color-mix(in srgb, var(--loom-color-text) 4%, transparent); }\n.ds-subgrid span { color:var(--loom-color-text-muted); font-size:11px; }\n.ds-subgrid strong { font-size:12px; font-variant-numeric:tabular-nums; }\n.ds-note { margin:12px 0 0; color:var(--loom-color-text-muted); font-size:11px; }\n.ds-table-wrap { overflow:auto; }\n.ds-table { width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums; }\n.ds-table th { padding:0 10px 8px; color:var(--loom-color-text-subtle); font-size:10px; font-weight:500; text-align:right; white-space:nowrap; }\n.ds-table th:first-child, .ds-table td:first-child { text-align:left; }\n.ds-table td { padding:10px; border-top:1px solid var(--loom-color-divider); text-align:right; font-size:12px; }\n.ds-table td:first-child { min-width:160px; }\n.ds-table td strong { display:block; margin-bottom:5px; font-size:11px; font-weight:500; }\n.ds-bar { display:flex; width:100%; height:3px; overflow:hidden; border-radius:2px; background:var(--loom-color-divider); }\n.ds-bar i { display:block; height:100%; background:var(--loom-color-success); }\n.ds-bar b { display:block; height:100%; background:var(--loom-color-warning); }\n.ds-placeholder, .ds-state { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; min-height:220px; padding:28px; color:var(--loom-color-text-muted); text-align:center; }\n.ds-state { height:100%; }\n.ds-state strong { color:var(--loom-color-text); font-size:15px; }\n.ds-state button { margin-top:6px; }\n.ds-error { color:var(--loom-color-danger); }\n.ds-inline-error { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:10px 0; padding:9px 11px; border-radius:8px; color:var(--loom-color-danger); background:color-mix(in srgb, var(--loom-color-danger) 9%, transparent); font-size:12px; }\n.ds-inline-error button { min-height:26px; border:1px solid currentColor; border-radius:6px; background:transparent; color:inherit; padding:0 9px; font:inherit; cursor:pointer; }\n.ds-warning { display:flex; flex-direction:column; gap:4px; margin:10px 0; padding:10px 12px; border:1px solid color-mix(in srgb, var(--loom-color-warning) 38%, transparent); border-radius:8px; color:var(--loom-color-warning); background:color-mix(in srgb, var(--loom-color-warning) 9%, transparent); font-size:12px; }\n.ds-warning span { color:var(--loom-color-text-muted); }\n@media (max-width:760px) {\n  .ds-page { padding:16px; }\n  .ds-header { flex-direction:column; gap:14px; }\n  .ds-actions { justify-content:flex-start; }\n  .ds-metrics, .ds-subgrid { grid-template-columns:repeat(2,minmax(0,1fr)); }\n  .ds-metric:nth-child(3) { border-left:0; padding-left:0; }\n}\n";
//#endregion
export { _ as activate };
