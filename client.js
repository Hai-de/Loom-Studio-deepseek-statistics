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
	reasoningTokens: 0,
	costReportedRequests: 0,
	estimatedCostCnyNanos: 0,
	estimatedCostUsdNanos: 0
}, u = (e) => e.toLocaleString("zh-CN"), d = (e) => {
	let t = e?.balances.map((e) => e.currency.toUpperCase()) ?? [];
	return t.includes("USD") && !t.includes("CNY") ? "USD" : "CNY";
}, f = (e, t) => t === "USD" ? e.estimatedCostUsdNanos : e.estimatedCostCnyNanos, p = (e, t) => {
	let n = e / 1e9;
	return new Intl.NumberFormat("zh-CN", {
		style: "currency",
		currency: t,
		minimumFractionDigits: 2,
		maximumFractionDigits: n !== 0 && Math.abs(n) < .01 ? 6 : 2
	}).format(n);
}, m = (e) => e >= 1e6 ? `${(e / 1e6).toFixed(2)}M` : e >= 1e3 ? `${(e / 1e3).toFixed(1)}k` : u(e), h = (e, t) => t > 0 ? `${(e / t * 100).toFixed(2)}%` : "—", g = (e) => e ? new Date(e).toLocaleString() : "—";
function _(e, t) {
	let n = e instanceof Error ? e.message : String(e);
	return /RPC method not found/i.test(n) ? t === "snapshot" ? "DeepSeek 统计服务尚未启动或尚未完成加载。请确认扩展中心里的 server 模块已启用，稍等片刻后重试。" : "DeepSeek 余额服务尚未启动或尚未完成加载。请确认扩展中心里的 server 模块已启用，稍等片刻后重试。" : /not allowed to subscribe|events\.subscribe.*usage/i.test(n) ? "DeepSeek 统计服务缺少 usage 事件订阅权限。请在扩展中心勾选 server: events.subscribe: usage 并重载模块。" : /not allowed to read Provider Profiles|Provider Profile metadata is not available/i.test(n) ? "扩展缺少读取 Provider Profile 的权限，请重新启用并确认模块权限。" : /not allowed to request Provider endpoints|Provider endpoint requests are not available/i.test(n) ? "扩展缺少发起 Provider 账户查询的权限，请重新启用并确认模块权限。" : /unsupported_endpoint|Provider requests must stay on the configured HTTPS origin|Provider has no API base URL|request path or API base URL is invalid/i.test(n) ? "该 Provider Profile 的 API 地址不支持账户查询。" : /credential is not configured|credential field is missing|credential_missing/i.test(n) ? "该 DeepSeek Provider Profile 尚未配置有效的 API Key。" : /timed out|timeout/i.test(n) ? t === "balance" ? "DeepSeek 余额查询超时，请检查网络或代理设置。" : "DeepSeek 统计读取超时，请稍后重试。" : /request failed \(401\)|request failed \(403\)/i.test(n) ? "DeepSeek 余额查询被拒绝：API Key 无效或没有查询权限。" : /request failed \(404\)/i.test(n) ? "当前 DeepSeek 账户地址不支持余额接口。" : /request failed \(429\)/i.test(n) ? "DeepSeek 余额查询过于频繁，请稍后再试。" : /request failed/i.test(n) ? "DeepSeek 余额查询失败，请检查网络、代理和账户状态。" : /Provider response exceeds the size limit|Provider response could not be read|invalid response|invalid shape|missing required fields|余额数据/i.test(n) ? "DeepSeek 返回了无法识别的余额数据，请稍后重试。" : /Provider request requires a Profile ID and path|Provider endpoint request requires/i.test(n) ? "余额查询请求参数不完整，请重新选择 DeepSeek Provider Profile。" : n || "发生未知错误，请稍后重试。";
}
function v({ call: a, signal: v }) {
	let [b, S] = i(30), [C, w] = i(), [T, E] = i(), [D, O] = i(), [k, A] = i(!0), [j, M] = i(), [N, P] = i(!1), [F, I] = i(), L = r(0), R = e(async (e, t = b) => {
		let n = ++L.current;
		A(!0), M(void 0);
		try {
			let r = await a("snapshot", {
				days: t,
				...e ? { providerProfileId: e } : {}
			});
			if (v.aborted || n !== L.current) return;
			w(r), E(r.selectedProfileId), r.selectedProfileId || O(void 0);
		} catch (e) {
			if (v.aborted || n !== L.current) return;
			M(_(e, "snapshot"));
		} finally {
			!v.aborted && n === L.current && A(!1);
		}
	}, [
		a,
		b,
		v
	]), z = e(async (e) => {
		if (!e) {
			O(void 0);
			return;
		}
		P(!0), I(void 0);
		try {
			let t = await a("balance", { providerProfileId: e });
			v.aborted || O(t);
		} catch (e) {
			v.aborted || (O(void 0), I(_(e, "balance")));
		} finally {
			v.aborted || P(!1);
		}
	}, [a, v]);
	t(() => {
		R();
	}, [R]), t(() => {
		z(T);
	}, [z, T]), t(() => {
		if (v.aborted) return;
		let e = window.setInterval(() => {
			document.visibilityState === "visible" && R(T);
		}, 3e4);
		return () => window.clearInterval(e);
	}, [
		R,
		T,
		v
	]);
	let B = C?.profiles.find((e) => e.id === T), V = C?.totals ?? l, H = C?.projectTotals ?? V, U = d(D), W = C?.days.find((e) => e.date === C.today), G = h(V.cacheHitTokens, V.cacheInputTokens), K = V.cacheReportedRequests > 0 ? `${(V.cacheHitRequests / V.cacheReportedRequests * 100).toFixed(0)}%` : "—", q = Math.max(0, V.usageReportedRequests - V.costReportedRequests), J = Math.max(0, H.usageReportedRequests - H.costReportedRequests), Y = n(() => Math.max(1, ...(C?.days ?? []).map((e) => e.cacheInputTokens)), [C?.days]), X = n(() => [...C?.days ?? []].reverse(), [C?.days]);
	function Z(e) {
		S(e);
	}
	return k && !C ? /* @__PURE__ */ s("div", {
		className: "ds-state",
		role: "status",
		children: "正在读取 DeepSeek 统计…"
	}) : j && !C ? /* @__PURE__ */ c("div", {
		className: "ds-state ds-error",
		role: "alert",
		children: [
			/* @__PURE__ */ s("strong", { children: "统计读取失败" }),
			/* @__PURE__ */ s("span", { children: j }),
			/* @__PURE__ */ s("button", {
				type: "button",
				onClick: () => void R(T),
				children: "重试"
			})
		]
	}) : C?.profiles.length ? /* @__PURE__ */ c("div", {
		className: "ds-page",
		children: [
			/* @__PURE__ */ s("style", { children: x }),
			/* @__PURE__ */ c("header", {
				className: "ds-header",
				children: [/* @__PURE__ */ c("div", { children: [
					/* @__PURE__ */ s("span", {
						className: "ds-eyebrow",
						children: "DEEPSEEK · OFFICIAL API"
					}),
					/* @__PURE__ */ s("h2", { children: "用量、费用与余额" }),
					/* @__PURE__ */ s("p", { children: "费用由本扩展按 DeepSeek 官方价格估算；宿主仅转发每次模型调用的 Token 用量。" })
				] }), /* @__PURE__ */ c("div", {
					className: "ds-actions",
					children: [
						/* @__PURE__ */ s("select", {
							"aria-label": "DeepSeek 账户",
							value: T ?? "",
							onChange: (e) => {
								let t = e.target.value;
								E(t), O(void 0), R(t, b);
							},
							children: C.profiles.map((e) => /* @__PURE__ */ s("option", {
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
								"data-active": b === e,
								onClick: () => Z(e),
								children: [e, " 天"]
							}, e))
						}),
						/* @__PURE__ */ c("button", {
							type: "button",
							className: "ds-refresh",
							disabled: k,
							onClick: () => {
								R(T), z(T);
							},
							children: [/* @__PURE__ */ s("span", {
								"aria-hidden": "true",
								children: "↻"
							}), k ? "刷新中" : "刷新"]
						})
					]
				})]
			}),
			C.usageSubscribed === !1 && /* @__PURE__ */ c("div", {
				className: "ds-warning",
				role: "status",
				children: [/* @__PURE__ */ s("strong", { children: "尚未获得 usage 事件权限" }), /* @__PURE__ */ s("span", { children: "当前 DeepSeek 调用不会写入统计。请在扩展中心勾选 server: events.subscribe: usage，然后重载 server 模块。" })]
			}),
			j && /* @__PURE__ */ s("div", {
				className: "ds-inline-error",
				role: "alert",
				children: j
			}),
			/* @__PURE__ */ c("section", {
				className: "ds-section",
				children: [
					/* @__PURE__ */ c("div", {
						className: "ds-section-heading",
						children: [/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("h3", { children: "账户余额" }), /* @__PURE__ */ c("p", { children: [
							B?.displayName,
							" · ",
							B?.baseUrl
						] })] }), /* @__PURE__ */ c("div", {
							className: "ds-section-actions",
							children: [/* @__PURE__ */ s("span", { children: D ? `更新于 ${g(D.checkedAt)}` : "" }), /* @__PURE__ */ s("button", {
								type: "button",
								disabled: N,
								onClick: () => void z(T),
								children: N ? "查询中…" : "刷新余额"
							})]
						})]
					}),
					F && /* @__PURE__ */ c("div", {
						className: "ds-inline-error",
						role: "alert",
						children: [/* @__PURE__ */ s("span", { children: F }), /* @__PURE__ */ s("button", {
							type: "button",
							disabled: N,
							onClick: () => void z(T),
							children: "重试"
						})]
					}),
					!D && !F && N && /* @__PURE__ */ s("div", {
						className: "ds-placeholder",
						children: "正在查询 DeepSeek 余额…"
					}),
					D && /* @__PURE__ */ c(o, { children: [/* @__PURE__ */ s("div", {
						className: "ds-balance-state",
						"data-available": D.available,
						children: D.available ? "账户可用" : "余额不足或账户不可用"
					}), /* @__PURE__ */ s("div", {
						className: "ds-balance-grid",
						children: D.balances.map((e) => /* @__PURE__ */ c("article", {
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
						children: /* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("h3", { children: "本项目 API 消费" }), /* @__PURE__ */ c("p", { children: [
							"当前项目中经此 DeepSeek 账户产生的调用 · 最近 ",
							b,
							" 天 · 币种 ",
							U
						] })] })
					}),
					/* @__PURE__ */ c("div", {
						className: "ds-metrics",
						children: [
							/* @__PURE__ */ s(y, {
								label: "项目累计",
								value: p(f(H, U), U),
								note: "本扩展启用后，当前项目和该账户的累计已计价调用"
							}),
							/* @__PURE__ */ s(y, {
								label: `最近 ${b} 天`,
								value: p(f(V, U), U),
								note: "所选统计范围内的估算消费"
							}),
							/* @__PURE__ */ s(y, {
								label: "今日",
								value: p(W ? f(W, U) : 0, U),
								note: "按调用完成时的价格与峰谷时段估算"
							}),
							/* @__PURE__ */ s(y, {
								label: "已计价调用",
								value: `${u(V.costReportedRequests)} / ${u(V.usageReportedRequests)}`,
								note: q ? `${u(q)} 次有 usage 的调用未计价` : "范围内全部 usage 均已计价"
							})
						]
					}),
					/* @__PURE__ */ c("p", {
						className: "ds-note",
						children: [
							"按 DeepSeek 官方 ",
							U === "CNY" ? "人民币" : "美元",
							"模型价，分别计算缓存命中输入、缓存未命中输入和输出 Token；峰谷时段按调用完成时的北京时间工作日划分，暂未扣除中国法定节假日。未知模型或缺少输入/输出 Token 的调用不计价，余额扣减以 DeepSeek 实际账单为准。"
						]
					}),
					J > 0 && /* @__PURE__ */ c("p", {
						className: "ds-note",
						children: [
							"项目累计中有 ",
							u(J),
							" 次已有 usage 记录但缺少可计价数据，这些调用未计入累计费用。"
						]
					})
				]
			}),
			/* @__PURE__ */ c("section", {
				className: "ds-section",
				children: [
					/* @__PURE__ */ s("div", {
						className: "ds-section-heading",
						children: /* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("h3", { children: "缓存命中" }), /* @__PURE__ */ c("p", { children: [
							"统计范围：最近 ",
							b,
							" 天 · 生成于 ",
							g(C.generatedAt)
						] })] })
					}),
					/* @__PURE__ */ c("div", {
						className: "ds-metrics",
						children: [
							/* @__PURE__ */ s(y, {
								label: "Token 命中率",
								value: G,
								note: `${m(V.cacheHitTokens)} / ${m(V.cacheInputTokens)} 可统计输入`
							}),
							/* @__PURE__ */ s(y, {
								label: "缓存命中",
								value: m(V.cacheHitTokens),
								note: "DeepSeek 上报的 cache hit tokens"
							}),
							/* @__PURE__ */ s(y, {
								label: "缓存未命中",
								value: m(V.cacheMissTokens),
								note: "按输入 Token 减去命中 Token 计算"
							}),
							/* @__PURE__ */ s(y, {
								label: "模型调用",
								value: u(V.requests),
								note: `${u(V.usageReportedRequests)} 次有 usage · ${u(V.failedRequests)} 次失败/取消`
							})
						]
					}),
					/* @__PURE__ */ c("div", {
						className: "ds-subgrid",
						children: [
							/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("span", { children: "输入 Token" }), /* @__PURE__ */ s("strong", { children: m(V.inputTokens) })] }),
							/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("span", { children: "输出 Token" }), /* @__PURE__ */ s("strong", { children: m(V.outputTokens) })] }),
							/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("span", { children: "总 Token" }), /* @__PURE__ */ s("strong", { children: m(V.totalTokens) })] }),
							/* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("span", { children: "有缓存上报的命中请求" }), /* @__PURE__ */ s("strong", { children: K })] })
						]
					}),
					V.usageReportedRequests > V.cacheReportedRequests && /* @__PURE__ */ c("p", {
						className: "ds-note",
						children: [
							"有 ",
							u(V.usageReportedRequests - V.cacheReportedRequests),
							" 次调用没有返回可同时比较的输入与缓存字段，未计入命中率。"
						]
					})
				]
			}),
			/* @__PURE__ */ c("section", {
				className: "ds-section",
				children: [/* @__PURE__ */ s("div", {
					className: "ds-section-heading",
					children: /* @__PURE__ */ c("div", { children: [/* @__PURE__ */ s("h3", { children: "每日用量与费用" }), /* @__PURE__ */ s("p", { children: "DeepSeek 缓存统计、费用估算与余额数据均保存在本扩展中。" })] })
				}), X.length ? /* @__PURE__ */ s("div", {
					className: "ds-table-wrap",
					children: /* @__PURE__ */ c("table", {
						className: "ds-table",
						children: [/* @__PURE__ */ s("thead", { children: /* @__PURE__ */ c("tr", { children: [
							/* @__PURE__ */ s("th", { children: "日期" }),
							/* @__PURE__ */ s("th", { children: "请求" }),
							/* @__PURE__ */ s("th", { children: "输入" }),
							/* @__PURE__ */ s("th", { children: "命中" }),
							/* @__PURE__ */ s("th", { children: "未命中" }),
							/* @__PURE__ */ s("th", { children: "命中率" }),
							/* @__PURE__ */ s("th", { children: "估算费用" })
						] }) }), /* @__PURE__ */ s("tbody", { children: X.map((e) => /* @__PURE__ */ c("tr", { children: [
							/* @__PURE__ */ c("td", { children: [/* @__PURE__ */ s("strong", { children: e.date }), /* @__PURE__ */ c("span", {
								className: "ds-bar",
								children: [/* @__PURE__ */ s("i", { style: { width: `${e.cacheHitTokens / Y * 100}%` } }), /* @__PURE__ */ s("b", { style: { width: `${e.cacheMissTokens / Y * 100}%` } })]
							})] }),
							/* @__PURE__ */ s("td", { children: u(e.requests) }),
							/* @__PURE__ */ s("td", { children: m(e.inputTokens) }),
							/* @__PURE__ */ s("td", { children: m(e.cacheHitTokens) }),
							/* @__PURE__ */ s("td", { children: m(e.cacheMissTokens) }),
							/* @__PURE__ */ s("td", { children: h(e.cacheHitTokens, e.cacheInputTokens) }),
							/* @__PURE__ */ c("td", {
								title: e.costReportedRequests < e.usageReportedRequests ? "部分 usage 调用未计价" : void 0,
								children: [e.costReportedRequests > 0 ? p(f(e, U), U) : "—", e.costReportedRequests < e.usageReportedRequests ? " *" : ""]
							})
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
function y({ label: e, value: t, note: n }) {
	return /* @__PURE__ */ c("div", {
		className: "ds-metric",
		children: [
			/* @__PURE__ */ s("span", { children: e }),
			/* @__PURE__ */ s("strong", { children: t }),
			/* @__PURE__ */ s("small", { children: n })
		]
	});
}
function b(e) {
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
		return r.render(/* @__PURE__ */ s(v, {
			call: t,
			signal: n.signal
		})), { dispose() {
			r.unmount();
		} };
	} });
}
var x = "\n:host { display:block; height:100%; min-height:0; color:var(--loom-color-text); }\n* { box-sizing:border-box; }\n.ds-page { height:100%; overflow:auto; padding:22px 24px 32px; font-size:13px; background:var(--loom-color-surface); }\n.ds-header { display:flex; align-items:flex-start; justify-content:space-between; gap:24px; padding-bottom:18px; border-bottom:1px solid var(--loom-color-divider); }\n.ds-eyebrow { color:var(--loom-color-accent); font-size:10px; letter-spacing:.12em; font-weight:600; }\n.ds-header h2 { margin:5px 0 6px; font-size:22px; line-height:1.2; }\n.ds-header p, .ds-section-heading p { margin:0; color:var(--loom-color-text-muted); font-size:12px; }\n.ds-actions { display:flex; align-items:center; flex-wrap:wrap; justify-content:flex-end; gap:8px; }\n.ds-actions select, .ds-actions button, .ds-section-actions button, .ds-state button { min-height:30px; border:1px solid var(--loom-color-border); border-radius:8px; background:var(--loom-color-surface-subtle); color:var(--loom-color-text); padding:0 10px; font:inherit; cursor:pointer; }\n.ds-actions select:focus-visible, .ds-actions button:focus-visible, .ds-section-actions button:focus-visible { outline:2px solid var(--loom-color-accent); outline-offset:2px; }\n.ds-range { display:flex; gap:2px; padding:2px; border:1px solid var(--loom-color-divider); border-radius:9px; }\n.ds-range button { border:0; background:transparent; min-height:24px; color:var(--loom-color-text-muted); }\n.ds-range button[data-active='true'] { background:var(--loom-color-surface-emphasis); color:var(--loom-color-text); }\n.ds-refresh { display:inline-flex; align-items:center; gap:6px; }\n.ds-section { margin-top:18px; padding:18px; border:1px solid var(--loom-color-divider); border-radius:12px; background:color-mix(in srgb, var(--loom-color-background) 28%, var(--loom-color-surface)); }\n.ds-section-heading { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; margin-bottom:14px; }\n.ds-section-heading h3 { margin:0 0 4px; font-size:15px; }\n.ds-section-actions { display:flex; align-items:center; gap:10px; color:var(--loom-color-text-subtle); font-size:11px; }\n.ds-section-actions button { color:var(--loom-color-text-muted); font-size:12px; }\n.ds-balance-state { display:inline-flex; align-items:center; padding:4px 8px; margin-bottom:12px; border-radius:99px; color:var(--loom-color-success); background:color-mix(in srgb, var(--loom-color-success) 12%, transparent); font-size:11px; }\n.ds-balance-state[data-available='false'] { color:var(--loom-color-danger); background:color-mix(in srgb, var(--loom-color-danger) 12%, transparent); }\n.ds-balance-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(210px,1fr)); gap:12px; }\n.ds-balance-card { padding:15px; border:1px solid var(--loom-color-divider); border-radius:10px; background:var(--loom-color-surface-subtle); }\n.ds-balance-card > span { color:var(--loom-color-text-muted); font-size:11px; }\n.ds-balance-card > strong { display:block; margin:5px 0 14px; font-size:26px; font-variant-numeric:tabular-nums; }\n.ds-balance-card dl { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:0; }\n.ds-balance-card dl div { display:flex; flex-direction:column; gap:3px; }\n.ds-balance-card dt { color:var(--loom-color-text-muted); font-size:10px; }\n.ds-balance-card dd { margin:0; font-size:12px; font-variant-numeric:tabular-nums; }\n.ds-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); border-block:1px solid var(--loom-color-divider); }\n.ds-metric { display:flex; flex-direction:column; gap:6px; padding:14px 16px; border-left:1px solid var(--loom-color-divider); min-width:0; }\n.ds-metric:first-child { border-left:0; padding-left:0; }\n.ds-metric span { color:var(--loom-color-text-muted); font-size:11px; }\n.ds-metric strong { font-size:22px; font-variant-numeric:tabular-nums; }\n.ds-metric small { color:var(--loom-color-text-subtle); font-size:10px; line-height:1.4; }\n.ds-subgrid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin-top:14px; }\n.ds-subgrid > div { display:flex; justify-content:space-between; gap:8px; padding:9px 10px; border-radius:8px; background:color-mix(in srgb, var(--loom-color-text) 4%, transparent); }\n.ds-subgrid span { color:var(--loom-color-text-muted); font-size:11px; }\n.ds-subgrid strong { font-size:12px; font-variant-numeric:tabular-nums; }\n.ds-note { margin:12px 0 0; color:var(--loom-color-text-muted); font-size:11px; }\n.ds-table-wrap { overflow:auto; }\n.ds-table { width:100%; border-collapse:collapse; font-variant-numeric:tabular-nums; }\n.ds-table th { padding:0 10px 8px; color:var(--loom-color-text-subtle); font-size:10px; font-weight:500; text-align:right; white-space:nowrap; }\n.ds-table th:first-child, .ds-table td:first-child { text-align:left; }\n.ds-table td { padding:10px; border-top:1px solid var(--loom-color-divider); text-align:right; font-size:12px; }\n.ds-table td:first-child { min-width:160px; }\n.ds-table td strong { display:block; margin-bottom:5px; font-size:11px; font-weight:500; }\n.ds-bar { display:flex; width:100%; height:3px; overflow:hidden; border-radius:2px; background:var(--loom-color-divider); }\n.ds-bar i { display:block; height:100%; background:var(--loom-color-success); }\n.ds-bar b { display:block; height:100%; background:var(--loom-color-warning); }\n.ds-placeholder, .ds-state { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; min-height:220px; padding:28px; color:var(--loom-color-text-muted); text-align:center; }\n.ds-state { height:100%; }\n.ds-state strong { color:var(--loom-color-text); font-size:15px; }\n.ds-state button { margin-top:6px; }\n.ds-error { color:var(--loom-color-danger); }\n.ds-inline-error { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:10px 0; padding:9px 11px; border-radius:8px; color:var(--loom-color-danger); background:color-mix(in srgb, var(--loom-color-danger) 9%, transparent); font-size:12px; }\n.ds-inline-error button { min-height:26px; border:1px solid currentColor; border-radius:6px; background:transparent; color:inherit; padding:0 9px; font:inherit; cursor:pointer; }\n.ds-warning { display:flex; flex-direction:column; gap:4px; margin:10px 0; padding:10px 12px; border:1px solid color-mix(in srgb, var(--loom-color-warning) 38%, transparent); border-radius:8px; color:var(--loom-color-warning); background:color-mix(in srgb, var(--loom-color-warning) 9%, transparent); font-size:12px; }\n.ds-warning span { color:var(--loom-color-text-muted); }\n@media (max-width:760px) {\n  .ds-page { padding:16px; }\n  .ds-header { flex-direction:column; gap:14px; }\n  .ds-actions { justify-content:flex-start; }\n  .ds-metrics, .ds-subgrid { grid-template-columns:repeat(2,minmax(0,1fr)); }\n  .ds-metric:nth-child(3) { border-left:0; padding-left:0; }\n}\n";
//#endregion
export { b as activate };
