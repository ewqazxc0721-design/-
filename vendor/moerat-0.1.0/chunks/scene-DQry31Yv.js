import { A as e, C as t, D as n, E as r, F as i, H as a, J as o, K as s, L as c, M as l, O as u, P as d, Q as f, S as p, T as m, U as h, V as g, W as _, X as v, Y as y, Z as b, b as x, h as S, j as C, k as w, m as T, nt as E, ot as D, q as O, rt as k, tt as A, v as j, w as M, x as N, y as P, z as ee } from "./styles-GBgQeC-w.js";
// src/core/color.ts
var te = [
	0,
	0,
	0,
	0
], ne = /* @__PURE__ */ new Map(), re = 4096, F = /^rgba?\(\s*([-+\d.e]+%?)[\s,]+([-+\d.e]+%?)[\s,]+([-+\d.e]+%?)(?:\s*[,/]\s*([-+\d.e]+%?))?\s*\)$/i, ie = /^#([\da-f]{3,8})$/i, ae = /^color\(srgb\s+([-+\d.e]+%?)\s+([-+\d.e]+%?)\s+([-+\d.e]+%?)(?:\s*\/\s*([-+\d.e]+%?))?\s*\)$/i, oe = (e) => e <= 0 ? 0 : e >= 1 ? 1 : e, se = (e) => e.endsWith("%") ? Number.parseFloat(e) / 100 : Number.parseFloat(e) / 255, ce = (e) => e === void 0 ? 1 : e.endsWith("%") ? Number.parseFloat(e) / 100 : Number.parseFloat(e);
function le(e) {
	if (e.length !== 3 && e.length !== 4 && e.length !== 6 && e.length !== 8) return null;
	let t = e.length <= 4 ? [...e].map((e) => e + e).join("") : e, n = (e) => Number.parseInt(t.slice(e * 2, e * 2 + 2), 16) / 255;
	return [
		n(0),
		n(1),
		n(2),
		t.length === 8 ? n(3) : 1
	];
}
function ue(e) {
	return e.every(Number.isFinite) ? [
		oe(e[0]),
		oe(e[1]),
		oe(e[2]),
		oe(e[3])
	] : null;
}
function I(e) {
	if (e === "transparent" || e === "rgba(0, 0, 0, 0)") return te;
	let t = F.exec(e);
	if (t) return ue([
		se(t[1] ?? ""),
		se(t[2] ?? ""),
		se(t[3] ?? ""),
		ce(t[4])
	]);
	let n = ie.exec(e);
	if (n) return le(n[1] ?? "");
	let r = ae.exec(e);
	if (r) return ue([
		ce(r[1]),
		ce(r[2]),
		ce(r[3]),
		ce(r[4])
	]);
}
var L;
function R() {
	if (L !== void 0) return L;
	if (typeof OffscreenCanvas < "u") L = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: !0 });
	else if (typeof document < "u") {
		let e = document.createElement("canvas");
		e.width = 1, e.height = 1, L = e.getContext("2d", { willReadFrequently: !0 });
	} else L = null;
	return L;
}
function z(e) {
	let t = R();
	if (!t) return null;
	t.fillStyle = "#000", t.fillStyle = e;
	let n = t.fillStyle;
	if (t.fillStyle = "#fff", t.fillStyle = e, t.fillStyle !== n) return null;
	let r = typeof n == "string" ? I(n) : void 0;
	if (r !== void 0) return r;
	t.clearRect(0, 0, 1, 1), t.fillRect(0, 0, 1, 1);
	let [i = 0, a = 0, o = 0, s = 0] = t.getImageData(0, 0, 1, 1).data;
	return s === 0 ? te : [
		i / 255,
		a / 255,
		o / 255,
		s / 255
	];
}
function de(e) {
	let t = e.trim(), n = ne.get(t);
	if (n !== void 0) return n;
	let r = I(t), i = r === void 0 ? z(t) : r;
	return ne.size >= re && ne.clear(), ne.set(t, i), i;
}
function B(e) {
	let t = (e) => Math.round(oe(e) * 255);
	return `rgba(${t(e[0])}, ${t(e[1])}, ${t(e[2])}, ${oe(e[3])})`;
}
function et(e, t, n) {
	if (!e.includes("var(")) return e;
	let r = n ?? getComputedStyle(t), i = "", a = 0;
	for (; a < e.length;) {
		let n = e.indexOf("var(", a);
		if (n < 0) {
			i += e.slice(a);
			break;
		}
		i += e.slice(a, n);
		let o = 0, s = n + 3;
		for (; s < e.length; s += 1) if (e[s] === "(") o += 1;
		else if (e[s] === ")" && --o === 0) break;
		let c = e.slice(n + 4, s), l = c.indexOf(","), u = (l < 0 ? c : c.slice(0, l)).trim(), d = r.getPropertyValue(u).trim();
		i += d || (l < 0 ? "" : et(c.slice(l + 1).trim(), t, r)), a = s + 1;
	}
	return i;
}
function tt(e, t, n) {
	return de(et(e, t, n));
}
// src/core/adapt.ts
var V = [
	"luma",
	"contrast",
	"bright",
	"detail"
];
function nt(e) {
	if (!e || e[3] < .45) return null;
	let t = .2126 * e[0] + .7152 * e[1] + .0722 * e[2];
	return t < .52 ? "dark" : t > .78 ? "light" : null;
}
var rt = {
	light: [.34, .48],
	dark: [.46, .63]
}, it = .35, at = .25, ot = 1.5, st = .5, H = .29, ct = .55, lt = .06, ut = 1, dt = 88;
function en(e) {
	return {
		target: null,
		heard: null,
		shown: null,
		tone: e,
		mix: +(e === "dark"),
		labels: +(e === "dark"),
		pending: null,
		pendingFor: 0
	};
}
function tn(e) {
	return {
		luma: e.luma,
		contrast: e.contrast,
		bright: e.bright,
		detail: e.detail
	};
}
function nn(e, t, n) {
	if (e.tintTone) return e.tintTone;
	if (!t) return e.kind === "clear" ? rn(e.appearance, null) : e.appearance;
	if (e.kind === "clear") return rn(n, t);
	if (!e.flips) return e.appearance;
	let [r, i] = rt[e.appearance];
	return t.luma > i ? "light" : t.luma < r ? "dark" : n;
}
function rn(e, t) {
	if (!t) return e;
	let n = t.luma > .7 && t.contrast < .22, r = t.luma < .6 || t.contrast > .32;
	return e === "light" ? r ? "dark" : "light" : n ? "light" : "dark";
}
function an(e, t, n, r) {
	if (!n || nn(e, r, t) !== nn(e, n, t)) return !0;
	if (e.kind === "clear") {
		let e = U(n), t = U(r);
		return Math.abs(t.dim - e.dim) >= lt || Math.abs(t.frost - e.frost) >= ut;
	}
	return V.some((e) => Math.abs(r[e] - n[e]) > on);
}
var on = .03, sn = .45;
function cn(e, t, n) {
	let r = t.kind === "clear" ? sn : 1;
	if (!e.heard || r >= 1) return {
		...e,
		heard: n
	};
	let i = e.heard, a = { ...i };
	for (let e of V) a[e] = i[e] + (n[e] - i[e]) * r;
	return {
		...e,
		heard: a
	};
}
function ln(e, t, n) {
	return an(t, e.tone, e.target, n) ? {
		state: {
			...e,
			target: n
		},
		changed: !0
	} : {
		state: e,
		changed: !1
	};
}
function un(e) {
	let t = 0, n = {
		luma: 0,
		contrast: 0,
		bright: 0,
		detail: 0
	};
	for (let { levels: r, weight: i } of e) if (i > 0) {
		t += i;
		for (let e of V) n[e] += r[e] * i;
	}
	if (t <= 0) return null;
	for (let e of V) n[e] /= t;
	return n;
}
var dn = (e) => ir(.1, .4, e.detail);
function U(e) {
	let t = dn(e);
	return {
		dim: it * ir(.3, .75, Math.max(e.luma, 2 * e.bright)) + at * t * ir(.03, .2, e.bright),
		frost: 3 * t
	};
}
function er(e, t, n, r) {
	let i = Math.max(0, Math.min(n, .1)), a = e.target, o = e.shown, s = !1;
	if (a) {
		if (!o || r) o = a;
		else {
			let e = 1 - Math.exp(-i / (t.kind === "clear" ? ct : H)), n = o, r = { ...n };
			for (let t of V) r[t] = n[t] + (a[t] - n[t]) * e;
			V.some((e) => Math.abs(r[e] - a[e]) > .004) ? (o = r, s = !0) : o = a;
		}
	}
	let c = nn(t, a ?? o, e.tone), l = e.tone, u = null, d = 0;
	c !== e.tone && (d = (e.pending === c ? e.pendingFor : 0) + i, !e.shown || t.tintTone || d >= .35 ? (l = c, d = 0) : (u = c, s = !0));
	let f = +((t.kind === "clear" || !t.flips ? t.appearance : l) === "dark"), p = i / D, m = (e, t) => t > e ? Math.min(t, e + p) : Math.max(t, e - p), h = e.mix;
	r || !t.flips || !e.shown ? h = f : h !== f && (h = m(h, f)) !== f && (s = !0);
	let g = +(l === "dark"), _ = e.labels;
	return r || !e.shown ? _ = g : _ !== g && (_ = m(_, g)) !== g && (s = !0), o === e.shown && l === e.tone && h === e.mix && _ === e.labels && u === e.pending && d === e.pendingFor ? {
		state: e,
		moving: s
	} : {
		state: {
			...e,
			target: a,
			shown: o,
			tone: l,
			mix: h,
			labels: _,
			pending: u,
			pendingFor: d
		},
		moving: s
	};
}
function tr(e, t, n) {
	if (n <= 0) return e;
	if (n >= 1) return t;
	let r = n * n * (3 - 2 * n), i = (e, t) => e + (t - e) * r, a = e.shadow && t.shadow ? {
		x: i(e.shadow.x, t.shadow.x),
		y: i(e.shadow.y, t.shadow.y),
		blur: i(e.shadow.blur, t.shadow.blur),
		spread: i(e.shadow.spread, t.shadow.spread),
		color: [
			0,
			0,
			0,
			i(e.shadow.color[3], t.shadow.color[3])
		]
	} : r < .5 ? e.shadow : t.shadow;
	return {
		...r < .5 ? e : t,
		frost: i(e.frost, t.frost),
		bezel: i(e.bezel, t.bezel),
		pull: i(e.pull, t.pull),
		falloff: i(e.falloff, t.falloff),
		sharp: i(e.sharp, t.sharp),
		rimSharp: i(e.rimSharp, t.rimSharp),
		lift: i(e.lift, t.lift),
		gain: i(e.gain, t.gain),
		curve: i(e.curve, t.curve),
		saturation: i(e.saturation, t.saturation),
		shine: i(e.shine, t.shine),
		sheen: i(e.sheen, t.sheen),
		hairline: i(e.hairline, t.hairline),
		hairlineCap: i(e.hairlineCap, t.hairlineCap),
		dim: i(e.dim, t.dim),
		shadow: a
	};
}
function nr(e, t, n, r = +(n === "dark")) {
	if (!t) return e;
	let i = dn(t);
	if (e.kind === "clear") {
		let n = U(t), i = Math.max(e.frost, function(e) {
			return Math.round(e / 1.5) * 1.5;
		}(n.frost)), a = r * r * (3 - 2 * r);
		return rr({
			...e,
			frost: i,
			dim: n.dim * a
		});
	}
	let a = Math.round(i * 12) / 64, o = a === 0 ? e : {
		...e,
		lift: e.lift * (1 - a) + (1 - r) * a,
		gain: e.gain * (1 - a),
		curve: e.curve * (1 - a),
		saturation: e.saturation * (1 - a)
	}, s = o.shadow;
	if (!s) return rr(o);
	let c = t.luma * (1 - i) * (1 - ir(.1, .4, t.contrast)), l = (1 + ot * i) * (1 - st * ir(.6, .95, c));
	return rr({
		...o,
		shadow: {
			...s,
			color: [
				0,
				0,
				0,
				Math.min(1, s.color[3] * l)
			]
		}
	});
}
function rr(e) {
	let t = (e, t) => Math.round(e / t) * t, n = e.shadow;
	return {
		...e,
		dim: t(e.dim, 1 / 128),
		shadow: n ? {
			...n,
			color: [
				0,
				0,
				0,
				t(n.color[3], 1 / 128)
			]
		} : null
	};
}
function ir(e, t, n) {
	let r = Math.min(1, Math.max(0, (n - e) / (t - e)));
	return r * r * (3 - 2 * r);
}
// src/core/material.ts
var W = (e) => Math.min(1, Math.max(0, e)), G = (e, t, n) => e + (t - e) * n;
function ar(e, t) {
	return {
		bezel: Math.min(20, e * (t ? .36 : .25)),
		pull: Math.min(t ? 1.3 : 1, 120 / e),
		falloff: 0,
		dispersion: t ? .22 : 0
	};
}
var or = {
	light: {
		sharp: 0,
		rimSharp: 0
	},
	dark: {
		sharp: 0,
		rimSharp: 0
	}
}, sr = {
	light: {
		shine: .165,
		sheen: .099,
		hairline: .34,
		hairlineCap: .3
	},
	dark: {
		shine: .22,
		sheen: .0825,
		hairline: .34,
		hairlineCap: 0
	}
}, cr = {
	light: {
		frost: 10,
		lift: 128 / 255,
		gain: .55,
		curve: .06,
		saturation: 1.2
	},
	dark: {
		frost: 10,
		lift: 20 / 255,
		gain: .86,
		curve: .42,
		saturation: 1.3
	}
};
function lr(e) {
	var t;
	let { kind: n, appearance: r, tint: i } = e, a = r === "dark", o = Math.max(1, Math.min(e.width, e.height)), s = e.floating ? 1 : function(e) {
		return W((e - 64) / 96);
	}(o), c = sr[r], l = W(e.shadowLift ?? 0), u = e.floating ? ei(a) : l > 0 ? dr(ur(s), ei(a), l) : ur(s);
	if (n === "clear") return {
		kind: n,
		appearance: r,
		frost: e.floating ? 3 : 0,
		...ar(o, !0),
		sharp: 0,
		rimSharp: 0,
		lift: 0,
		gain: 1,
		curve: 0,
		saturation: 1,
		...c,
		tint: i,
		dim: 0,
		shadow: u
	};
	let d = (t = e.tintAmount) === "clear" ? 0 : t === "tinted" ? 1 : t === void 0 || t === "default" || !Number.isFinite(t) ? .5 : W(t), f = cr[r], p = d - .5, m = 1 - (a ? .3 : .5) * p;
	return {
		kind: n,
		appearance: r,
		frost: f.frost * (1 + .8 * p),
		...ar(o, !1),
		...or[r],
		lift: a ? f.lift : W(f.lift * (1 + .5 * p)),
		gain: f.gain * m,
		curve: f.curve * m,
		saturation: f.saturation * (1 - .4 * p),
		...c,
		shine: a ? .275 : .198,
		hairline: a ? .46 : .38,
		tint: i,
		dim: 0,
		shadow: u
	};
}
function ur(e) {
	let t = G(2.2, 12, e);
	return {
		x: 0,
		y: G(7, 8, e),
		blur: t * 2,
		spread: 0,
		color: [
			0,
			0,
			0,
			G(.012, .06, e)
		]
	};
}
function dr(e, t, n) {
	return {
		x: G(e.x, t.x, n),
		y: G(e.y, t.y, n),
		blur: G(e.blur, t.blur, n),
		spread: G(e.spread, t.spread, n),
		color: [
			0,
			0,
			0,
			G(e.color[3], t.color[3], n)
		]
	};
}
function ei(e) {
	return {
		x: 0,
		y: 8,
		blur: 48,
		spread: 0,
		color: [
			0,
			0,
			0,
			e ? .18 : .12
		]
	};
}
function ti(e, t = 0) {
	let n = 2, r = e.shadow;
	if (r && r.color[3] > 0) {
		let e = r.blur / 2;
		n = Math.max(n, 2.5 * e + Math.max(Math.abs(r.x), Math.abs(r.y)) + Math.max(0, r.spread));
	}
	if (t > 0) {
		let e = Math.min(1.5, Math.max(.25, t / 2 / 42));
		n = Math.max(n, 22.5 * e + 6 * e);
	}
	return Math.ceil(n);
}
var ni = (e) => !("animationName" in e || "transitionProperty" in e) && e.id !== "lg-glide" && e.id !== "lg-panel";
function ri(e, t) {
	let n = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Set(), i = [], a = /* @__PURE__ */ new WeakMap(), o = new AbortController(), s = {
		capture: !0,
		passive: !0,
		signal: o.signal
	}, c = -1e400, l = -1e400, u = !1, d = 0, f = (e) => !e.closest("[data-lg-ignore]") && (e.hasAttribute("data-lg-surface") || e.querySelector("[data-lg-surface]") !== null), p = (e, r) => {
		if (!(e instanceof Element) || !f(e)) return;
		let i = n.get(e);
		i || (i = /* @__PURE__ */ new Set(), n.set(e, i)), i.add(r), t();
	}, m = (e, r) => {
		if (!(e instanceof Element)) return;
		let i = n.get(e);
		i && (i.delete(r), i.size === 0 && n.delete(e), t());
	}, h = (e) => {
		r.delete(e) && t();
	}, g = () => {
		if (n.size > 0) for (let e of n.keys()) e.isConnected || n.delete(e);
		if (r.size > 0) for (let e of r) {
			let t = e.effect instanceof KeyframeEffect ? e.effect.target : null;
			e.playState === "running" && t?.isConnected || r.delete(e);
		}
		return n.size > 0 || r.size > 0;
	}, _ = () => {
		if (c = performance.now(), u = !1, i = [], typeof e.getAnimations != "function") return r.clear(), !1;
		let t = !1;
		for (let n of e.getAnimations()) {
			if (n.playState !== "running" || n.id === "lg-panel" || (ni(n) && i.push(n), r.has(n))) continue;
			let e = a.get(n);
			if (e === void 0) {
				let t = n.effect instanceof KeyframeEffect ? n.effect.target : null;
				if (e = t !== null && f(t), a.set(n, e), e) {
					let e = () => h(n);
					n.addEventListener("finish", e, { signal: o.signal }), n.addEventListener("cancel", e, { signal: o.signal }), n.addEventListener("remove", e, { signal: o.signal });
				}
			}
			e && (r.add(n), t = !0);
		}
		for (let e of r) {
			let t = e.effect instanceof KeyframeEffect ? e.effect.target : null;
			e.playState === "running" && t?.isConnected || r.delete(e);
		}
		return t;
	}, v = (e) => {
		let t = e && !u ? 250 : 16;
		return (u || performance.now() - c >= t) && _(), g();
	};
	e.addEventListener("transitionrun", (e) => p(e.target, `t:${e.propertyName}`), s), e.addEventListener("transitionend", (e) => m(e.target, `t:${e.propertyName}`), s), e.addEventListener("transitioncancel", (e) => m(e.target, `t:${e.propertyName}`), s), e.addEventListener("animationstart", (e) => p(e.target, `a:${e.animationName}`), s), e.addEventListener("animationend", (e) => m(e.target, `a:${e.animationName}`), s), e.addEventListener("animationcancel", (e) => m(e.target, `a:${e.animationName}`), s);
	let y = () => {
		u = !0, l = performance.now(), d ||= requestAnimationFrame(() => {
			d = 0, (u || c <= l) && _() && t();
		});
	};
	for (let t of [
		"pointerdown",
		"pointerup",
		"click",
		"keydown"
	]) e.addEventListener(t, y, s);
	return {
		get active() {
			return v(!1);
		},
		peek() {
			return g();
		},
		check: v,
		hint() {
			u = !0;
		},
		scriptedAnimations() {
			if (u || performance.now() - c >= 16) _();
			else if (i.length > 0) {
				let e = 0;
				for (let t = 0; t < i.length; t += 1) {
					let n = i[t];
					n.playState === "running" && (e !== t && (i[e] = n), e += 1);
				}
				i.length = e;
			}
			return i;
		},
		destroy() {
			o.abort(), cancelAnimationFrame(d), d = 0, n.clear(), r.clear(), i = [];
		}
	};
}
// src/scene/ios/boost.ts
function ii(e = document.body) {
	let t = document.createElement("div");
	t.className = M, t.setAttribute("aria-hidden", "true"), t.setAttribute("data-lg-ignore", ""), e.append(t);
	let n = document.createElement("span");
	return n.className = m, {
		start() {
			n.isConnected || t.append(n);
		},
		rest() {
			n.remove();
		},
		remove() {
			t.remove();
		}
	};
}
// src/scene/ios/detect.ts
var ai = () => typeof window < "u" && "GestureEvent" in window && oi();
function oi() {
	return typeof navigator > "u" ? !1 : /\b(iPhone|iPad|iPod)\b/.test(navigator.userAgent) ? !0 : navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}
// src/scene/telemetry.ts
var si = {
	frame: "page.frame",
	measure: "page.measure",
	capture: "page.capture",
	captureItems: "page.capture.items",
	gap: "page.gap",
	inFlight: "page.inflight",
	inputSample: "input.sample",
	inputUnique: "input.unique",
	workerPresent: "worker.present",
	workerUnderlay: "worker.underlay",
	workerFrost: "worker.frost",
	workerGlass: "worker.glass",
	workerCopy: "worker.copy"
}, ci = "liquid-glass", li = "worker.", ui = /* @__PURE__ */ new Set();
function di(e) {
	let t = e.reportEveryMs ?? 1e3, n = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Set(), a = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Map(), s = e.enabled, c, l = 0, u = () => s || i.size > 0, d = (e) => {
		let t = u();
		e();
		let n = u();
		if (n !== t) for (let e of a) e(n);
	}, f = (e, t, n) => {
		let r = o.get(e);
		r ? (r.count += t, r.ms += n) : o.set(e, {
			count: t,
			ms: n
		});
	}, p = () => {
		let e = performance.now(), t = {};
		for (let [e, n] of o) t[e] = n;
		o = /* @__PURE__ */ new Map();
		let r = {
			at: e,
			intervalMs: e - l,
			counters: t
		};
		l = e;
		for (let e of n) e(r);
	}, m = () => {
		let e = s && n.size > 0;
		e && c === void 0 ? (o = /* @__PURE__ */ new Map(), l = performance.now(), c = setInterval(p, t)) : !e && c !== void 0 && (clearInterval(c), c = void 0);
	};
	return {
		get enabled() {
			return s;
		},
		tick(e, t = 0) {
			s && f(e, 1, t);
		},
		time(e, t) {
			if (!s) return t();
			let n = performance.now();
			try {
				return t();
			} finally {
				f(e, 1, performance.now() - n);
			}
		},
		mark(e) {
			if (!ui.has(e)) {
				ui.add(e);
				try {
					performance.mark(e, { detail: { source: ci } });
				} catch {
					performance.mark(e);
				}
			}
		},
		merge(e) {
			for (let t of i) t(e);
			if (s) for (let t in e) {
				let n = e[t];
				n && f(t.startsWith(li) ? t : li + t, n.count, n.ms);
			}
		},
		subscribeWorker(e) {
			return d(() => i.add(e)), () => d(() => i.delete(e));
		},
		get workerWanted() {
			return u();
		},
		watchWorkerWanted(e) {
			return a.add(e), () => a.delete(e);
		},
		subscribeFrames(e) {
			return r.add(e), () => {
				r.delete(e);
			};
		},
		get tracing() {
			return r.size > 0;
		},
		frame(e, t) {
			for (let n of r) n(e, t);
		},
		subscribe(e) {
			return n.add(e), m(), () => {
				n.delete(e), m();
			};
		},
		setEnabled(e) {
			e !== s && (d(() => s = e), o = /* @__PURE__ */ new Map(), m());
		}
	};
}
// src/scene/ios/drag-pad.ts
var K = {
	extent: 4e5,
	period: 120,
	idleMs: 150,
	haltFrames: 1
};
function ea(e, t) {
	let n = e.scrollLeft, r = e.scrollTop;
	e.style.overflow = "hidden", e.scrollLeft = n, e.scrollTop = r;
	let i = (t) => requestAnimationFrame(() => {
		t > 1 ? i(t - 1) : e.style.overflow = "";
	});
	i(t);
}
function ta(t, n, r) {
	let i = document.createElement("div");
	i.className = w, i.setAttribute("aria-hidden", "true"), i.setAttribute("data-lg-ignore", "");
	let a = document.createElement("div");
	a.className = e, a.dir = "ltr";
	let o = document.createElement("div");
	o.style.width = `${K.extent}px`, o.style.height = `${K.extent}px`, a.append(o), i.append(a), t.append(i);
	let s = K.extent / 2 - K.extent / 2 % K.period, c = new AbortController(), l = {
		passive: !0,
		signal: c.signal
	}, u = 1, d = 0, f = 0, p = null, m = !1, h = 0, g = 0, _ = {
		left: 0,
		top: 0
	}, v = null, y = !1, b = () => a.scrollLeft + d, x = () => a.scrollTop + f, S = () => p ? {
		x: p.x - (b() - p.left) / u,
		y: p.y - (x() - p.top) / u
	} : null, C = () => {
		u = Math.max(1, window.devicePixelRatio || 1), a.style.width = `${t.clientWidth * u}px`, a.style.height = `${t.clientHeight * u}px`, a.style.transform = `scale(${1 / u})`;
	}, T = (e = !1) => {
		if (!e && (h > 0 || p || m)) return;
		let t = (e) => {
			let t = e - s;
			return t - t % K.period;
		}, n = t(a.scrollLeft), r = t(a.scrollTop);
		if (n === 0 && r === 0) return;
		let i = {
			left: a.scrollLeft,
			top: a.scrollTop
		};
		a.scrollLeft = i.left - n, a.scrollTop = i.top - r, d += i.left - a.scrollLeft, f += i.top - a.scrollTop;
	}, E = () => {
		window.clearTimeout(g), g = window.setTimeout(() => {
			m && (m = !1, v?.(), v = null, p = null, n.rest?.()), T();
		}, K.idleMs);
	}, D = () => {
		let e = S();
		if (r.telemetry.tick(si.inputSample), !e) return;
		let t = {
			left: b(),
			top: x()
		};
		(t.left !== _.left || t.top !== _.top) && (_ = t, r.telemetry.tick(si.inputUnique), m ? n.coast?.(e) : n.move(e));
	}, O = (e) => {
		window.clearTimeout(g), m = !1, p || T(!0), p = {
			x: e.x,
			y: e.y,
			left: b(),
			top: x()
		}, _ = {
			left: p.left,
			top: p.top
		}, v ??= r.addSampler(D), r.wake();
	}, k = (e) => {
		y && (y = !1, e && D(), n.up(e), e && n.coast ? (m = !0, E()) : (p = null, v?.(), v = null, ea(a, K.haltFrames), E()));
	}, A = (e) => {
		let n = t.getBoundingClientRect(), r = t.offsetWidth / (n.width || 1), i = t.offsetHeight / (n.height || 1);
		return {
			x: (e.clientX - n.left) * r,
			y: (e.clientY - n.top) * i
		};
	};
	a.addEventListener("pointerdown", (e) => {
		if (e.pointerType !== "touch" || y) return;
		let t = A(e);
		n.down(t) && (y = !0, O(t));
	}, { signal: c.signal });
	let j = (e) => {
		(h = e.targetTouches.length) === 0 && (k(e.type === "touchend"), E());
	};
	a.addEventListener("touchstart", (e) => {
		h = e.targetTouches.length, r.wake();
	}, l), a.addEventListener("touchend", j, l), a.addEventListener("touchcancel", j, l), a.addEventListener("scroll", () => {
		E(), r.wake();
	}, l), a.addEventListener("contextmenu", (e) => e.preventDefault(), { signal: c.signal });
	let M = typeof ResizeObserver < "u" ? new ResizeObserver(C) : null;
	M?.observe(t);
	let N = typeof matchMedia == "function" ? matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`) : null, P = () => {
		N?.removeEventListener?.("change", P), N = typeof matchMedia == "function" ? matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`) : null, N?.addEventListener?.("change", P), C();
	};
	return N?.addEventListener?.("change", P), C(), T(!0), {
		element: i,
		get active() {
			return y;
		},
		destroy() {
			c.abort(), M?.disconnect(), N?.removeEventListener?.("change", P), window.clearTimeout(g), v?.(), i.remove();
		}
	};
}
// src/scene/tripwire.ts
var q = 4, J = [.05, .95];
function na(e) {
	if (typeof IntersectionObserver > "u" || document.scrollingElement !== document.documentElement) return null;
	let t = document.createElement("div");
	t.className = C, t.setAttribute("aria-hidden", "true"), t.setAttribute("data-lg-ignore", ""), document.body.append(t);
	let n = !1, r = new IntersectionObserver((t) => {
		n && t.some((e) => e.intersectionRatio <= (J[0] ?? 0) || e.intersectionRatio >= (J[1] ?? 1)) && (n = !1, e());
	}, { threshold: J });
	return r.observe(t), {
		arm() {
			let e = q / (window.devicePixelRatio || 1), r = parseFloat(t.style.top) || 0, i = t.getBoundingClientRect().top;
			t.style.top = `${r - i - e}px`, t.style.height = `${e * 2}px`, n = !0;
		},
		destroy() {
			r.disconnect(), t.remove();
		}
	};
}
// src/scene/pacer.ts
var Y = {
	displayHz: 120,
	samplesPerFrame: 2,
	afterVsyncMs: -1,
	showAfterMs: 3,
	slackMs: 1.5,
	holdMs: 1e3,
	parkAfterMs: 400,
	framesInFlight: 2,
	stepCapFrames: 12
}, ra = 1e3 / Y.displayHz - 1e3 / Y.displayHz / Y.samplesPerFrame / 2, ia = 1e3 / Y.displayHz, aa = ia / Y.samplesPerFrame;
function oa() {
	let e = 0, t = 0, n = () => Math.atan2(t, e) / (2 * Math.PI) * ia + Y.afterVsyncMs;
	return {
		see(n) {
			let r = 2 * Math.PI * (n % ia) / ia;
			e = e * .9 + Math.cos(r), t = t * .9 + Math.sin(r);
		},
		frameAt(e) {
			let t = n();
			return t + Math.floor((e - t + Y.slackMs) / ia) * ia;
		},
		sampleAfter(e) {
			let t = n();
			return t + Math.ceil((e - t) / aa) * aa;
		},
		sampleBefore(e) {
			let t = n();
			return t + Math.floor((e - t) / aa) * aa;
		}
	};
}
function sa(e) {
	let { gesture: t, boost: n, telemetry: r } = e, i = t ? new MessageChannel() : null, a = !1, o = !1, s = 0, c = 0, l = () => {
		c &&= (window.clearTimeout(c), 0);
	}, u = -1e400, d = !1, f = 0, p = -1e400, m = performance.now(), h = -1e400, g = !1, _ = !1, v = {
		active: !1,
		pinned: !1,
		frame: 0,
		hold: 0
	}, y = oa(), b = (e) => {
		v.active && !a && (y.see(e), v.frame = requestAnimationFrame(b));
	}, x = () => {
		window.clearTimeout(v.hold), cancelAnimationFrame(v.frame), n?.rest(), v.active = !1;
	}, S = () => {
		t && !a && (window.clearTimeout(v.hold), v.active || (v.active = !0, n?.start(), v.frame = requestAnimationFrame(b)));
	}, C = () => {
		v.active && !v.pinned && (window.clearTimeout(v.hold), v.hold = window.setTimeout(x, Y.holdMs));
	}, w = () => {
		s && cancelAnimationFrame(s), s = 0, l(), o = !1, e.park(), D?.arm(), C();
	}, T = (n, i = !1) => {
		if (s = 0, a || !o) return;
		let c = n ?? (t ? y.frameAt(performance.now()) : performance.now());
		if (e.sample(c), !i) {
			if (g && c - p < ra && c - m < ra) {
				E();
				return;
			}
			if (!g && !_ && c - h < ra && c - f <= Y.parkAfterMs) {
				m = Math.max(m, c), E();
				return;
			}
		}
		_ = !1, h = c;
		let { draw: l, awake: u } = e.wants(c), d = Math.min(Math.max(0, c - m) / 1e3, Y.stepCapFrames / Y.displayHz);
		if (l && (i || c - p >= ra) && e.inFlight() < Y.framesInFlight) {
			m = Math.max(m, c);
			let t = p;
			p = c, e.draw(c, d) && (r.tick(si.frame), g && c - t >= 20 && Number.isFinite(t) && r.tick(si.gap, c - t)), f = c;
		} else l && c - m >= ra ? (m = c, e.step(c, d), f = c) : !l && !u && (m = Math.max(m, c));
		g = l, !l && !u && c - f > Y.parkAfterMs ? w() : E();
	}, E = () => {
		a || (i ? d || (d = !0, i.port2.postMessage(0)) : s = requestAnimationFrame(T));
	};
	i && (i.port1.addEventListener("message", () => {
		if (d = !1, a || !o) return;
		let e = performance.now(), t = y.sampleAfter(u + aa / 2);
		l(), t <= e ? (u = y.sampleBefore(e), T()) : (u = t, c = window.setTimeout(() => {
			c = 0, T();
		}, Math.max(0, u - e)));
	}), i.port1.start());
	let D = na(() => k.wake()), O = () => {
		document.visibilityState === "visible" ? k.wake() : o && (s && cancelAnimationFrame(s), s = 0, l(), o = !1, x());
	};
	document.addEventListener("visibilitychange", O);
	let k = {
		get running() {
			return o;
		},
		drawNow() {
			a || document.visibilityState === "hidden" || (s && cancelAnimationFrame(s), s = 0, l(), f = performance.now(), u = f, _ = !0, S(), o = !0, T(void 0, !0));
		},
		wake() {
			a || document.visibilityState === "hidden" || (f = performance.now(), _ = !0, S(), o || (m = performance.now(), u = -1e400, g = !1, o = !0, E()));
		},
		pin(e) {
			v.pinned = e, e ? S() : o || C();
		},
		destroy() {
			a = !0, o = !1, s && cancelAnimationFrame(s), s = 0, l(), x(), i?.port1.close(), i?.port2.close(), D?.destroy(), document.removeEventListener("visibilitychange", O);
		}
	};
	return k;
}
// src/scene/stacking.ts
var ca = (e, t) => e.position !== "static" || t !== null && /^(inline-)?(flex|grid)$/.test(t.display);
function la(e, t, n) {
	return !!(e === e.ownerDocument.documentElement || t.position === "fixed" || t.position === "sticky" || t.zIndex !== "auto" && ca(t, n) || parseFloat(t.opacity) < 1 || t.transform !== "none" || t.translate !== "none" || t.rotate !== "none" || t.scale !== "none" || t.filter !== "none" || (t.backdropFilter ?? "none") !== "none" || t.clipPath !== "none" || (t.maskImage ?? "none") !== "none" || t.mixBlendMode !== "normal" || t.isolation === "isolate" || /\b(transform|opacity|filter|translate|rotate|scale)\b/.test(t.willChange) || /\b(layout|paint|strict|content)\b/.test(t.contain) || t.containerType === "size" || t.containerType === "inline-size");
}
function ua(e) {
	let t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), r = (e) => {
		let t = n.get(e);
		return t || (t = getComputedStyle(e), n.set(e, t)), t;
	}, i = (e) => {
		let n = t.get(e);
		if (!n) {
			let i = r(e), a = e.parentElement ? r(e.parentElement) : null, o = i.zIndex !== "auto" && ca(i, a) && parseInt(i.zIndex, 10) || 0;
			n = {
				context: la(e, i, a),
				z: o
			}, t.set(e, n);
		}
		return n;
	}, a = /* @__PURE__ */ new Map();
	for (let t of e) {
		let e = [t];
		for (let n = t.parentElement; n; n = n.parentElement) i(n).context && e.push(n);
		a.set(t, e);
	}
	let o = (e, t) => {
		if (e === t) return 0;
		if (e.contains(t)) return -1;
		if (t.contains(e)) return 1;
		let n = a.get(e) ?? [e], r = a.get(t) ?? [t], o = n.length - 1, s = r.length - 1;
		for (; o > 0 && s > 0 && n[o] === r[s];) --o, --s;
		let c = n[o] ?? e, l = r[s] ?? t, u = i(c).z, d = i(l).z;
		return u === d ? c.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1 : u - d;
	}, s = [...e].sort(o);
	return new Map(s.map((e, t) => [e, t + 1]));
}
var da = [
	"transform",
	"translate",
	"rotate",
	"scale"
], eo = (e) => da.includes(e);
function to(e, t) {
	let n = 0, r = 0;
	for (let i = t; i < e.length; i += 1) {
		let t = e.charCodeAt(i);
		if (t === 92) i += 1;
		else if (r) t === r && (r = 0);
		else if (t === 34 || t === 39) r = t;
		else if (t === 40) n += 1;
		else if (t === 41) n = Math.max(0, n - 1);
		else if (t === 59 && n === 0) return i;
	}
	return e.length;
}
function no(e) {
	let t = {
		rest: [],
		transforms: {}
	};
	for (let n = 0;;) {
		let r = to(e, n), i = e.slice(n, r), a = i.indexOf(":"), o = (a < 0 ? "" : i.slice(0, a)).trim().toLowerCase();
		if (eo(o) ? t.transforms[o] = i.slice(a + 1).trim() : i.trim() && t.rest.push(i.trim()), r >= e.length) return t;
		n = r + 1;
	}
}
var X = (e) => e >= 9 && e <= 13 || e === 32 || e === 160 || e === 5760 || e >= 8192 && e <= 8202 || e === 8232 || e === 8233 || e === 8239 || e === 8287 || e === 12288 || e === 65279;
function ro(e, t, n, r) {
	if (n - t !== r.length) return !1;
	for (let n = 0; n < r.length; n += 1) {
		let i = e.charCodeAt(t + n);
		if ((i >= 65 && i <= 90 ? i + 32 : i) !== r.charCodeAt(n)) return !1;
	}
	return !0;
}
function io(e, t, n) {
	let r = e.indexOf("/*", t);
	if (r >= 0 && r + 2 <= n) return !0;
	for (let r = e.indexOf("(", t + 3); r >= 0 && r < n;) {
		if (ro(e, r - 3, r, "var")) return !0;
		r = e.indexOf("(", r + 1);
	}
	return !1;
}
var ao = [
	"none",
	"initial",
	"inherit",
	"unset",
	"revert",
	"revert-layer"
];
function oo(e, t, n) {
	for (; t < n && X(e.charCodeAt(t));) t += 1;
	for (; n > t && X(e.charCodeAt(n - 1));) --n;
	if (n - t >= 9 && ro(e, n - 9, n, "important")) {
		let r = n - 9;
		for (; r > t && X(e.charCodeAt(r - 1));) --r;
		if (r > t && e.charCodeAt(r - 1) === 33) for (n = r - 1; n > t && X(e.charCodeAt(n - 1));) --n;
	}
	if (t === n) return !1;
	for (let r of ao) if (ro(e, t, n, r)) return !1;
	return !io(e, t, n);
}
function so(e, t, n) {
	let r = e.indexOf(":", t);
	if (r < 0 || r >= n) return -1;
	for (; t < r && X(e.charCodeAt(t));) t += 1;
	for (; r > t && X(e.charCodeAt(r - 1));) --r;
	for (let n = 0; n < da.length; n += 1) if (ro(e, t, r, da[n])) return n;
	return -1;
}
function co(e, t, n, r, i, a) {
	for (; t < n && X(e.charCodeAt(t));) t += 1;
	for (; n > t && X(e.charCodeAt(n - 1));) --n;
	for (; i < a && X(r.charCodeAt(i));) i += 1;
	for (; a > i && X(r.charCodeAt(a - 1));) --a;
	if (n - t !== a - i) return !1;
	for (let a = 0; t + a < n; a += 1) if (e.charCodeAt(t + a) !== r.charCodeAt(i + a)) return !1;
	return !0;
}
function lo(e, t) {
	let n = Math.min(e.length, t.length), r = 0;
	for (; r < n && e.charCodeAt(r) === t.charCodeAt(r);) r += 1;
	let i = 0;
	for (; i < n - r && e.charCodeAt(e.length - 1 - i) === t.charCodeAt(t.length - 1 - i);) i += 1;
	let a = -1, o = -1, s = 0, c = 0, l = -1;
	for (let t = 0;;) {
		let n = to(e, t), i = so(e, t, n);
		if (i >= 0 && (s & 1 << i && (c |= 1 << i), s |= 1 << i), a < 0 && n >= r && (a = t, o = n, l = i), n >= e.length) break;
		t = n + 1;
	}
	let u = e.length - i;
	if (o < u) return;
	let d = to(t, a);
	if (d - (t.length - i) !== o - u) return;
	let f = so(t, a, d);
	if (l < 0 && f < 0) return co(e, a, o, t, a, d);
	if (l !== f || c & 1 << l) return;
	let p = e.indexOf(":", a) + 1, m = t.indexOf(":", a) + 1;
	return co(e, p, o, t, m, d) || oo(e, p, o) && oo(t, m, d);
}
function uo(e, t) {
	if (e === t) return !0;
	if (e !== null && t !== null) {
		let n = lo(e, t);
		if (n !== void 0) return n;
	}
	let n = no(e ?? ""), r = no(t ?? "");
	if (n.rest.length !== r.rest.length) return !1;
	for (let e = 0; e < n.rest.length; e += 1) if (n.rest[e] !== r.rest[e]) return !1;
	for (let e of da) {
		let t = n.transforms[e], i = r.transforms[e];
		if (t !== i && !(t !== void 0 && i !== void 0 && oo(t, 0, t.length) && oo(i, 0, i.length))) return !1;
	}
	return !0;
}
function es(e) {
	let t = e.rect, n = Math.max(e.magnify, .05), r = n < 1 ? (1 / n - 1) * Math.max(t.width, t.height) * .5 : 0, i = Math.min(t.width, t.height), a = e.expansion ?? e.lift, o = 0;
	return e.role === "body" && (o = Math.max(60, .25 * i)), e.role === "thumb" && (o = Math.abs(50 - 41 * a) * e.lift), e.role === "lens" && (o = e.selectionLens ? (9 * Math.abs(a) + i / 19) * e.lift : .101 * i * e.lift), 4 + r + o;
}
// src/scene/surface.ts
function ts(e, t, n) {
	let r = e.trim().split(/\s+/), i = (e, t) => {
		if (!e) return 0;
		let n = parseFloat(e);
		return Number.isFinite(n) ? e.endsWith("%") ? n / 100 * t : n : 0;
	}, a = i(r[0], t), o = r.length > 1 ? i(r[1], n) : r[0]?.endsWith("%") ? i(r[0], n) : a;
	return Math.min(a, o);
}
var ns = /* @__PURE__ */ new WeakMap();
function rs(e) {
	let t = ns.get(e);
	return t || (t = getComputedStyle(e), ns.set(e, t)), t;
}
var is = (e) => {
	let t = parseFloat(e.opacity);
	return Number.isFinite(t) ? t : 1;
};
function as(e, t, n) {
	let r = t.get(e);
	if (r !== void 0) return r;
	let i = e.parentElement, a = i ? t.get(i) : 1;
	if (a !== void 0) {
		let r = a * is(n ?? rs(e));
		return t.set(e, r), r;
	}
	let o = [], s = 1;
	for (let n = e; n; n = n.parentElement) {
		let e = t.get(n);
		if (e !== void 0) {
			s = e;
			break;
		}
		o.push(n);
	}
	for (let e = o.length - 1; e >= 0; --e) {
		let r = o[e];
		s *= is(e === 0 && n ? n : rs(r)), t.set(r, s);
	}
	return s;
}
function os(e, t, n, r, i, a) {
	let o = (t.width > 0 ? e.width / t.width : 1) || 1, s = (t.height > 0 ? e.height / t.height : 1) || 1, [c, l, u, d] = n, f = -d, p = -c, m = t.width + l, h = t.height + u, g = i >= .5 ? i + .5 : 0, _ = g > 0 ? 2.5 * g + Math.max(4, g) + 2 : 0;
	for (let e of r) {
		let t = e.rect, n = es(e) + _;
		f = Math.min(f, t.x - n), p = Math.min(p, t.y - n), m = Math.max(m, t.x + t.width + n), h = Math.max(h, t.y + t.height + n);
	}
	return e.x + f * o - 1 < a.width && e.x + m * o + 1 > 0 && e.y + p * s - 1 < a.height && e.y + h * s + 1 > 0;
}
function ss(e, t, n) {
	n === "child" ? (e.parentNode !== t || t.firstChild !== e) && t.prepend(e) : e.nextSibling !== t && t.before(e);
}
var cs = [
	"position",
	"zIndex",
	"transform",
	"transformOrigin",
	"opacity",
	"visibility"
];
function ls(e) {
	for (let t of cs) e.style[t] = "";
}
function us(e, t, n, r, i) {
	let [a, o, s, c] = n, l = r === "child" ? -t.left : i.left, u = r === "child" ? -t.top : i.top;
	return {
		left: l - c,
		top: u - a,
		width: e.width + c + o,
		height: e.height + a + s
	};
}
function ds(e, t, n, r) {
	let i = (t, n) => Math.abs(e.width - t) <= 1 && Math.abs(e.height - n) <= 1, a = t.findLastIndex(({ pixels: e }) => i(e.width, e.height)), { width: o, height: s } = e.style;
	return a >= 0 || i(parseFloat(o) * r, parseFloat(s) * r) ? a : t.findLastIndex(({ frame: e }) => e <= n);
}
function ec(e, t, n) {
	let r = [], i = e.translate;
	if (i && i !== "none") {
		let [e = "0px", n = "0px", a = "0px"] = i.split(/\s+/), o = (e, t) => e.endsWith("%") ? `${parseFloat(e) / 100 * t}px` : e;
		r.push(`translate3d(${o(e, t.width)}, ${o(n, t.height)}, ${a})`);
	}
	let a = e.rotate;
	if (a && a !== "none") {
		let e = a.split(/\s+/), t = {
			x: "1, 0, 0",
			y: "0, 1, 0",
			z: "0, 0, 1"
		}[e[0] ?? ""];
		e.length === 1 ? r.push(`rotate(${e[0]})`) : t ? r.push(`rotate3d(${t}, ${e[1]})`) : r.push(`rotate3d(${e.join(", ")})`);
	}
	let o = e.scale;
	o && o !== "none" && r.push(`scale3d(${[
		...o.split(/\s+/),
		"1",
		"1"
	].slice(0, 3).join(", ")})`), e.transform && e.transform !== "none" && r.push(e.transform);
	let [s = "0px", c = "0px", l = "0px"] = e.transformOrigin.split(/\s+/), [u, , , d] = n;
	return {
		position: e.position === "fixed" ? "fixed" : "absolute",
		zIndex: e.zIndex,
		transform: r.join(" "),
		transformOrigin: `${parseFloat(s) + d}px ${parseFloat(c) + u}px ${l}`,
		opacity: e.opacity,
		visibility: e.visibility
	};
}
// src/scene/light.ts
var Z = /* @__PURE__ */ new WeakMap();
function tc(e, t) {
	let n = Z.get(e);
	if (!n) {
		let t = {}, r = /* @__PURE__ */ new Set(), i = () => r.forEach((e) => e()), a = (e) => {
			(e.pointerType !== "touch" || e.type !== "pointermove" || e.buttons) && (t.pointer = {
				x: e.clientX,
				y: e.clientY
			}, i());
		}, o = () => {
			t.pointer = void 0, i();
		}, s = (e) => {
			e.pointerType === "touch" && o();
		}, c = (e) => {
			e.relatedTarget || o();
		}, l, u = (e) => {
			e.beta !== null && e.gamma !== null && (l ??= {
				beta: e.beta,
				gamma: e.gamma
			}, l.beta += (e.beta - l.beta) * .02, l.gamma += (e.gamma - l.gamma) * .02, t.tilt = {
				x: e.gamma - l.gamma,
				y: e.beta - l.beta
			}, i());
		}, d = {
			capture: !0,
			passive: !0
		};
		e.addEventListener("pointermove", a, d), e.addEventListener("pointerdown", a, d), e.addEventListener("pointerup", s, d), e.addEventListener("pointercancel", s, d), e.document.addEventListener("mouseout", c, d), e.addEventListener("blur", o);
		let f = typeof e.DeviceOrientationEvent?.requestPermission != "function" && "DeviceOrientationEvent" in e;
		f && e.addEventListener("deviceorientation", u, { passive: !0 }), n = {
			light: t,
			wakes: r,
			dispose() {
				e.removeEventListener("pointermove", a, d), e.removeEventListener("pointerdown", a, d), e.removeEventListener("pointerup", s, d), e.removeEventListener("pointercancel", s, d), e.document.removeEventListener("mouseout", c, d), e.removeEventListener("blur", o), f && e.removeEventListener("deviceorientation", u);
			}
		}, Z.set(e, n);
	}
	let r = n;
	return r.wakes.add(t), {
		light: r.light,
		release() {
			r.wakes.delete(t), r.wakes.size === 0 && (r.dispose(), Z.delete(e));
		}
	};
}
var nc = -3 * Math.PI / 4;
function rc(e, t, n) {
	if (e.pointer) {
		let r = e.pointer.x - t, i = e.pointer.y - n;
		if (Math.hypot(r, i) > 1) return Math.atan2(i, r);
	}
	if (e.tilt) {
		let t = -Math.SQRT1_2 + e.tilt.x / 40, n = -Math.SQRT1_2 + e.tilt.y / 40;
		if (Math.hypot(t, n) > .05) return Math.atan2(n, t);
	}
	return nc;
}
function ic(e, t, n, r = .09) {
	let i = (t - e) % Math.PI;
	return i > Math.PI / 2 && (i -= Math.PI), i < -Math.PI / 2 && (i += Math.PI), Math.abs(i) < .002 ? {
		angle: e + i,
		moving: !1
	} : {
		angle: e + i * (1 - Math.exp(-Math.max(0, n) / r)),
		moving: !0
	};
}
// src/scene/scene.ts
var ac = (e) => e === void 0 || !Number.isFinite(e) ? 1 : Math.min(1, Math.max(0, e)), oc = (e, t) => e === t || e !== null && t !== null && e[0] === t[0] && e[1] === t[1] && e[2] === t[2] && e[3] === t[3], sc = (e, t) => e === t || e !== null && t !== null && e.position === t.position && e.zIndex === t.zIndex && e.transform === t.transform && e.transformOrigin === t.transformOrigin && e.opacity === t.opacity && e.visibility === t.visibility, cc = (e, t) => {
	e.style.left = `${t.left}px`, e.style.top = `${t.top}px`, e.style.width = `${t.width}px`, e.style.height = `${t.height}px`;
}, lc = {
	x: 0,
	y: 0,
	width: 0,
	height: 0
}, uc = {}, dc = 300, el = 7, tl = 24, nl = 120, rl = (e) => !e || e[3] === 0, il = /var\(|currentcolor|light-dark\(|color-mix\(/i, al = "[data-lg-menu-popup],[data-lg-popover],[data-lg-dialog-popup]", ol = 3, sl = (e, t) => t && !e.matches(al), cl = { matches: !1 }, ll = (e) => typeof matchMedia == "function" ? matchMedia(e) ?? cl : cl, ul = (e, t, n) => e ? nt(tt(e, t, n ?? void 0)) : null, dl = null;
function eu(e, t) {
	dl = {
		createRenderClient: e,
		createCapture: t
	};
}
function tu(e = {}) {
	let t = e.root ?? document.body, a = t.ownerDocument;
	n(a);
	let o = ai(), c = di({ enabled: e.telemetry ?? !1 });
	c.mark("liquid-glass:scene");
	let p = ll("(prefers-color-scheme: dark)"), m = ll("(prefers-reduced-motion: reduce)"), h = ll("(pointer: coarse)"), g = e.appearance ?? "auto", y = e.material ?? "regular", b = e.tintAmount, x = e.backdrop, S = e.adaptive ?? !0, C = e.specular ?? !1, w = (e) => e.options.specular ?? C, T = () => g === "auto" ? p.matches ? "dark" : "light" : g, E = (e) => e.options.appearance ?? T(), D = (e) => e.options.adaptive ?? S, k = (e) => (e.options.material ?? y) === "regular" && e.options.appearance === null && e.options.tint === null && e.options.body && function(e, t, n) {
		return !n && Math.min(e, t) <= dt;
	}(e.size.width, e.size.height, e.options.floating), j = 0, M = (e) => {
		let t = e.options.tint, n = e.tintCache;
		if (!t) return n.raw !== null && (n.raw = null, n.dynamic = !1, n.rgba = null, n.tone = null), n;
		if (n.raw === t && (!n.dynamic || n.frame === j)) return n;
		let r = il.test(t), i = tt(t, e.element, e.computedStyle ?? void 0);
		return n.raw = t, n.dynamic = r, n.rgba = i, n.tone = nt(i), n.frame = j, n;
	}, N = (e) => ({
		kind: e.options.material ?? y,
		appearance: E(e),
		flips: k(e),
		tintTone: M(e).tone
	}), P = null, ee = (e = !1) => {
		if (R || L || !G || !ar) return;
		let n = re();
		P && n.every((e, t) => e === P?.[t]) && !e || (P = n, G.destroy(), G = ar(t, dr, { backdrop: n }));
	}, te = [], ne = null, re = () => {
		let e = null;
		if (x && ne?.option === x ? e = ne.color : x && (e = tt(x, t), il.test(x) || (ne = {
			option: x,
			color: e
		})), e) return e;
		let n = 0;
		for (let e = t; e; e = e.parentElement, n += 1) {
			let t = te[n];
			t?.node !== e && (te.length = n, t = {
				node: e,
				style: getComputedStyle(e),
				text: "",
				color: null
			}, te.push(t));
			let r = t.style.backgroundColor;
			r !== t.text && (t.text = r, t.color = de(r));
			let i = t.color;
			if (i && !rl(i)) return i;
		}
		return T() === "dark" ? [
			0,
			0,
			0,
			1
		] : [
			1,
			1,
			1,
			1
		];
	}, F = /* @__PURE__ */ new Map(), ie = /* @__PURE__ */ new Map(), ae = [], oe = [], se = (e) => {
		let t = ae;
		t.length = 0;
		for (let n of F.values()) {
			let { body: r, floating: i } = n.options;
			n.visible && r && !i && D(n) && !e(n) && (n.screen.width <= 0 || n.screen.height <= 0 || t.push(n));
		}
		if (ie.clear(), t.length < 2) {
			t.length = 0;
			return;
		}
		t.sort((e, t) => e.screen.x - t.screen.x);
		let n = ie, r = oe, i = (e, t) => Math.max(e.x - (t.x + t.width), t.x - (e.x + e.width)) <= tl && Math.max(e.y - (t.y + t.height), t.y - (e.y + e.height)) <= tl, a = (e, t) => (e.options.material ?? y) === (t.options.material ?? y) && E(e) === E(t);
		for (let e = 0; e < t.length; e += 1) {
			let o = t[e];
			for (let s = e + 1; s < t.length; s += 1) {
				let e = t[s];
				if (e.screen.x - (o.screen.x + o.screen.width) > tl) break;
				if (!a(o, e) || !i(o.screen, e.screen)) continue;
				let c = n.get(o), l = n.get(e);
				if (c && l) {
					if (c === l) continue;
					for (let e of l) c.push(e), n.set(e, c);
					l.length = 0;
				} else if (c) c.push(e), n.set(e, c);
				else if (l) l.push(o), n.set(o, l);
				else {
					let t = [o, e];
					r.push(t), n.set(o, t), n.set(e, t);
				}
			}
		}
		let o = (e) => e.screen.width * e.screen.height;
		for (let e of r) e.sort((e, t) => o(t) - o(e) || e.id - t.id);
		r.length = 0, t.length = 0;
	}, ce = /* @__PURE__ */ new Map(), le = /* @__PURE__ */ new Set(), ue = 1, I = 0, L = !1, R = null, z = !0, B = !0, et = !0, V = !0, rt = !0, it = "", at = !1, ot = !1, st = !1, H = 0, ct = window.innerWidth, lt = window.innerHeight, ut = !1, nn = -1e400, rn = -1e400, an = /* @__PURE__ */ new Float32Array(), on = !1, sn = [], dn = 0, U = 0, rr = -1e400, ir = () => {
		dn = 0, !L && !R && c.mark("liquid-glass:drawn");
		let e = sn.splice(0);
		e.length && requestAnimationFrame(() => e.forEach((e) => e()));
	}, W = null, G = null, ar = null, or = /* @__PURE__ */ new Set(), sr = null, cr = null, ur = /* @__PURE__ */ new Map(), dr = {
		surfaceOf(e) {
			let t = e instanceof HTMLElement ? F.get(e) : void 0;
			return t ? {
				id: t.id,
				labelsInGlass: t.options.labelsInGlass,
				body: t.options.body,
				rank: t.rank || void 0
			} : null;
		},
		surfaces: () => F.keys(),
		surfaceRect(e) {
			if (!st) return null;
			let t = e instanceof HTMLElement ? F.get(e) : void 0;
			return t ? t.visible ? t.measured ? t.screen : null : lc : null;
		},
		scriptedAnimations: () => t.getRootNode() === a ? q.scriptedAnimations() : null,
		onScrolled() {
			nn = performance.now(), B = !0, $.requestFrame();
		},
		send(e, t) {
			if (W) W.display(e, t);
			else for (let t of e.bitmaps) t.image.close();
		},
		requestFrame() {
			$.requestFrame();
		},
		busy: () => at || ot || q.active,
		telemetry: c
	}, ei = (e, n) => {
		if (!(L || R)) {
			c.mark("liquid-glass:engine"), ar = n, W = e({
				desynchronized: oi(),
				telemetry: c,
				onError: (e) => queueMicrotask(() => nd(e)),
				onLost: () => {
					ra(), dn = 0;
					for (let e of F.values()) e.enterFrom = 0, e.enterPolls = 0, e.bitmapUntil = e.labelsAfter = 0, e.labelsFrom = 0, e.labelsShown = !1, e.placed = null, e.pendingGeometry = null, e.canvas.style.display = "none", e.element.removeAttribute("data-lg-entered"), e.element.removeAttribute("data-lg-labels"), e.element.toggleAttribute("data-lg-fallback", sl(e.element, e.options.body));
				},
				onReady: () => {
					L || R || (z = !0, J.drawNow());
				}
			}), sr = W.onPresented(da), cr = W.onBackdrop((e) => {
				c.mark("liquid-glass:first-reading"), j += 1;
				let t = !1, n = /* @__PURE__ */ new Set();
				for (let t of e) {
					let e = ur.get(t.id);
					e && (e.adapt = cn(e.adapt, N(e), tn(t)), n.add(e));
				}
				let r = /* @__PURE__ */ new Set();
				for (let e of n) {
					let n = ie.get(e) ?? [e], i = n.length === 1 ? e.adapt.heard : un(n.flatMap((e) => e.adapt.heard ? [{
						levels: e.adapt.heard,
						weight: e.screen.width * e.screen.height
					}] : []));
					if (i) for (let e of n) {
						if (r.has(e)) continue;
						r.add(e);
						let n = ln(e.adapt, N(e), i);
						e.adapt = n.state, n.changed && (t = !0);
					}
				}
				t && $.requestFrame();
			});
			for (let e of F.values()) W.attach(e.id, e.canvas);
			P = re(), G = ar(t, dr, { backdrop: P });
			for (let e of or) e.stop = G.addSource(e.element);
			z = !0, B = !0, et = !0, rt = !0, it = "", W.inFlight() < 2 && J.drawNow();
		}
	}, ni = !1, ci = () => {
		ni || L || R || (ni = !0, queueMicrotask(() => {
			ni = !1, !L && !R && z && W && G && W.inFlight() < 2 && J.drawNow();
		}));
	}, li = o ? ii(a.body) : null, ui = o && a.defaultView ? _(a.defaultView, (e) => {
		L || R || e.closest("[data-lg-ignore]") || (B = !0, $.invalidate(e));
	}) : s, K = NaN, ea = o ? a.createElement("div") : null;
	ea && (ea.className = r, ea.setAttribute("aria-hidden", "true"), ea.setAttribute("data-lg-ignore", ""), a.body.append(ea));
	let q = ri(a, () => {
		B = !0, $.requestFrame();
	}), J = sa({
		gesture: o,
		boost: li,
		telemetry: c,
		sample() {
			for (let e of le) e();
		},
		wants(e) {
			if (R) return {
				draw: z || at,
				awake: ut
			};
			let t = q.peek();
			(z || at || t) && (B || ot || t) ? on = !0 : o || ut || e - rn >= 80 ? (rn = e, on = !1, G?.scrolledFrom(an) && (z = !0, B = !0, nn = e)) : on = !0;
			let n = z || at || t || q.check(!0);
			return {
				draw: n,
				awake: n || ut || e - nn < nl
			};
		},
		inFlight: () => W?.inFlight() ?? 0,
		draw: (e, t) => ed(e, t),
		step(e, t) {
			cu(e, t), z = !0;
		},
		park() {
			at = !1, ot = !1;
		}
	}), na = 0, ra = () => {
		na &&= (cancelAnimationFrame(na), 0);
	};
	function ia(e) {
		if (!e.options.steady) return e.enterPolls < 12;
		let t = performance.now();
		return e.bitmapUntil ||= t + 500, e.enterPolls < 12 || t < Math.max(e.bitmapUntil, e.labelsAfter);
	}
	let aa = () => {
		if (na = 0, L || R) return;
		let e = !1, t = h.matches ? 40 : 12;
		for (let n of F.values()) {
			n.enterFrom > 0 && U >= n.enterFrom ? (n.enterPolls += 1, !la(n) && ia(n) && (e = !0)) : ca(n) && (n.labelsPolls === 0 && o && (n.labelsAfter = performance.now() + 120), (n.labelsPolls < 6 || !o || performance.now() >= n.labelsAfter) && (n.labelsPolls += 1), la(n) || (e = !0));
			let r = n.pendingGeometry;
			if (!r) continue;
			r.polls += 1;
			let i = n.canvas, { boxes: a } = r, s = r.polls > t ? a.length - 1 : ds(i, a, U, window.devicePixelRatio || 1);
			s >= 0 && (cc(i, a[s]), a.splice(0, s + 1), r.polls = 0), a.length ? e = !0 : n.pendingGeometry = null;
		}
		e ? na = requestAnimationFrame(aa) : dn !== 0 && U >= dn && ir();
	}, oa = () => {
		if (!W || !G || at || q.active || !G.settled()) return !1;
		for (let e of F.values()) if (e.pendingGeometry || o && d.has(e.element)) return !1;
		for (let e of F.values()) if (e.visible && !e.culled && D(e) && e.adapt.shown === null) return !1;
		return !0;
	}, ca = (e) => e.options.steady && e.options.labelsInGlass && !e.labelsShown && e.labelsFrom > 0 && U >= e.labelsFrom && e.labelsPolls < el && h.matches;
	function la(e) {
		if (e.enterFrom > 0 && U >= e.enterFrom) {
			if (e.canvas.width === 1 && e.canvas.height === 1 || e.options.steady && !e.options.labelsInGlass && h.matches && (e.labelsAfter ||= performance.now() + (o ? 120 : 0), e.enterPolls < el || performance.now() < e.labelsAfter)) return !1;
			e.enterFrom = -1, e.element.removeAttribute("data-lg-fallback"), e.element.setAttribute("data-lg-entered", ""), e.options.labelsInGlass && G?.invalidate(e.element);
		}
		return !ca(e) && (e.labelsShown !== e.options.labelsInGlass && e.labelsFrom > 0 && U >= e.labelsFrom && (e.labelsShown = e.options.labelsInGlass, e.element.toggleAttribute("data-lg-labels", e.labelsShown), e.element.removeAttribute("data-lg-ink")), !0);
	}
	function da(e) {
		c.mark("liquid-glass:first-present"), U = e;
		for (let e of F.values()) !la(e) && (ia(e) || ca(e)) && !na && (na = requestAnimationFrame(aa));
		dn !== 0 && e >= dn && !na && ir();
	}
	let eo = (e) => e instanceof Element && (e.hasAttribute("data-lg-canvas") || e.closest("[data-lg-ignore]") !== null), to = new MutationObserver((e) => {
		let t = !1, n = !1;
		for (let r of e) {
			if (eo(r.target) || l(r)) continue;
			if (r.attributeName === "data-lg-press" && r.target instanceof HTMLElement) {
				let e = F.get(r.target);
				e && (et = !0, e.styleDirty = !0, t = !0);
				continue;
			}
			if (r.type === "attributes" && (r.attributeName?.startsWith("data-lg-") ?? !1) || o && r.attributeName === "style" && r.target instanceof HTMLElement && (r.target.hasAttribute("data-lg-slider-fill") || r.target.hasAttribute("data-lg-slider-track")) && uo(r.oldValue, r.target.getAttribute("style"))) continue;
			t = !0;
			let e = r.target;
			if (r.type === "childList") H += 1, et = !0, n = !0;
			else if (e instanceof HTMLElement) {
				if (r.attributeName === "style" && uo(r.oldValue, e.getAttribute("style"))) continue;
				H += 1;
				let t = F.get(e);
				t ? (t.cssRadii = null, t.styleDirty = !0) : !n && e.querySelector("[data-lg-surface]") && (et = !0, n = !0);
			} else H += 1;
		}
		if (t) {
			if (q.hint(), n) for (let e of F.values()) e.styleDirty = !0;
			B = !0, $.requestFrame();
		}
	});
	to.observe(t, {
		subtree: !0,
		childList: !0,
		attributes: !0,
		attributeOldValue: !0
	});
	let no = typeof ResizeObserver < "u" ? new ResizeObserver((e) => {
		H += 1;
		for (let t of e) {
			let e = t.target instanceof HTMLElement ? F.get(t.target) : void 0;
			e && (e.cssRadii = null, e.styleDirty = !0, rs(e, (e) => e()));
		}
		B = !0, $.requestFrame();
	}) : null;
	no?.observe(t);
	let X = t.getBoundingClientRect().width, ro = new MutationObserver(() => {
		let { width: e } = t.getBoundingClientRect();
		e !== X && G?.invalidate(), X = e, H += 1, B = !0, $.requestFrame();
	});
	for (let e = t.parentElement; e; e = e.parentElement) ro.observe(e, { attributes: !0 });
	let io = new AbortController(), ao = {
		passive: !0,
		capture: !0,
		signal: io.signal
	}, oo = (e) => {
		u(e) || (H += 1, nn = performance.now(), B = !0, $.requestFrame());
	};
	window.addEventListener("scroll", oo, ao);
	let so = () => {
		H += 1;
	};
	for (let e of [
		"contentvisibilityautostatechange",
		"change",
		"focusin",
		"focusout",
		"hashchange",
		"toggle",
		"transitionend",
		"transitioncancel",
		"animationend",
		"animationcancel"
	]) window.addEventListener(e, so, ao);
	window.addEventListener("resize", oo, ao), window.visualViewport?.addEventListener("resize", oo, ao), window.visualViewport?.addEventListener("scroll", oo, ao), window.addEventListener("touchstart", () => {
		ut = !0, J.pin(!0), J.wake();
	}, ao);
	let co = (e) => {
		e.touches.length > 0 || (ut = !1, J.pin(!1), J.wake());
	};
	window.addEventListener("touchend", co, ao), window.addEventListener("touchcancel", co, ao);
	let lo = () => {
		if (g === "auto") {
			for (let e of F.values()) e.element.setAttribute("data-lg-appearance", E(e));
			V = !0, $.requestFrame();
		}
	};
	p.addEventListener?.("change", lo);
	let es = (e, t) => {
		let { size: n } = e;
		return e.options.radius === null ? (e.cssRadii ??= function(e, t, n) {
			return v([
				ts(e.borderTopLeftRadius, t, n),
				ts(e.borderTopRightRadius, t, n),
				ts(e.borderBottomRightRadius, t, n),
				ts(e.borderBottomLeftRadius, t, n)
			], {
				width: t,
				height: n
			});
		}(t ?? getComputedStyle(e.element), n.width, n.height), e.cssRadii) : A(e.options.radius, n);
	}, ns = (e, t) => {
		let { element: n } = e, r = n.offsetWidth, a = n.offsetHeight;
		if (!n.isConnected || r <= 0 || a <= 0) {
			n.isConnected || (e.computedStyle = null), e.visible = !1, e.styleDirty = !0;
			return;
		}
		let s = e.computedStyle ??= getComputedStyle(n), c = !e.visible || e.styleDirty || e.visibilityChecked !== H;
		if (c && (e.visibilityChecked = H), !function(e, t) {
			return !(t.visibility !== "visible" || t.contentVisibility === "hidden" || typeof e.checkVisibility == "function" && !e.checkVisibility({
				visibilityProperty: !0,
				contentVisibilityAuto: !0
			}));
		}(c ? n : uc, s)) {
			e.visible = !1, e.styleDirty = !0;
			return;
		}
		let l = e.measured;
		e.visible = !0;
		let u = r !== e.size.width || a !== e.size.height;
		if (u) {
			if (e.options.steady && e.placed) {
				let [t, n, i, o] = e.room ?? e.placedBleed;
				e.room = [
					t,
					n + e.size.width - r,
					i + e.size.height - a,
					o
				];
			}
			e.size = {
				width: r,
				height: a
			}, e.cssRadii = null, e.styleDirty = !0;
		}
		let p = e.border;
		(p.left !== n.clientLeft || p.top !== n.clientTop) && (e.border = {
			left: n.clientLeft,
			top: n.clientTop
		});
		let m = o ? d.get(n) : void 0, g = e.surfaceParent?.element, _ = o && g ? d.get(g) : void 0;
		e.screen = m ?? (_ && g ? i(n.getBoundingClientRect(), g.getBoundingClientRect(), _) : f(n.getBoundingClientRect())), (e.styleDirty || e.host === "sibling") && (e.styleDirty = !1, e.host = (s.overflowX !== "visible" || s.overflowY !== "visible") && s.position !== "sticky" ? "sibling" : "child", e.style = e.host === "sibling" ? s : null, !h.matches && !e.options.steady && (e.offset = {
			left: n.offsetLeft,
			top: n.offsetTop
		})), (h.matches || e.options.steady) && (u && rs(e, (e) => Z.push(e)), e.offset = {
			left: n.offsetLeft,
			top: n.offsetTop
		});
		let v = e.screen, y = dc + e.reach;
		if (e.opacity = v.x + v.width < -y || v.y + v.height < -y || v.x > ct + y || v.y > lt + y ? NaN : m ? 1 : as(n, t, s), u || !l || e.options.radius === null) {
			let t = es(e, s);
			(u || t.some((t, n) => t !== e.radii[n])) && (e.radii = t, e.shapes = null);
		}
		e.measured = !0;
	}, rs = (e, t) => {
		let { canvas: n, element: r, offset: i } = e;
		if (!h.matches && !e.options.steady || e.host !== "child" || !e.placed) return;
		let a = r.offsetLeft - i.left, o = r.offsetTop - i.top;
		if (a || o) {
			if (e.offset = {
				left: i.left + a,
				top: i.top + o
			}, e.options.steady) {
				let [t, n, r, i] = e.room ?? e.placedBleed;
				e.room = [
					t + o,
					n - a,
					r - o,
					i + a
				];
			}
			e.placed = {
				...e.placed,
				left: NaN
			}, t(() => {
				for (let t of e.pendingGeometry?.boxes ?? []) t.left -= a, t.top -= o;
				n.style.left = `${parseFloat(n.style.left) - a}px`, n.style.top = `${parseFloat(n.style.top) - o}px`;
			});
		}
	}, is = (e) => {
		let t = e.options.material ?? y, n = E(e), r = Math.round(e.size.width), i = Math.round(e.size.height), a = M(e).rgba, { floating: o, overhang: s, lensHeight: c, shadowLift: l } = e.options, u = o && e.element.hasAttribute("inert") && e.element.matches(al), d = D(e), { mix: f, shown: p, tone: m, labels: h } = e.adapt, g = d ? p : null, _ = d && k(e.adaptParent ?? e), v = e.materialInputs, x = v.kind === t && v.tintAmount === b && v.look === n && v.width === r && v.height === i && oc(v.tint, a) && v.floating === o && v.exiting === u && v.flipping === _ && v.mix === f && (v.levels === g || v.levels !== null && g !== null && v.levels.luma === g.luma && v.levels.contrast === g.contrast && v.levels.bright === g.bright && v.levels.detail === g.detail) && v.tone === m && v.adapts === d && v.labels === h && v.shadowLift === l;
		if (e.material && x) return e.material;
		v.kind = t, v.tintAmount = b, v.look = n, v.width = r, v.height = i, v.tint = a, v.floating = o, v.exiting = u, v.flipping = _, v.mix = f, v.levels = g, v.tone = m, v.adapts = d, v.labels = h, v.shadowLift = l;
		let S = g ? `${g.luma.toFixed(3)},${g.contrast.toFixed(3)},${g.bright.toFixed(3)},${g.detail.toFixed(3)}` : "", C = `${t}|${String(b)}|${n}|${r}|${i}|${a?.join(",") ?? ""}|${o}|${u}|${_ ? f.toFixed(3) : ""}|${S}|${m}|${d ? h.toFixed(3) : ""}|${l.toFixed(3)}`;
		if (!e.material || C !== e.materialKey) {
			let p = (e) => lr({
				kind: t,
				appearance: e,
				width: r,
				height: i,
				tint: a,
				floating: o,
				tintAmount: b,
				shadowLift: l
			}), v = _ ? tr(p("light"), p("dark"), f) : p(n), y = nr(v, g, m, d ? h : void 0);
			e.material = u ? {
				...y,
				shadow: null
			} : y, e.materialKey = C, e.options.shadowLift > 0 && (e.lifted = !0);
			let x = e.lifted ? lr({
				kind: t,
				appearance: n,
				width: r,
				height: i,
				tint: a,
				floating: !0,
				tintAmount: b
			}) : v, S = d ? nr(x, {
				luma: 0,
				contrast: 1,
				bright: 0,
				detail: 1
			}, m) : x;
			e.reach = e.options.bleed ?? ti(S, c) + Math.ceil(s);
		}
		return e.material;
	}, cs = (e) => {
		if (e.shapes) return e.shapes;
		let t = [];
		for (let n of e.layers.values()) t.push(...n);
		let n = t.some((e) => e.role === "body"), r = e.options.smoothing;
		return e.shapes = [...e.options.body && !n ? [{
			role: "body",
			rect: {
				x: 0,
				y: 0,
				width: e.size.width,
				height: e.size.height
			},
			radii: e.radii,
			smoothing: r,
			lift: 0,
			magnify: 1,
			alpha: 1,
			merge: 0,
			tint: null,
			light: 0
		}] : [], ...t.map((e) => e.smoothing === void 0 ? {
			...e,
			smoothing: r
		} : e)], e.shapes;
	}, Z = [], cl = 0, tu = 0, Q = null, au = !1, ou = 1 / 60, su = () => {
		let e = !1;
		for (let t of F.values()) if (w(t)) {
			e = !0;
			break;
		}
		e && !Q ? Q = tc(window, () => $.requestFrame()) : !e && Q && (Q.release(), Q = null);
	}, cu = (e, t) => {
		let n = !1, r = !1;
		K = e;
		for (let i of [!0, !1]) for (let [a, o] of ce) if (o === i) try {
			a(e, t) && (n = !0, o && (ot = r = !0));
		} catch (e) {
			console.error(e);
		}
		return K = NaN, at = n, ot = r, {
			moving: n,
			layoutMoving: r
		};
	}, lu = /* @__PURE__ */ new Map(), uu = /* @__PURE__ */ new Set(), du = [
		0,
		0,
		0,
		0
	], ed = (e, t) => {
		ou = t, j += 1, au = !1;
		let n = !1;
		for (let e of F.values()) if (!e.measured) {
			n = !0;
			break;
		}
		if (n) {
			lu.clear();
			for (let e of F.values()) e.measured || ns(e, lu);
			lu.clear();
		}
		let r = ot, i = cu(e, t);
		if (z = !1, R || L || !W || !G) return !1;
		if (et) {
			et = !1, V = !0;
			let e = ua([...F.keys()].filter((e) => e.isConnected));
			for (let t of F.values()) {
				t.rank = e.get(t.element) ?? 0;
				let n = t.element.parentElement?.closest("[data-lg-surface]");
				t.surfaceParent = (n instanceof HTMLElement ? F.get(n) : void 0) ?? null;
			}
		}
		if (rt) {
			rt = !1;
			let e = ru(F.values()), t = e.join();
			t !== it && (it = t, W.prepare(e));
		}
		let s = q.peek() || !(B || r || i.layoutMoving) && q.active;
		s && (H += 1);
		let l = B || r || i.layoutMoving || s;
		B = !1;
		let u = lu;
		u.clear();
		let d = !1;
		c.time(si.measure, () => {
			for (let e of F.values()) (l || !e.measured) && (ns(e, u), d = !0);
		});
		let f = (e) => {
			let t = e.surfaceParent;
			return t?.visible && D(t) ? t : null;
		};
		(d || V) && (V = !1, se(f));
		let p = uu;
		p.clear();
		let h = (e) => {
			if (p.has(e)) return;
			p.add(e);
			let n = ie.get(e)?.[0];
			e.adaptParent = f(e) ?? (n && n !== e ? n : null), e.adaptParent && h(e.adaptParent);
			let r = N(e), i = r.tintTone ?? r.appearance;
			if (!D(e)) (e.adapt.tone !== i || e.adapt.shown) && (e.adapt = {
				...en(r.appearance),
				tone: i,
				labels: +(i === "dark")
			});
			else {
				let n = er(e.adapt, r, t, m.matches), i = e.adaptParent?.adapt, a = n.state;
				e.adapt = i && (a.tone !== i.tone || a.mix !== i.mix || a.labels !== i.labels || a.pending !== i.pending || a.pendingFor !== i.pendingFor) ? {
					...a,
					tone: i.tone,
					mix: i.mix,
					labels: i.labels,
					pending: i.pending,
					pendingFor: i.pendingFor
				} : a, n.moving && (at = !0);
			}
			let a = D(e) ? e.adapt.tone : i, o = D(e) && e.adapt.labels !== +(a === "dark");
			o !== e.fading && (e.fading = o, Z.push(() => {
				o ? e.element.setAttribute("data-lg-fading", "") : (e.element.removeAttribute("data-lg-fading"), G?.invalidate(e.element));
			})), a !== e.tone && (e.tone = a, Z.push(() => {
				e.element.setAttribute("data-lg-tone", a), G?.invalidate(e.element);
				for (let t of e.toneListeners) t(a);
			}));
		};
		for (let e of F.values()) e.visible && h(e);
		ee(), st = !0;
		try {
			G.flush();
		} catch (e) {
			return Z.length = 0, nd(`Could not capture the glass backdrop: ${e instanceof Error ? e.message : String(e)}`), !1;
		} finally {
			st = !1;
		}
		c.mark("liquid-glass:first-capture");
		let g = G.scrollDeltas();
		rn = e, on && !iu(g, an) && (nn = e, l || (B = !0, $.requestFrame())), on = !1, an = g;
		let _ = [], v = [], y = {
			width: window.innerWidth,
			height: window.innerHeight,
			dpr: window.devicePixelRatio || 1
		};
		if (y.width !== ct) for (let e of F.values()) e.room = null;
		ct = y.width, lt = y.height;
		let b = a.documentElement, x = b.scrollWidth - b.clientWidth <= cl + 1, S = b.scrollHeight - b.clientHeight <= tu + 1, C = 0, T = 0;
		for (let e of F.values()) {
			let t = e.element.hasAttribute("data-lg-hidden");
			if (!e.visible || t) {
				(t || e.host === "sibling") && e.canvas.style.display !== "none" && (Z.push(() => e.canvas.style.display = "none"), e.placed = null);
				continue;
			}
			let n = e.surfaceParent, r = o && !!n && n.element.hasAttribute("data-lg-revealing");
			if (r && e.enterFrom === 0) {
				let e = I + 1 - Math.max(rr, n.enterFrom);
				if (n.enterFrom === 0 || e < ol) continue;
				rr = I + 1;
			}
			if (r && e.placed && !e.pendingGeometry && e.sentShapes === e.shapes && !e.culled && (e.enterFrom === -1 || e.enterFrom > 0 && e.enterPolls < 2)) {
				v.push({
					id: e.id,
					screen: e.screen,
					size: e.size
				});
				continue;
			}
			let i = is(e);
			if (w(e)) {
				let t = e.screen, n = ic(e.lightAngle, rc(Q?.light ?? {}, t.x + t.width / 2, t.y + t.height / 2), ou);
				e.lightAngle = n.angle, n.moving && (au = !0);
				let r = Math.round(n.angle * 1e3) / 1e3, a = e.specular;
				a && a.base === i && a.material.lightAngle === r || (a = e.specular = {
					base: i,
					material: {
						...i,
						lightAngle: r
					}
				}), i = a.material;
			}
			let a = e.reach, s = e.size.width > 0 ? e.screen.width / e.size.width : 1, c = e.size.height > 0 ? e.screen.height / e.size.height : 1, l = a, d = a;
			if (e.computedStyle?.position !== "fixed") {
				let t = (b.clientWidth - (e.screen.x + e.screen.width)) / (s || 1);
				x && (l = Math.min(a, Math.max(0, Math.floor(t)))), C = Math.max(C, (a - Math.max(0, t)) * s);
				let n = (b.clientHeight - (e.screen.y + e.screen.height)) / (c || 1);
				S && (d = Math.min(a, Math.max(0, Math.floor(n)))), T = Math.max(T, (a - Math.max(0, n)) * c);
			}
			let f = [
				a,
				l,
				d,
				a
			];
			e.room && (e.room.every((e, t) => e >= f[t] - 1) ? f = e.room : e.room = null);
			let p = e.bleed;
			f.some((e, t) => e !== p[t]) && (e.bleed = f);
			let m = e.placedBleed;
			if (du[0] = Math.max(e.bleed[0], m[0]), du[1] = Math.max(e.bleed[1], m[1]), du[2] = Math.max(e.bleed[2], m[2]), du[3] = Math.max(e.bleed[3], m[3]), e.culled = e.pendingGeometry === null && !os(e.screen, e.size, du, cs(e), i.frost, y), e.culled) {
				e.host === "sibling" && e.canvas.style.display !== "none" && (Z.push(() => e.canvas.style.display = "none"), e.placed = null), v.push({
					id: e.id,
					screen: e.screen,
					size: e.size
				});
				continue;
			}
			e.enterFrom === 0 && (e.enterFrom = I + 1);
			let h = e.options.labelsInGlass && (!e.options.steady || e.labelsFrom > 0 || G.settled(e.id));
			h !== e.labelsShown && !e.labelsFrom && (e.labelsFrom = I + 1, e.labelsPolls = 0), Number.isNaN(e.opacity) && (e.opacity = as(e.element, u)), e.placedBleed = e.bleed;
			let g = {
				id: e.id,
				rank: e.rank,
				screen: e.screen,
				size: e.size,
				opacity: e.opacity,
				bleed: e.bleed,
				copyByRegion: e.options.labelsInGlass || e.options.steady,
				labelsInGlass: h
			}, E = cs(e);
			E !== e.sentShapes && (g.shapes = e.sentShapes = E), i !== e.sentMaterial && (g.material = e.sentMaterial = i), _.push(g);
			let { canvas: D, element: O, host: k } = e, A = us(e.size, e.border, e.bleed, k, e.offset), j = e.style ? ec(e.style, e.size, e.bleed) : null, M = e.placed, N = M === null || M.left !== A.left || M.top !== A.top || M.width !== A.width || M.height !== A.height, P = k === "child" ? D.parentNode !== O || O.firstChild !== D : D.nextSibling !== O;
			if (N || M.host !== k || !sc(M.mirrored, j) || P) {
				let t = M !== null && !P && D.style.display !== "none";
				e.placed = {
					host: k,
					...A,
					mirrored: j
				}, Z.push(() => {
					if (P && (ss(D, O, k), k === "child" && ls(D)), j && Object.assign(D.style, j), D.style.display = "", t && N) {
						let t = window.devicePixelRatio || 1, n = e.pendingGeometry ??= {
							boxes: [],
							polls: 0
						};
						n.boxes.length >= 12 && n.boxes.shift(), n.boxes.push({
							...A,
							frame: I,
							pixels: {
								width: Math.min(8192, Math.max(1, Math.ceil(A.width * t))),
								height: Math.min(8192, Math.max(1, Math.ceil(A.height * t)))
							}
						}), na ||= requestAnimationFrame(aa);
					} else e.pendingGeometry = null, cc(D, A);
				});
			}
		}
		cl = C, tu = T, I += 1, W.frame({
			sequence: I,
			time: e,
			...o && { due: performance.timeOrigin + e + Y.showAfterMs },
			viewport: y,
			scroll: g,
			surfaces: _,
			offscreen: v
		});
		for (let e of Z.splice(0)) e();
		return u.clear(), p.clear(), au && (at = !0), sn.length && oa() && (dn = I), !0;
	}, td = (e) => {
		e.canvas.remove(), e.element.removeAttribute("data-lg-entered"), e.element.removeAttribute("data-lg-labels"), e.options.body && e.element.setAttribute("data-lg-fallback", "");
	};
	function nd(e) {
		if (!(R || L)) {
			R = e, console.warn(`Liquid Glass is unavailable, surfaces fall back to a translucent background: ${e}`), ra(), G?.destroy(), G = null, sr?.(), cr?.(), W?.dispose(), W = null;
			for (let e of F.values()) td(e);
			$.requestFrame(), ir();
		}
	}
	let $ = {
		root: t,
		telemetry: c,
		get material() {
			return y;
		},
		get appearance() {
			return T();
		},
		get reducedMotion() {
			return m.matches;
		},
		controllers: o,
		get error() {
			return R;
		},
		addSurface: (e, t = {}) => {
			var n;
			let r = F.get(e);
			if (r) return r.handle.update(t), r.handle;
			let i = ue++, a = !nu.has(e.style.position) && getComputedStyle(e).position === "static", o = e.style.isolation, s = (n = e.ownerDocument.createElement("canvas"), n.width = n.height = 1, n.setAttribute("data-lg-canvas", ""), n.setAttribute("aria-hidden", "true"), n.setAttribute("data-lg-ignore", ""), n.tabIndex = -1, e.prepend(n), n);
			a && (e.style.position = "relative"), o || (e.style.isolation = "isolate"), e.setAttribute("data-lg-surface", ""), e.setAttribute("data-lg-appearance", t.appearance ?? T());
			let c = ul(t.tint ?? null, e) ?? t.appearance ?? T();
			e.setAttribute("data-lg-tone", c);
			let l = {
				id: i,
				element: e,
				get size() {
					return u.size;
				},
				get radii() {
					return u.radii;
				},
				get smoothing() {
					return u.options.smoothing;
				},
				get tone() {
					return u.tone;
				},
				onTone(e) {
					return u.toneListeners.add(e), () => {
						u.toneListeners.delete(e);
					};
				},
				setShapes(e, t = "") {
					e.length === 0 ? u.layers.delete(t) : u.layers.set(t, e), u.shapes = null, $.requestFrame();
				},
				update(t) {
					let n = u.options;
					"radius" in t && (n.radius = t.radius ?? null, u.cssRadii = null, u.styleDirty = !0, u.measured = !1), "smoothing" in t && (n.smoothing = ac(t.smoothing)), "material" in t && (n.material = t.material ?? null), "tint" in t && (n.tint = t.tint ?? null), "bleed" in t && (n.bleed = t.bleed ?? null), "overhang" in t && (n.overhang = t.overhang ?? 0), "lensHeight" in t && (n.lensHeight = t.lensHeight ?? 0, rt = !0), "floating" in t && (n.floating = t.floating ?? !1), "appearance" in t && (n.appearance = t.appearance ?? null, e.setAttribute("data-lg-appearance", E(u))), "body" in t && (t.body ?? !0) !== n.body && (n.body = t.body ?? !0, rt = !0, e.toggleAttribute("data-lg-fallback", n.body && (!!R || u.enterFrom !== -1 && sl(e, !0))), G?.invalidate(e)), "adaptive" in t && (n.adaptive = t.adaptive ?? null), "shadowLift" in t && (n.shadowLift = t.shadowLift ?? 0), "steady" in t && (n.steady = t.steady ?? !1), "specular" in t && (n.specular = t.specular ?? null, su()), "labelsInGlass" in t && (t.labelsInGlass ?? !1) !== n.labelsInGlass && (n.labelsInGlass = t.labelsInGlass ?? !1, u.labelsFrom = 0, (!n.steady || n.labelsInGlass) && (u.labelsShown = !1, e.removeAttribute("data-lg-labels")), e.toggleAttribute("data-lg-ink", n.labelsInGlass && (h.matches || n.steady)), G?.invalidate(e)), u.material = null, u.shapes = null, V = !0, $.requestFrame();
				},
				remove() {
					if (F.has(e)) {
						F.delete(e), rt = !0, su(), ur.delete(i), u.toneListeners.clear(), u.computedStyle = null, no?.unobserve(e), !R && !L && W?.detach(i), s.remove(), o || (e.style.isolation = ""), a && (e.style.position = "");
						for (let t of [
							"data-lg-surface",
							"data-lg-labels",
							"data-lg-ink",
							"data-lg-entered",
							"data-lg-fallback",
							"data-lg-appearance",
							"data-lg-tone",
							"data-lg-fading"
						]) e.removeAttribute(t);
						et = !0, L || G?.invalidate(e), $.requestFrame();
					}
				}
			}, u = {
				id: i,
				element: e,
				canvas: s,
				options: {
					radius: t.radius ?? null,
					smoothing: ac(t.smoothing),
					material: t.material ?? null,
					tint: t.tint ?? null,
					labelsInGlass: t.labelsInGlass ?? !1,
					bleed: t.bleed ?? null,
					overhang: t.overhang ?? 0,
					lensHeight: t.lensHeight ?? 0,
					floating: t.floating ?? !1,
					appearance: t.appearance ?? null,
					body: t.body ?? !0,
					adaptive: t.adaptive ?? null,
					shadowLift: t.shadowLift ?? 0,
					steady: t.steady ?? !1,
					specular: t.specular ?? null
				},
				lightAngle: nc,
				specular: null,
				sentMaterial: null,
				sentShapes: null,
				lifted: t.liftable ?? !1,
				adapt: {
					...en(t.appearance ?? T()),
					tone: c,
					labels: +(c === "dark")
				},
				tone: c,
				adaptParent: null,
				fading: !1,
				toneListeners: /* @__PURE__ */ new Set(),
				layers: /* @__PURE__ */ new Map(),
				shapes: null,
				cssRadii: null,
				styleDirty: !0,
				surfaceParent: null,
				radii: O({
					width: 0,
					height: 0
				}),
				size: {
					width: 0,
					height: 0
				},
				border: {
					left: 0,
					top: 0
				},
				screen: {
					x: 0,
					y: 0,
					width: 0,
					height: 0
				},
				opacity: 1,
				visible: !1,
				culled: !1,
				measured: !1,
				material: null,
				materialKey: "",
				materialInputs: {
					kind: null,
					tintAmount: void 0,
					look: null,
					width: NaN,
					height: NaN,
					tint: null,
					floating: !1,
					exiting: !1,
					flipping: !1,
					mix: NaN,
					levels: null,
					tone: null,
					adapts: !1,
					labels: NaN,
					shadowLift: NaN
				},
				tintCache: {
					raw: null,
					dynamic: !1,
					rgba: null,
					tone: null,
					frame: -1
				},
				reach: 0,
				bleed: [
					0,
					0,
					0,
					0
				],
				placedBleed: [
					0,
					0,
					0,
					0
				],
				room: null,
				host: "child",
				offset: {
					left: 0,
					top: 0
				},
				style: null,
				computedStyle: null,
				visibilityChecked: -1,
				placed: null,
				pendingGeometry: null,
				enterFrom: 0,
				enterPolls: 0,
				labelsShown: !1,
				labelsFrom: 0,
				labelsPolls: 0,
				labelsAfter: 0,
				bitmapUntil: 0,
				rank: 0,
				handle: l
			};
			return F.set(e, u), su(), ur.set(i, u), no?.observe(e, { box: "border-box" }), et = !0, rt = !0, R ? td(u) : (sl(e, u.options.body) && e.setAttribute("data-lg-fallback", ""), W?.attach(i, s), G?.invalidate(e)), $.requestFrame(), W && G && ci(), l;
		},
		surfaceOf(e) {
			return e instanceof HTMLElement ? F.get(e)?.handle ?? null : null;
		},
		animate(e, t) {
			return ce.set(e, t?.movesLayout ?? !0), $.requestFrame(), () => {
				ce.delete(e);
			};
		},
		addSource(e) {
			if (G) return G.addSource(e);
			if (L || R) return () => {};
			let t = {
				element: e,
				stop: null
			};
			return or.add(t), () => {
				or.delete(t), t.stop?.();
			};
		},
		invalidate(e) {
			o && e instanceof HTMLElement && F.has(e) && (B = !0), G?.invalidate(e), $.requestFrame();
		},
		requestFrame() {
			L || (z = !0, J.wake());
		},
		get layoutChanged() {
			return B || ot || q.peek();
		},
		frameOf(e) {
			let t = F.get(e)?.pendingGeometry;
			return {
				next: I + 1,
				shown: t ? -1 : U
			};
		},
		glide(e, t, n) {
			m.matches && ui !== s ? (ui.set(e, null, 0), s.set(e, t, 0)) : ui.set(e, t, Number.isNaN(K) ? performance.now() : K, n);
		},
		drawn() {
			return L || R ? Promise.resolve() : new Promise((e) => {
				sn.push(e), I > 0 && U >= I && oa() ? ir() : $.requestFrame();
			});
		},
		configure(e) {
			e.material !== void 0 && (y = e.material), "tintAmount" in e && (b = e.tintAmount), e.appearance !== void 0 && (g = e.appearance), e.telemetry !== void 0 && c.setEnabled(e.telemetry), e.adaptive !== void 0 && (S = e.adaptive), e.specular !== void 0 && (C = e.specular, su());
			for (let e of F.values()) e.material = null, e.element.setAttribute("data-lg-appearance", E(e));
			V = !0, e.backdrop !== x && "backdrop" in e && (x = e.backdrop, ee(!0)), $.requestFrame();
		},
		createDragPad(e, t) {
			return o ? ta(e, t, {
				addSampler(e) {
					return le.add(e), () => le.delete(e);
				},
				wake: () => J.wake(),
				telemetry: c
			}) : null;
		},
		destroy() {
			if (!L) {
				L = !0, ra(), ir();
				for (let e of F.values()) e.handle.remove();
				J.destroy(), R || G?.destroy(), sr?.(), cr?.(), W?.dispose(), to.disconnect(), ro.disconnect(), no?.disconnect(), q.destroy(), io.abort(), p.removeEventListener?.("change", lo), li?.remove(), ea?.remove(), ui.destroy(), ce.clear(), le.clear(), or.clear(), te.length = 0, ie.clear(), Z.length = 0, lu.clear(), uu.clear(), ur.clear();
			}
		}
	};
	return J.wake(), dl ? ei(dl.createRenderClient, dl.createCapture) : Promise.all([import("./client-D-RjXt2G.js"), import("./capture-DKyKAURb.js")]).then(([e, t]) => {
		eu(e.createRenderClient, t.createCapture), ei(e.createRenderClient, t.createCapture);
	}, (e) => nd(`The glass engine failed to load: ${e instanceof Error ? e.message : String(e)}`)), $;
}
var nu = /* @__PURE__ */ new Set([
	"relative",
	"absolute",
	"fixed",
	"sticky"
]);
function ru(e) {
	let t = !1, n = !1;
	for (let { options: r } of e) r.lensHeight > 0 && (r.body ? n = !0 : t = !0);
	let r = [];
	return t && r.push("thumb"), n && r.push("lens"), r;
}
function iu(e, t) {
	if (e.length !== t.length) return !1;
	for (let n = 0; n < e.length; n += 1) if (e[n] !== t[n]) return !1;
	return !0;
}
// src/motion/shape.ts
var Q = (e, t, n, r = {}) => ({
	role: e,
	rect: t,
	radii: n,
	lift: r.lift ?? 0,
	...r.expansion === void 0 ? {} : { expansion: r.expansion },
	magnify: r.magnify ?? 1,
	alpha: r.alpha ?? 1,
	merge: r.merge ?? 0,
	tint: r.tint ?? null,
	light: r.light ?? 0,
	...r.stretchLabels && { stretchLabels: !0 },
	...r.selectionColor && { selectionColor: r.selectionColor },
	...r.selectionLens && { selectionLens: r.selectionLens },
	...r.smoothing === void 0 ? {} : { smoothing: r.smoothing }
});
function au(e, t, n = .001) {
	if (e.length !== t.length) return !1;
	for (let r = 0; r < e.length; r += 1) {
		let i = e[r], a = t[r];
		if (!i || !a || i.role !== a.role || i.tint !== a.tint || i.selectionColor !== a.selectionColor || i.selectionLens !== a.selectionLens || i.stretchLabels !== a.stretchLabels || i.taperMerge !== a.taperMerge || i.smoothing !== a.smoothing || Math.abs(i.rect.x - a.rect.x) > n || Math.abs(i.rect.y - a.rect.y) > n || Math.abs(i.rect.width - a.rect.width) > n || Math.abs(i.rect.height - a.rect.height) > n || Math.abs(i.radii[0] - a.radii[0]) > n || Math.abs(i.radii[1] - a.radii[1]) > n || Math.abs(i.radii[2] - a.radii[2]) > n || Math.abs(i.radii[3] - a.radii[3]) > n || Math.abs(i.lift - a.lift) > n || Math.abs((i.expansion ?? i.lift) - (a.expansion ?? a.lift)) > n || Math.abs(i.magnify - a.magnify) > n || Math.abs(i.alpha - a.alpha) > n || Math.abs(i.merge - a.merge) > n || Math.abs(i.light - a.light) > n) return !1;
	}
	return !0;
}
// src/motion/press.ts
function ou(e, t) {
	let n = Math.max(e, t), r = n < 120, i = r ? 0 : o((Math.min(e, t) - 44) / 116, 0, 1), a = r ? 0 : o((n - 44) / 116, 0, 1);
	return {
		scale: n > 0 ? 1 + (16 - 12 * i) / n : 1,
		threshold: r ? 2e3 : 6e3 + 18e3 * i,
		tracking: {
			response: .262 + .052 * a,
			dampingRatio: .625
		},
		release: {
			response: .4 - .04 * a,
			dampingRatio: .375 + .225 * a
		}
	};
}
function su(e, t = 0) {
	return ou(e, t).scale;
}
function cu(e = {}) {
	let t = 0, n = 0, r = ou(t, n), i = !1, s = !1, l = {
		x: 0,
		y: 0
	}, u = 0, d = c(1), f = c(), p = c(), m = c(), _ = c(), v = [
		d,
		f,
		p,
		m,
		_
	], y = e.pullLimit ?? N.pullLimit, x = () => e.reducedMotion?.() ?? !1;
	function S(i, s = l) {
		let c = i ? r.tracking : r.release;
		function u(e, t, n) {
			let i = e - t, a = o(e, 0, n) - o(t, 0, n);
			return Math.sign(i) * Math.min(y / Math.max(1, n), (Math.abs(i) - .75 * Math.abs(a)) / r.threshold);
		}
		let h = u(s.x, l.x, t), g = u(s.y, l.y, n);
		a(d, i ? e.scale ?? r.scale : 1, c), a(f, h * t, c), a(p, g * n, c), a(m, Math.abs(h) - Math.abs(g), c), a(_, Number(i), {
			response: i ? .1 : .5,
			dampingRatio: 1
		});
	}
	return {
		get pressed() {
			return i;
		},
		get revision() {
			return u;
		},
		save() {
			let e = ee(v), t = s;
			return () => {
				e(), s = t;
			};
		},
		size(e, a) {
			(t !== e || n !== a) && (u += 1, t = e, n = a, r = ou(e, a), i && S(!0));
		},
		press(e) {
			u += 1, l = e ?? {
				x: t / 2,
				y: n / 2
			}, s = !1, i = !0, S(!0);
		},
		move(e) {
			i && !x() && (u += 1, S(!0, e));
		},
		release() {
			i && (u += 1, i = !1, s || x()) && S(!1);
		},
		advance(e) {
			if (x()) for (let e of v) g(e, e === d ? 1 : e === _ ? Number(i) : 0);
			else {
				for (let t of v) h(t, e);
				!s && e > 0 && (s = !0, !i && _.target && S(!1));
			}
			if (!i && s) {
				let e = Math.max(t, n);
				for (let t of [
					f,
					p,
					d,
					m
				]) {
					let n = t === f || t === p ? 1 : e;
					Math.abs(t.value - t.target) * n < .01 && Math.abs(t.velocity) * n < .2 && g(t, t.target);
				}
			}
			let r = d.value, a = Math.max(.01, r + m.value), o = Math.max(.01, r - m.value), c = b({
				x: t / 2 + f.value * a,
				y: n / 2 + p.value * o,
				width: t * a,
				height: n * o
			}), l = Math.min(t, n);
			return {
				body: c,
				scale: r,
				radiusScale: l > 0 ? Math.min(c.width, c.height) / l : 1,
				light: _.value,
				moving: v.some((e) => e.active)
			};
		}
	};
}
var lu = (e, t) => [Q("body", e.body, v(E(t, e.radiusScale ?? e.scale), e.body), {
	light: e.light,
	stretchLabels: !0
})];
// src/motion/deform.ts
function uu(e, t, n) {
	let r = o(e, t, n), i = (n - t) / 3;
	return i > 0 ? r + i * Math.tanh(.55 * (e - r) / i) : r;
}
function du() {
	let e = c(1), t = c(1), n = c(), r = [
		e,
		t,
		n
	], i = null, s = 0, l = 0, u = !1, d = 0;
	function f() {
		i = null, u = !1, s = l = d = 0, g(e, 1), g(t, 1), g(n, 0);
	}
	return {
		advance: function(c, p, m, g) {
			if (m <= 0 || g <= 0) return f();
			d += c;
			let _ = p + n.value * e.value;
			if (i === null || d > .05 + 1e-9) u = !1, i = _, s = l = d = 0;
			else if (d >= .4 / 120) {
				let e = i + .3 * (_ - i), t = u ? .3 : 1, n = s + t * ((e - i) / d - s), r = (Math.abs(n) - Math.abs(s)) / d;
				l += t * (r - l), s = n, i = e, u = !0, d = 0;
			}
			for (let e of r) h(e, c);
			let v = o((Math.min(m, g) - 37) / 33, 0, 1), y = 10 + 90 * v, b = .9 - .15 * v, x = 1.1 + .05 * v, S = Math.abs(l) < .001 ? 0 : l / (2e3 + 500 * v), C = Math.min(x, 1 + y / m), w = Math.max(b, 1 - y / g), T = uu(1 + S * (C - 1), Math.max(b, 1 - y / m), C), E = uu(1 + S * (w - 1), w, Math.min(x, 1 + y / g)), D = (1 - T) * m / 2 * (s < -.001 ? -1 : 1), O = {
				response: .444 + .056 * v,
				dampingRatio: .56 + .34 * v
			};
			for (let [r, i] of [
				[e, T],
				[t, E],
				[n, D]
			]) (r.target !== i || r.active) && a(r, i, O);
		},
		reset: f,
		save() {
			let e = ee(r), t = {
				position: i,
				velocity: s,
				acceleration: l,
				sampled: u,
				elapsed: d
			};
			return () => {
				e(), {position: i, velocity: s, acceleration: l, sampled: u, elapsed: d} = t;
			};
		},
		get sx() {
			return e.value;
		},
		get sy() {
			return t.value;
		},
		get offset() {
			return n.value * e.value;
		},
		get moving() {
			return r.some((e) => e.active);
		}
	};
}
// src/motion/lens.ts
function ed(e, t, n = {}) {
	let r = e, i = () => n.reducedMotion?.() ?? !1, s = n.profile === "segmented", l = T(!1), u = du(), d = cu(n);
	d.size(r.bar.width, r.bar.height);
	let f = s ? 24 : 16, p = (e) => {
		let t = r.segments[o(e, 0, Math.max(0, r.segments.length - 1))];
		return t ? t.x + t.width / 2 : r.bar.x + r.bar.width / 2;
	}, m = () => p(0) > p(r.segments.length - 1), _ = () => p(m() ? r.segments.length - 1 : 0), v = () => p(m() ? 0 : r.segments.length - 1), y = (e) => {
		let t = r.segments, n = {
			width: r.bar.height,
			height: r.bar.height,
			y: r.bar.y + r.bar.height / 2
		};
		if (t.length === 0) return n;
		let i = m(), a = (e) => {
			let n = t[i ? t.length - 1 - e : e] ?? t[0];
			return {
				c: n.x + n.width / 2,
				width: n.width,
				height: n.height,
				y: n.y + n.height / 2
			};
		}, o = a(0);
		if (e <= o.c || t.length === 1) return o;
		for (let n = 1; n < t.length; n += 1) {
			let t = a(n);
			if (e <= t.c) {
				let n = t.c > o.c ? (e - o.c) / (t.c - o.c) : 0;
				return {
					width: o.width + (t.width - o.width) * n,
					height: o.height + (t.height - o.height) * n,
					y: o.y + (t.y - o.y) * n
				};
			}
			o = t;
		}
		return o;
	}, C = c(p(t)), w = c(y(C.value).width), E = {
		index: null,
		alpha: c(),
		x: c(C.value)
	}, D = null, O = !1;
	function k(e, t, n, o = !0) {
		let s = r.segments[e]?.width ?? w.value;
		!o || i() ? (g(C, t), g(w, s)) : ((C.target !== t || C.active) && a(C, t, n), w.target !== s && a(w, s, P.size));
	}
	function A(e) {
		if (!s) return function(e, t, n) {
			let r = (e) => n >= e.x && n < e.x + e.width, i = e[t];
			return i && r(i) ? t : e.findIndex(r);
		}(r.segments, t, e);
		let n = t, i = 1e400;
		return r.segments.forEach((t, r) => {
			let a = Math.max(t.x - e, e - t.x - t.width);
			a < i && (n = r, i = a);
		}), n;
	}
	let j = () => {
		let e = E.index;
		return !s || e === null || D || l.progress > .001 || e === t || e < 0 || e >= r.segments.length || r.disabled?.[e] ? null : e;
	}, M = (e) => {
		let { alpha: t, x: n } = E, r = j();
		if (r !== null) {
			let e = p(r);
			i() || t.value <= .001 ? g(n, e) : n.target !== e && a(n, e, x.slide);
		}
		let o = r === null ? 0 : 1;
		i() ? g(t, o) : t.target !== o && a(t, o, x.fade), h(t, e), h(n, e);
	};
	return {
		get selected() {
			return t;
		},
		get touching() {
			return !!D;
		},
		get dragging() {
			return D?.dragged ?? !1;
		},
		layout(e) {
			r = e, d.size(e.bar.width, e.bar.height), t = o(t, 0, Math.max(0, e.segments.length - 1)), D && !e.segments[D.index] && (D = null, d.release(), l.reset(!1), u.reset()), D || k(t, p(t), P.settle, C.active || w.active);
		},
		hover(e) {
			E.index = e;
		},
		press(e, n, a = performance.now()) {
			!r.disabled?.[e] && r.segments[e] && (O = !1, D = {
				index: e,
				origin: n.x,
				highlighted: e,
				dragged: !1
			}, g(E.alpha, 0), !s && !i() && d.press({
				x: n.x - r.bar.x,
				y: n.y - r.bar.y
			}), !s || t === e || i()) && (k(e, p(e), P.settle), i() || l.press(a));
		},
		move(e) {
			if (!D) return;
			let { bar: n } = r, a = e.x - D.origin, c = A(e.x);
			if (s && D.index !== t && (e.x < n.x - 70 || e.x >= n.x + n.width + 70 || e.y < n.y - 70 || e.y >= n.y + n.height + 70)) {
				D.highlighted = -1;
				return;
			}
			if (c >= 0 && (D.highlighted = c), s && D.index !== t && !i() || (!s && !i() && d.move({
				x: e.x - n.x,
				y: e.y - n.y
			}), a === 0 && !D.dragged)) return;
			D.dragged = !0;
			let l = p(D.index) + a, u = o(l, _(), v()), f = w.target / 2, m = s ? u + (_() === v() || i() ? 0 : S(l - u, 12)) : o(l, n.x + f, Math.max(n.x + f, n.x + n.width - f));
			k(D.highlighted, m, P.follow);
		},
		release(e, n = performance.now()) {
			if (!D) return t;
			let { highlighted: a } = D;
			return D = null, s || d.release(), e && !r.disabled?.[a] && r.segments[a] && (s && t !== a && !l.raised && !i() && l.press(n), t = a), k(t, p(t), P.settle), (O = !s && l.raised && Math.abs(C.value - C.target) >= P.releaseDistance) || l.release(n), t;
		},
		select(e, n = !0) {
			D || (t = e, k(e, p(e), P.settle, n), (!n || i()) && (O = !1, l.reset(!1), u.reset()));
		},
		advance(e, n) {
			i() && (O = !1, l.reset(!1), g(C, C.target), g(w, w.target)), h(C, e), h(w, e), O && Math.abs(C.value - C.target) < P.releaseDistance && (O = !1, l.release(n)), l.advance(n), M(e);
			let a = r.bar, c = s ? null : d.advance(e), p = c ? {
				...c.body,
				x: a.x + c.body.x,
				y: a.y + c.body.y
			} : a, m = a.width ? p.width / a.width : 1, _ = a.height ? p.height / a.height : 1, v = y(C.value), x = +!!l.raised;
			l.raised || l.moving ? u.advance(e, p.x + (C.value - a.x) * m, w.target + f * x, v.height + 16 * x) : u.reset();
			let S = b({
				x: p.x + (C.value - a.x + u.offset) * m,
				y: p.y + (v.y - a.y) * _,
				width: (w.value + f * l.expansion) * u.sx * m,
				height: (v.height + 16 * l.expansion) * u.sy * _
			}), T = {
				...y(E.x.value),
				x: E.x.value
			}, D = l.progress, k = o(E.alpha.value, 0, 1);
			return {
				bar: p,
				barLight: c?.light ?? 0,
				pill: S,
				lens: S,
				pillAlpha: 1 - D < 1 / 512 ? 0 : 1 - D,
				lensAlpha: D < 1 / 512 ? 0 : Math.min(1, 4 * D),
				lift: D,
				expansion: l.expansion,
				magnify: 1 + (s ? .19 : .16) * l.expansion,
				hoverPill: k > .001 ? b(T) : null,
				hoverAlpha: k,
				selected: t,
				moving: !!c?.moving || C.active || w.active || l.moving || u.moving || O || E.alpha.active || E.x.active
			};
		}
	};
}
function td(e, t) {
	let n = t.bar === "capsule" ? A("capsule", e.bar) : v(E(A(t.bar, t.restBar), Math.min(e.bar.width, e.bar.height) / Math.max(1, Math.min(t.restBar.width, t.restBar.height))), e.bar), r = [Q("body", e.bar, n, {
		light: t.tabBar ? 0 : e.barLight,
		selectionColor: t.selectionColor
	})];
	return e.hoverPill && e.hoverAlpha > .001 && r.push(Q("pill", e.hoverPill, nd(e.bar, e.hoverPill, n, t.segment), { alpha: e.hoverAlpha * x.ink })), e.pillAlpha > .001 && r.push(Q("pill", e.pill, nd(e.bar, e.pill, n, t.segment), { alpha: e.pillAlpha })), e.lensAlpha > .001 && r.push(Q("lens", e.lens, A("capsule", e.lens), {
		alpha: e.lensAlpha,
		lift: e.lift,
		expansion: e.expansion,
		magnify: e.magnify,
		selectionLens: t.tabBar ? "tab" : "segment"
	})), r;
}
function nd(e, t, n, r) {
	if (r !== null) return A(r, t);
	let i = Math.max(0, Math.min(t.y - e.y, e.y + e.height - t.y - t.height)), a = Math.min(t.width, t.height) / 2;
	return [
		Math.min(a, Math.max(0, n[0] - i)),
		Math.min(a, Math.max(0, n[1] - i)),
		Math.min(a, Math.max(0, n[2] - i)),
		Math.min(a, Math.max(0, n[3] - i))
	];
}
function $(e, t) {
	let n = Math.max(0, ...e.segments.map((e) => e.height)), r = e.bar, i = t === "tabBar", a = n + 16, o = Math.max(0, ...e.segments.map((e) => e.width)) + (i ? 16 : 24), s = Math.max((a * 1.4 - r.height) / 2, o * .26 + 12);
	return {
		lensHeight: Math.ceil(a),
		overhang: Math.ceil(s + (i ? 66 : 12))
	};
}
// src/motion/highlight.ts
function rd(e = {}) {
	let t = c(), n = c(), r = c(), i = c(), o = c(0), s = [
		t,
		n,
		r,
		i
	], l, u = !1, d = (e, t) => {
		let n = [
			e.x,
			e.y,
			e.width,
			e.height
		];
		s.forEach((e, r) => {
			let i = n[r] ?? 0;
			t ? a(e, i, j.slide) : g(e, i);
		});
	};
	return {
		target(s, c) {
			if (!s) {
				u && a(o, 0, j.fade), u = !1, l = void 0;
				return;
			}
			let f = e.reducedMotion?.() ?? !1;
			if (o.value < .01 && !u) d(s, !1);
			else if (c !== void 0 && c === l) {
				let e = s.x - t.target, o = s.y - n.target;
				(e !== 0 || o !== 0 || s.width !== r.target || s.height !== i.target) && (t.value += e, n.value += o, t.target = s.x, n.target = s.y, t.active || g(t, s.x), n.active || g(n, s.y), a(r, s.width, j.slide), a(i, s.height, j.slide), f && d(s, !1));
			} else d(s, !f);
			l = c, u || a(o, 1, j.fade), u = !0;
		},
		advance(e) {
			let a = !1;
			for (let t of s) a = h(t, e) || a;
			a = h(o, e) || a;
			let c = (e, t) => {
				let n = e.target - e.value;
				return e.velocity * n <= 0 ? 0 : Math.sign(n) * Math.min(Math.abs(n), Math.abs(e.velocity) * j.leadSeconds, t * j.maxLead);
			}, l = c(t, r.value), u = c(n, i.value);
			return {
				rect: {
					x: t.value + Math.min(l, 0),
					y: n.value + Math.min(u, 0),
					width: r.value + Math.abs(l),
					height: i.value + Math.abs(u)
				},
				alpha: Math.max(0, Math.min(1, o.value)),
				moving: a
			};
		}
	};
}
var id = (e, t, n = null, r = null) => {
	if (e.alpha <= .001) return [];
	let i = A(t, e.rect), a = r ? y(e.rect, r.size, r.radii, i) : i;
	return [Q("pill", e.rect, a, {
		alpha: e.alpha,
		tint: n
	})];
}, ad = {
	width: 37,
	height: 24
};
function od(e = {}) {
	let t = T(!0), n = du(), r = !1;
	return {
		get pressed() {
			return r;
		},
		save() {
			let e = [t.save(), n.save()];
			return () => {
				for (let t of e) t();
			};
		},
		press(e) {
			r || (r = !0, t.press(e));
		},
		release(e) {
			r && (r = !1, t.release(e));
		},
		advance(i, a, o, s = ad) {
			let c = e.reducedMotion?.() ?? !1;
			if (c ? t.reset(r) : t.advance(a), c || !t.raised && !t.moving) n.reset();
			else {
				let r = e.kind === "slider";
				n.advance(i, o, s.width * (t.raised ? r ? 1.55 : 58 / 37 : 1), s.height * (t.raised ? r ? 1.55 : 115 / 72 : 1));
			}
			return {
				progress: t.progress,
				stretch: n.sx - 1,
				...t.expansion !== t.progress && { expansion: t.expansion },
				...(n.sy !== 1 || n.sx !== 1) && { crossScale: n.sy },
				...n.offset !== 0 && { lensOffset: n.offset },
				moving: t.moving || n.moving
			};
		}
	};
}
function sd(e, t, n = !1, r = "switch") {
	let i = n ? e.height : e.width, a = n ? e.width : e.height, o = t.lensOffset ?? 0, s = t.expansion ?? t.progress, c = (r === "slider" ? .275 : 10.5 / 37) * i * s, l = (r === "slider" ? .275 : 43 / 144) * a * s, u = n ? {
		x: -l,
		y: o - c,
		width: e.width + l * 2,
		height: e.height + c * 2
	} : {
		x: o - c,
		y: -l,
		width: e.width + c * 2,
		height: e.height + l * 2
	}, d = 1 + t.stretch, f = t.crossScale ?? 1 / d;
	return n ? k(u, f, d) : k(u, d, f);
}
function cd(e, t, n = !1, r = "switch") {
	if (t.progress <= .001) return [];
	let i = sd(e, t, n, r);
	return [Q(r === "slider" ? "slider" : "thumb", i, A("capsule", i), {
		alpha: Math.min(1, t.progress),
		lift: t.progress,
		expansion: r === "switch" ? t.expansion : void 0
	})];
}
// src/motion/switch.ts
function ld(e, n = {}) {
	let r = {
		width: 0,
		travel: 0,
		rtl: !1
	}, i = e, s = c(+!!e), l = od(n), u = c(Number(e)), d = null, f = () => n.reducedMotion?.() ?? !1, p = 0;
	function m(e) {
		s.target !== e && (p += 1), f() ? g(s, e) : s.target !== e && a(s, e, t.travel);
	}
	function _(e) {
		u.target !== Number(e) && a(u, Number(e), e ? t.wellOn : t.wellOff, 0);
	}
	return {
		get pressed() {
			return l.pressed;
		},
		get revision() {
			return p;
		},
		save() {
			let e = [ee([s, u]), l.save()];
			return () => {
				for (let t of e) t();
			};
		},
		layout(e) {
			p += 1, r = e;
		},
		setChecked(e, t = !0) {
			i = e, d || (t ? (m(Number(e)), _(e)) : (p += 1, g(s, Number(e)), g(u, Number(e))));
		},
		press(e, t) {
			d || (p += 1, d = {
				x: e,
				anchor: e,
				start: i,
				moved: !1,
				landing: i
			}, l.press(t));
		},
		drag(e) {
			if (!d || r.travel <= 0) return;
			let n = r.rtl ? -1 : 1, i = (e - d.x) * n;
			d.moved ||= Math.abs(i) > t.tapSlop, (e - d.anchor) * n * (d.landing ? -1 : 1) > t.dragCommit && (d.landing = !d.landing, d.anchor = e, _(d.landing));
			let a = Number(d.start) * r.travel + i, s = o(a, 0, r.travel);
			m((s + (f() ? 0 : S(a - s, t.pullLimit))) / r.travel);
		},
		release(e, t) {
			if (!d) return null;
			let n = e ? d.moved ? d.landing : !i : i;
			return p += 1, d = null, l.release(t), m(Number(n)), _(n), e ? n : null;
		},
		advance(e, t) {
			f() && (g(s, s.target), g(u, u.target)), h(s, e), h(u, e), Math.abs(u.value - u.target) < .001 && Math.abs(u.velocity) < .01 && g(u, u.target);
			let n = s.value * r.travel * (r.rtl ? -1 : 1), a = l.advance(e, t, n, r.thumbSize);
			return {
				...a,
				position: s.value,
				offset: n,
				well: u.value,
				on: d?.landing ?? i,
				moving: s.active || u.active || a.moving
			};
		}
	};
}
// src/motion/slider.ts
function ud(e = {}) {
	let t = od({
		...e,
		kind: "slider"
	}), n = c(), r = 1, i = !1, s = p.follow, l = !1, u = 1e400, d = !1, f = !1, m = null, _ = 0;
	return {
		get pressed() {
			return t.pressed;
		},
		get revision() {
			return _;
		},
		save() {
			let e = [ee([n]), t.save()], r = {
				initialized: l,
				upperLimit: u,
				returning: d,
				seeking: f,
				seekTarget: m
			};
			return () => {
				for (let t of e) t();
				({initialized: l, upperLimit: u, returning: d, seeking: f, seekTarget: m} = r);
			};
		},
		press(e, n = !1, a = !1, c, l = !1) {
			if (t.pressed) return;
			_ += 1;
			let u = c !== void 0 && Number.isFinite(c) ? o(c, 0, 2) : +!a;
			i = u === 0, s = {
				...p.follow,
				response: Math.max(.001, p.follow.response * u)
			}, r = n ? -1 : 1, d = !1, f = l, m = null, t.press(e);
		},
		project(t, a, s) {
			let c = p.projection * t * r;
			return !l || i || e.reducedMotion?.() || a <= 0 || s <= 0 || Math.abs(c) < p.minimumProjection ? null : o(n.value / a + c / s, 0, 1);
		},
		release(e) {
			_ += 1, d = !0, t.release(e);
		},
		advance(c, _, v, y = 0, b, x = 1e400) {
			let C = e.reducedMotion?.() ?? !1, w = !i && Number.isFinite(x) && x > 0 && b ? (x + b.width) / x : 1, T = v + (t.pressed && !C ? y / w : 0);
			if (f && (m ??= T, T !== m && (f = !1)), !l || C || i || !t.pressed && !n.active && !d && !f) g(n, T);
			else if (T !== n.target) {
				let e = f ? p.seek : s;
				a(n, T, e);
			}
			l = !0, t.pressed || (d = !1, f = !1), h(n, c), Number.isFinite(x) ? u = x : y > 0 ? u = v : v > u && (u = 1e400);
			let E = o(n.value, 0, u), D = S((n.value - E) * w, p.pullLimit), O = t.advance(c, _, (E + D * (p.drift + p.stretch / 2)) * r, b);
			return {
				...O,
				position: E,
				pull: D,
				lensOffset: O.lensOffset ?? 0,
				moving: n.active || O.moving
			};
		}
	};
}
export { B as C, te as S, tt as T, eu as _, cd as a, oi as b, ed as c, cu as d, su as f, tu as g, Q as h, sd as i, $ as l, au as m, ld as n, rd as o, lu as p, od as r, id as s, ud as t, td as u, uo as v, de as w, ni as x, si as y };
