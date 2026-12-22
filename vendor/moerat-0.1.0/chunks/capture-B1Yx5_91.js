import { C as e, S as t, _ as n, b as r, x as i } from "./scene-BctPHG_I.js";
import { M as a } from "./styles-GBgQeC-w.js";
// src/capture/snapshot.ts
var o = /* @__PURE__ */ new WeakSet();
function s(e) {
	let t = e.transferToImageBitmap();
	return o.add(t), t;
}
function c(e) {
	return o.has(e);
}
// src/capture/bitmaps.ts
var l = 8388608, u = 512, d = class {
	onReady;
	byKey = /* @__PURE__ */ new Map();
	idle = /* @__PURE__ */ new Set();
	idleDrawn = /* @__PURE__ */ new Set();
	drawn = /* @__PURE__ */ new WeakSet();
	idlePixels = 0;
	nextId = 1;
	uploads = /* @__PURE__ */ new Map();
	releases = [];
	sent = /* @__PURE__ */ new Set();
	disposed = !1;
	producing = 0;
	constructor(e) {
		this.onReady = e;
	}
	get(e) {
		let t = this.byKey.get(e);
		return t && this.wake(t), t;
	}
	wake(e) {
		(this.idle.delete(e) || this.idleDrawn.delete(e)) && (this.idlePixels -= e.width * e.height);
	}
	create(e, t, n) {
		let r = {
			key: e,
			keep: n,
			bitmap: this.nextId++,
			state: "pending",
			width: 0,
			height: 0,
			refs: 0,
			waiting: /* @__PURE__ */ new Set(),
			owned: t,
			meta: null,
			generation: 0
		};
		return t || this.byKey.set(e, r), r;
	}
	putSync(e, t) {
		let n = this.create(e, !1, !0);
		return this.drawn.add(n), this.ready(n, t), n;
	}
	putAsync(e, t) {
		let n = this.create(e, !1, !0);
		return this.producing += 1, t().then((t) => {
			if (--this.producing, !t) return this.fail(n);
			this.disposed || this.byKey.get(e) !== n ? t.close() : (this.ready(n, t), this.onReady(n));
		}, () => {
			--this.producing, this.fail(n);
		}), n;
	}
	get busy() {
		return this.producing > 0;
	}
	owned(e) {
		return this.create(e, !0, !1);
	}
	replace(e, t) {
		if (this.disposed) {
			t.close();
			return;
		}
		let n = e.state === "ready", r = e.width !== t.width || e.height !== t.height;
		this.ready(e, t), r && n && (e.generation += 1), (!n || r) && this.onReady(e);
	}
	ready(e, t) {
		e.state = "ready", e.width = t.width, e.height = t.height;
		let n = this.uploads.get(e.bitmap);
		n && n !== t && n.close(), this.uploads.set(e.bitmap, t);
	}
	fail(e) {
		e.state = "failed", e.waiting.clear(), !this.disposed && e.refs && this.onReady(e);
	}
	acquire(e) {
		e.refs += 1, e.refs === 1 && this.wake(e);
	}
	release(e) {
		--e.refs, e.refs > 0 || e.owned || (e.refs = 0, e.state === "failed" ? this.byKey.delete(e.key) : e.keep ? ((this.drawn.has(e) ? this.idleDrawn : this.idle).add(e), this.idlePixels += e.width * e.height, this.trim(l, u)) : this.free(e));
	}
	trim(e, t) {
		for (let n of [this.idleDrawn, this.idle]) for (let r of n) {
			if (this.idlePixels <= e && this.idle.size + this.idleDrawn.size <= t) return;
			n.delete(r), this.idlePixels -= r.width * r.height, this.free(r);
		}
	}
	drop(e) {
		this.free(e);
	}
	free(e) {
		this.byKey.get(e.key) === e && this.byKey.delete(e.key), e.waiting.clear();
		let t = this.uploads.get(e.bitmap);
		t && (t.close(), this.uploads.delete(e.bitmap)), this.sent.delete(e.bitmap) && this.releases.push(e.bitmap), e.state = "failed";
	}
	hasPending() {
		return this.uploads.size > 0 || this.releases.length > 0;
	}
	take() {
		let e = [], t = [];
		for (let [n, r] of this.uploads) e.push({
			id: n,
			image: r,
			snapshot: c(r)
		}), t.push(r), this.sent.add(n);
		this.uploads = /* @__PURE__ */ new Map();
		let n = this.releases;
		return this.releases = [], {
			bitmaps: e,
			transfer: t,
			releases: n
		};
	}
	dispose() {
		this.disposed = !0;
		for (let e of this.uploads.values()) e.close();
		this.uploads.clear(), this.byKey.clear(), this.idle.clear(), this.idleDrawn.clear();
	}
}, f = [
	0,
	0,
	0,
	0
], p = (e) => {
	let t = Number.parseFloat(e);
	return Number.isFinite(t) ? t : 0;
};
function m(e, t) {
	let n = [], r = 0, i = "", a = 0;
	for (let o = 0; o < e.length; o += 1) {
		let s = e[o];
		if (i) s === i && (i = "");
		else if (s === "\"" || s === "'") i = s;
		else if (s === "(") r += 1;
		else if (s === ")") --r;
		else if (r === 0 && (t === " " ? s === " " || s === "\n" || s === "	" : s === t)) {
			let t = e.slice(a, o).trim();
			t && n.push(t), a = o + 1;
		}
	}
	let o = e.slice(a).trim();
	return o && n.push(o), n;
}
function h(e, t) {
	let n = /^(-?[\d.]+(?:e-?\d+)?)(px|%)?$/i.exec(e);
	if (!n) return null;
	let r = Number.parseFloat(n[1] ?? "");
	return Number.isFinite(r) ? n[2] === "%" ? r / 100 * t : r : null;
}
function g(e, t, n) {
	if (e === "0px" || e === "") return [0, 0];
	let [r = "0", i = r] = e.split(" ");
	return [Math.max(0, h(r, t) ?? p(r)), Math.max(0, h(i, n) ?? p(i))];
}
function _(e, t, n, r) {
	let i = e.borderTopLeftRadius, a = e.borderTopRightRadius, o = e.borderBottomRightRadius, s = e.borderBottomLeftRadius;
	if (i === "0px" && a === "0px" && o === "0px" && s === "0px") return f;
	let c = g(i, t, n), l = g(a, t, n), u = g(o, t, n), d = g(s, t, n), p = 1, m = (e, t) => {
		e > t && e > 0 && (p = Math.min(p, t / e));
	};
	m(c[0] + l[0], t), m(d[0] + u[0], t), m(c[1] + d[1], n), m(l[1] + u[1], n);
	let h = (e) => Math.min(e[0], e[1]) * p * r;
	return [
		h(c),
		h(l),
		h(u),
		h(d)
	];
}
function v(e, t, n, r, i) {
	return [
		Math.max(0, e[0] - Math.max(t, i)),
		Math.max(0, e[1] - Math.max(t, n)),
		Math.max(0, e[2] - Math.max(r, n)),
		Math.max(0, e[3] - Math.max(r, i))
	];
}
function y(e, t, n, r, i) {
	return {
		x: e.x + i,
		y: e.y + t,
		width: Math.max(0, e.width - i - n),
		height: Math.max(0, e.height - t - r)
	};
}
var b = (e) => /^-?[\d.]+(?:e-?\d+)?(px)?$/i.test(e);
function x(t, n) {
	if (t === "none" || t === "") return [];
	let r = [];
	for (let i of m(t, ",")) {
		let t = m(i, " ");
		if (t.includes("inset")) continue;
		let a = [], o = "";
		for (let e of t) b(e) ? a.push(p(e) * n) : o = o ? `${o} ${e}` : e;
		let s = e(o || "currentcolor");
		!s || s[3] <= 0 || a.length < 2 || r.push({
			x: a[0] ?? 0,
			y: a[1] ?? 0,
			blur: Math.max(0, a[2] ?? 0),
			spread: a[3] ?? 0,
			color: s
		});
	}
	return r;
}
function S(t) {
	if (t === "none" || t === "") return [];
	let n = [];
	for (let r of m(t, ",")) {
		let t = [], i = "";
		for (let e of m(r, " ")) b(e) ? t.push(p(e)) : i = i ? `${i} ${e}` : e;
		let a = e(i || "currentcolor");
		!a || a[3] <= 0 || n.push([
			t[0] ?? 0,
			t[1] ?? 0,
			Math.max(0, t[2] ?? 0),
			i
		]);
	}
	return n.slice(0, 4);
}
var C = /^matrix\(([^,]+),\s*([^,]+),\s*([^,]+),\s*([^,]+),/, w = /^matrix3d\(([^,]+),\s*([^,]+),\s*([^,]+),\s*[^,]+,\s*([^,]+),\s*([^,]+),/;
function T(e, t, n) {
	let r = 1;
	if (e !== "none") {
		let t = C.exec(e);
		if (t) r = Math.hypot(Number(t[1]), Number(t[2])) || 1;
		else {
			let t = w.exec(e);
			t && (r = Math.hypot(Number(t[1]), Number(t[2])) || 1);
		}
	}
	if (t !== "none" && t !== "") {
		let e = Number.parseFloat(t);
		Number.isFinite(e) && e > 0 && (r *= t.trim().split(/\s+/)[0]?.endsWith("%") ? e / 100 : e);
	}
	if (n && n !== "1" && n !== "normal") {
		let e = Number.parseFloat(n);
		Number.isFinite(e) && e > 0 && (r *= n.endsWith("%") ? e / 100 : e);
	}
	return r;
}
var E = (e, t, n = .01) => Math.abs(e.x - t.x) < n && Math.abs(e.y - t.y) < n && Math.abs(e.width - t.width) < n && Math.abs(e.height - t.height) < n, D = (e, t) => e.x < t.x + t.width && t.x < e.x + e.width && e.y < t.y + t.height && t.y < e.y + e.height, O = (e, t) => t.x >= e.x && t.y >= e.y && t.x + t.width <= e.x + e.width && t.y + t.height <= e.y + e.height, k = (e, t, n) => ({
	x: e.x - t,
	y: e.y - n,
	width: e.width + t * 2,
	height: e.height + n * 2
}), A = (e, t, n) => ({
	x: e.x + t,
	y: e.y + n,
	width: e.width,
	height: e.height
}), j = /* @__PURE__ */ new Float32Array(24), M = (e, t) => e[0] === t[0] && e[1] === t[1] && e[2] === t[2] && e[3] === t[3], ee = class {
	scrollers = /* @__PURE__ */ new Map();
	scrollerOf = /* @__PURE__ */ new WeakMap();
	clips = /* @__PURE__ */ new Map();
	clipOf = /* @__PURE__ */ new WeakMap();
	nextScroller = 2;
	nextClip = 1;
	changedScrollers = /* @__PURE__ */ new Set();
	changedClips = /* @__PURE__ */ new Set();
	chains = /* @__PURE__ */ new Map();
	constructor() {
		this.scrollers.set(0, this.state(0, null, -1, 1)), this.scrollers.set(1, this.state(1, null, 0, 1)), this.changedScrollers.add(1);
	}
	state(e, t, n, r) {
		let i = t ? {
			x: t.scrollLeft,
			y: t.scrollTop
		} : e === 0 ? {
			x: scrollX,
			y: scrollY
		} : {
			x: 0,
			y: 0
		};
		return {
			id: e,
			el: t,
			parent: n,
			baseX: i.x,
			baseY: i.y,
			zoom: r,
			cull: null,
			clip: 0,
			sticky: /* @__PURE__ */ new Set(),
			moved: !1
		};
	}
	begin() {
		this.chains.clear();
	}
	own(e) {
		let t = this.scrollers.get(e);
		if (!t) return {
			x: 0,
			y: 0
		};
		if (e === 0) return {
			x: scrollX - t.baseX,
			y: scrollY - t.baseY
		};
		if (e === 1) {
			let e = this.own(0);
			return {
				x: -e.x,
				y: -e.y
			};
		}
		let n = t.el;
		return n ? {
			x: (n.scrollLeft - t.baseX) * t.zoom,
			y: (n.scrollTop - t.baseY) * t.zoom
		} : {
			x: 0,
			y: 0
		};
	}
	chain(e) {
		let t = this.chains.get(e);
		if (t) return t;
		let n = 0, r = 0, i = 0;
		for (let t = e; t >= 0 && i < 64; i += 1) {
			let e = this.own(t);
			n += e.x, r += e.y, t = this.scrollers.get(t)?.parent ?? -1;
		}
		let a = {
			x: n,
			y: r
		};
		return this.chains.set(e, a), a;
	}
	normalise(e, t) {
		let n = this.chain(t);
		return {
			x: e.left + n.x,
			y: e.top + n.y,
			width: e.width,
			height: e.height
		};
	}
	scrollerFor(e) {
		let t = this.scrollerOf.get(e);
		return t === void 0 ? void 0 : this.scrollers.get(t);
	}
	ensureScroller(e, t, n, r) {
		let i = this.scrollerOf.get(e), a = i === void 0 ? void 0 : this.scrollers.get(i);
		return a ? a.parent !== t && (a.parent = t, this.changedScrollers.add(a.id), this.chains.clear()) : (a = this.state(this.nextScroller++, e, t, n), this.scrollers.set(a.id, a), this.scrollerOf.set(e, a.id), this.changedScrollers.add(a.id)), a.zoom = n, a.clip = r, a;
	}
	ensureClip(e, t, n, r, i) {
		let a = this.clipOf.get(e), o = a === void 0 ? void 0 : this.clips.get(a);
		if (o) return o.parent === t && o.scroller === n && E(o.rect, r) && M(o.radii, i) || (o.parent = t, o.scroller = n, o.rect = r, o.radii = i, this.changedClips.add(o.id)), o.id;
		let s = this.nextClip++;
		return this.clips.set(s, {
			id: s,
			el: e,
			parent: t,
			scroller: n,
			rect: r,
			radii: i
		}), this.clipOf.set(e, s), this.changedClips.add(s), s;
	}
	clipRect(e) {
		return this.clips.get(e)?.rect ?? null;
	}
	clipScroller(e) {
		return this.clips.get(e)?.scroller ?? 0;
	}
	shiftClip(e, t, n) {
		let r = this.clips.get(e);
		r && (r.rect = {
			x: r.rect.x + t,
			y: r.rect.y + n,
			width: r.rect.width,
			height: r.rect.height
		}, this.changedClips.add(e));
	}
	deltas() {
		let e = new Float32Array(this.scrollers.size * 3);
		return this.fillDeltas(e), e;
	}
	movedFrom(e) {
		if (e.length !== this.scrollers.size * 3) return !0;
		j.length < e.length && (j = new Float32Array(e.length)), this.fillDeltas(j);
		for (let t = 0; t < e.length; t += 1) if (j[t] !== e[t]) return !0;
		return !1;
	}
	fillDeltas(e) {
		let t = scrollX, n = scrollY, r = this.scrollers.get(0), i = 0;
		for (let a of this.scrollers.values()) {
			let o, s;
			a.id === 0 ? (o = t - a.baseX, s = n - a.baseY) : a.id === 1 ? (o = r ? r.baseX - t : 0, s = r ? r.baseY - n : 0) : a.el ? (o = (a.el.scrollLeft - a.baseX) * a.zoom, s = (a.el.scrollTop - a.baseY) * a.zoom) : (o = 0, s = 0), e[i] = a.id, e[i + 1] = o, e[i + 2] = s, i += 3;
		}
	}
	prune() {
		for (let [e, t] of this.scrollers) t.el && !t.el.isConnected && (this.scrollers.delete(e), this.scrollerOf.delete(t.el));
		for (let [e, t] of this.clips) t.el.isConnected || (this.clips.delete(e), this.clipOf.delete(t.el), this.changedClips.delete(e));
	}
	hasChanges() {
		return this.changedScrollers.size > 0 || this.changedClips.size > 0;
	}
	take(e) {
		let t = [], n = [], r = e ? this.scrollers.keys() : this.changedScrollers.values();
		for (let e of r) {
			let n = this.scrollers.get(e);
			n && e !== 0 && t.push({
				id: e,
				parent: n.parent
			});
		}
		let i = e ? this.clips.keys() : this.changedClips.values();
		for (let e of i) {
			let t = this.clips.get(e);
			t && n.push({
				id: e,
				parent: t.parent,
				scroller: t.scroller,
				rect: t.rect,
				radii: t.radii
			});
		}
		return this.changedScrollers.clear(), this.changedClips.clear(), {
			scrollers: t,
			clips: n
		};
	}
};
// src/capture/order.ts
function te(e) {
	let t = [], n = [];
	N(e, t, n);
	for (let e = 0; e < n.length; e += 1) {
		let r = n[e];
		r && N(r, t, n);
	}
	return t;
}
function N(e, t, n) {
	for (let n of e.drafts) t.push(n);
	let r = [], i = [];
	ne(e, i, r, n), r.length > 1 && r.sort((e, t) => e.z - t.z);
	let a = 0;
	for (; a < r.length && (r[a]?.z ?? 0) < 0; a += 1) P(r[a], t, n);
	for (let e of i) t.push(e);
	for (; a < r.length; a += 1) P(r[a], t, n);
}
function P(e, t, n) {
	if (e.context) N(e, t, n);
	else {
		for (let n of e.drafts) t.push(n);
		ne(e, t, null, n);
	}
}
function ne(e, t, n, r) {
	for (let i of e.children) if (i.kind === "text") for (let e of i.drafts) t.push(e);
	else if (i.state === "drawn") {
		if (i.top) r.push(i);
		else if (i.layered) n && (n.push(i), i.context || F(i, n));
		else {
			for (let e of i.drafts) t.push(e);
			ne(i, t, n, r);
		}
	}
}
function F(e, t) {
	for (let n of e.children) n.kind === "text" || n.state !== "drawn" || n.top || (n.layered ? (t.push(n), n.context || F(n, t)) : F(n, t));
}
var I = 1024, L = 1e-4, R = 1e12;
function z(e, t) {
	let n = e.length, r = [], i = new Int32Array(n).fill(-1);
	for (let t = 0; t < n; t += 1) {
		let n = e[t]?.order ?? NaN;
		if (!Number.isFinite(n) || Math.abs(n) > R) continue;
		let a = 0, o = r.length;
		for (; a < o;) {
			let t = a + o >> 1;
			(e[r[t] ?? 0]?.order ?? 0) < n ? a = t + 1 : o = t;
		}
		a > 0 && (i[t] = r[a - 1] ?? -1), r[a] = t;
	}
	let a = new Uint8Array(n);
	for (let e = r.length ? r[r.length - 1] ?? -1 : -1; e >= 0; e = i[e] ?? -1) a[e] = 1;
	let o = (e, n) => {
		e.order !== n && (e.order = n, t(e));
	}, s = (t, n, r, i) => {
		let a = n - t, s, c;
		if (a <= 0) return !0;
		if (!Number.isFinite(r) && !Number.isFinite(i)) s = 0, c = I;
		else if (!Number.isFinite(r)) s = i - I * (a + 1), c = I;
		else if (!Number.isFinite(i)) s = r, c = I;
		else if (c = (i - r) / (a + 1), s = r, c < L) return !1;
		for (let n = 0; n < a; n += 1) {
			let r = e[t + n];
			r && o(r, s + c * (n + 1));
		}
		return !0;
	}, c = !0, l = -1, u = -1e400;
	for (let t = 0; t < n && c; t += 1) {
		if (!a[t]) continue;
		let n = e[t]?.order ?? 0;
		c = s(l + 1, t, u, n), l = t, u = n;
	}
	if (!(c &&= s(l + 1, n, u, 1e400))) for (let t = 0; t < n; t += 1) {
		let n = e[t];
		n && o(n, (t + 1) * I);
	}
}
// src/capture/ledger.ts
var B = class {
	store;
	live = /* @__PURE__ */ new Map();
	sent = /* @__PURE__ */ new Map();
	touched = /* @__PURE__ */ new Map();
	retired = /* @__PURE__ */ new Set();
	released = [];
	structural = !1;
	upserts = /* @__PURE__ */ new Map();
	removes = /* @__PURE__ */ new Set();
	constructor(e) {
		this.store = e;
	}
	adopt(e) {
		let t = this.touched.get(e.key) ?? this.live.get(e.key);
		t && !Number.isFinite(e.order) && (e.order = t.order), this.touched.set(e.key, e), e.kind === "bitmap" && this.store.acquire(e.res), t && Number.isFinite(e.order) || (this.structural = !0);
	}
	retire(e) {
		this.touched.get(e.key) === e && this.touched.delete(e.key), this.retired.add(e.key), e.kind === "bitmap" && this.released.push(e.res);
	}
	markStructural() {
		this.structural = !0;
	}
	touch(e) {
		this.touched.set(e.key, e);
	}
	get pending() {
		return this.touched.size > 0 || this.retired.size > 0 || this.upserts.size > 0 || this.removes.size > 0;
	}
	commit(e) {
		this.structural && e && z(te(e), (e) => this.touched.set(e.key, e));
		for (let e of this.retired) !this.touched.has(e) && this.live.has(e) && (this.live.delete(e), this.upserts.delete(e), this.sent.delete(e) && this.removes.add(e));
		for (let e of this.touched.values()) this.live.set(e.key, e), this.emit(e);
		for (let e of this.released) this.store.release(e);
		this.touched.clear(), this.retired.clear(), this.released.length = 0, this.structural = !1;
	}
	ready(e) {
		let t = [...e.waiting];
		e.waiting.clear();
		for (let n of t) {
			let t = this.live.get(n);
			t && t.kind === "bitmap" && t.res === e && this.emit(t);
		}
	}
	emit(e) {
		if (!Number.isFinite(e.order)) return;
		if (e.kind === "bitmap" && e.res.state !== "ready") {
			e.res.state === "pending" && e.res.waiting.add(e.key);
			return;
		}
		let t = V(e), n = this.sent.get(e.key);
		n && re(n, t) || (this.sent.set(e.key, t), this.upserts.set(e.key, t), this.removes.delete(e.key));
	}
	take() {
		let e = [...this.upserts.values()], t = [...this.removes];
		return this.upserts.clear(), this.removes.clear(), {
			upsert: e,
			remove: t
		};
	}
	clearSent() {
		this.sent.clear(), this.upserts.clear(), this.removes.clear();
	}
};
function V(e) {
	let t = {
		key: e.key,
		owner: e.owner,
		order: e.order,
		scroller: e.scroller,
		clip: e.clip,
		opacity: e.opacity,
		rect: e.rect,
		radii: e.radii
	};
	return e.kind === "box" ? {
		kind: "box",
		...t,
		fill: e.fill,
		border: e.border,
		borderColor: e.borderColor,
		shadows: e.shadows
	} : {
		kind: "bitmap",
		...t,
		bitmap: e.res.bitmap,
		source: e.source
	};
}
var H = (e, t) => Math.abs(e - t) < .001;
function re(e, t) {
	return e.kind !== t.kind || e.owner !== t.owner || e.order !== t.order || e.scroller !== t.scroller || e.clip !== t.clip || !H(e.opacity, t.opacity) || !H(e.rect.x, t.rect.x) || !H(e.rect.y, t.rect.y) || !H(e.rect.width, t.rect.width) || !H(e.rect.height, t.rect.height) || e.radii.some((e, n) => !H(e, t.radii[n] ?? 0)) ? !1 : e.kind === "bitmap" && t.kind === "bitmap" ? e.bitmap === t.bitmap && H(e.source.x, t.source.x) && H(e.source.y, t.source.y) && H(e.source.width, t.source.width) && H(e.source.height, t.source.height) : e.kind === "box" && t.kind === "box" && e.fill.every((e, n) => e === t.fill[n]) && e.borderColor.every((e, n) => e === t.borderColor[n]) && e.border.every((e, n) => H(e, t.border[n] ?? 0)) && e.shadows.length === t.shadows.length && e.shadows.every((e, n) => {
		let r = t.shadows[n];
		return !!r && e.x === r.x && e.y === r.y && e.blur === r.blur && e.spread === r.spread && e.color.every((e, t) => e === r.color[t]);
	});
}
// src/capture/media.ts
var U = /* @__PURE__ */ new Map(), W;
function G(e) {
	if (!(W ??= new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: !0 }))) return !1;
	try {
		return W.clearRect(0, 0, 1, 1), W.drawImage(e, 0, 0, 1, 1, 0, 0, 1, 1), W.getImageData(0, 0, 1, 1), !0;
	} catch {
		return W = void 0, !1;
	}
}
var K = (e) => {
	if (e.startsWith("data:") || e.startsWith("blob:")) return !0;
	try {
		return new URL(e, location.href).origin === location.origin;
	} catch {
		return !1;
	}
}, ie = (e) => /\.(?:jpe?g|png|webp|avif|gif)(?:[?#]|$)/i.test(e), ae = (e) => /^data:image\/svg\+xml[;,]/i.test(e);
function oe(e, t) {
	if (K(t) && !ae(t) || e.crossOrigin !== null && ie(t)) return !0;
	let n = `${e.crossOrigin ?? ""}|${t}`, r = U.get(n);
	if (r !== void 0) return r;
	let i = G(e);
	return U.size > 2048 && U.clear(), U.set(n, i), i;
}
function se(e) {
	if (e.srcObject) return !0;
	let t = e.currentSrc || e.src;
	return t ? K(t) || e.crossOrigin !== null : !1;
}
var ce = /* @__PURE__ */ new WeakSet();
function le(e) {
	return !ce.has(e);
}
function ue(e, t, n) {
	if (!e) return t / 2;
	switch (e) {
		case "left":
		case "top": return 0;
		case "right":
		case "bottom": return t;
		case "center": return t / 2;
	}
	let r = /^calc\(\s*(-?[\d.]+)%\s*([+-])\s*(-?[\d.]+)px\s*\)$/.exec(e);
	if (r) {
		let e = Number(r[3]) * n;
		return Number(r[1]) / 100 * t + (r[2] === "-" ? -e : e);
	}
	return e.endsWith("%") ? Number.parseFloat(e) / 100 * t : (h(e, t) ?? t / 2) * (e.endsWith("px") ? n : 1);
}
function de(e, t, n, r, i) {
	let a = r.width, o = r.height;
	if (!(a > 0 && o > 0 && n.width > 0 && n.height > 0)) return null;
	let s = n.width, c = n.height, l = Math.min(n.width / a, n.height / o), u = Math.max(n.width / a, n.height / o);
	switch (e) {
		case "contain":
			s = a * l, c = o * l;
			break;
		case "cover":
			s = a * u, c = o * u;
			break;
		case "none":
			s = a * i, c = o * i;
			break;
		case "scale-down": {
			let e = Math.min(l, i);
			s = a * e, c = o * e;
		}
	}
	let [d = "50%", f = "50%"] = m(t, " "), p = n.x + ue(d, n.width - s, i), h = n.y + ue(f, n.height - c, i), g = Math.max(n.x, p), _ = Math.max(n.y, h), v = Math.min(n.x + n.width, p + s), y = Math.min(n.y + n.height, h + c);
	if (v <= g || y <= _) return null;
	let b = a / s, x = o / c;
	return {
		dest: {
			x: g,
			y: _,
			width: v - g,
			height: y - _
		},
		source: {
			x: (g - p) * b,
			y: (_ - h) * x,
			width: (v - g) * b,
			height: (y - _) * x
		},
		object: {
			width: s,
			height: c
		}
	};
}
var et = 4096;
function tt(e, t, n, r) {
	let i = Math.max(1, t.width * n), a = r ? i / e.width : Math.min(1, i / e.width);
	return a = Math.min(a, et / e.width, et / e.height), {
		width: Math.max(1, Math.round(e.width * a)),
		height: Math.max(1, Math.round(e.height * a))
	};
}
var nt = (e) => /\.svgz?(\?|#|$)/i.test(e) || e.startsWith("data:image/svg");
function q(e, t) {
	let n = nt(e.currentSrc || e.src);
	return e.naturalWidth > 0 && e.naturalHeight > 0 ? {
		width: e.naturalWidth,
		height: e.naturalHeight,
		vector: n
	} : {
		width: Math.max(1, t.width),
		height: Math.max(1, t.height),
		vector: !0
	};
}
async function rt(e, t, n) {
	try {
		let r = await createImageBitmap(e, {
			resizeWidth: t,
			resizeHeight: n,
			resizeQuality: "high",
			premultiplyAlpha: "premultiply"
		});
		return e instanceof HTMLImageElement || G(r) ? r : (r.close(), e instanceof HTMLCanvasElement && ce.add(e), null);
	} catch {
		try {
			let r = new OffscreenCanvas(t, n), i = r.getContext("2d");
			if (!i) return null;
			i.drawImage(e, 0, 0, t, n);
			let a = s(r);
			return G(a) ? a : (a.close(), null);
		} catch {
			return null;
		}
	}
}
var it = 512, J = /* @__PURE__ */ new Map();
function at(e, t, n) {
	let r = J.get(e);
	if (!r) {
		if (J.size >= it) {
			for (let [e, t] of J) if (t.state !== "loading" && (J.delete(e), J.size < it)) break;
		}
		let t = new Image();
		K(e) || (t.crossOrigin = "anonymous"), t.decoding = "async";
		let n = {
			image: t,
			state: "loading",
			waiting: /* @__PURE__ */ new Map()
		};
		r = n, J.set(e, n), t.src = e, t.decode().then(() => {
			n.state = oe(t, e) ? "ready" : "failed";
			for (let [e, t] of n.waiting) t(e);
			n.waiting.clear();
		}, () => {
			n.state = "failed", n.waiting.clear();
		});
	}
	return r.state === "ready" ? r.image : (r.state === "loading" && r.waiting.set(t, n), null);
}
// src/capture/sources.ts
var ot = class {
	store;
	onFrame;
	invalidate;
	bindings = /* @__PURE__ */ new Map();
	next = 1;
	constructor(e, t, n) {
		this.store = e, this.onFrame = t, this.invalidate = n;
	}
	resourceOf(e, t) {
		let n = this.bindings.get(e);
		return n ? (t && (n.size = t), n.resource) : null;
	}
	add(e) {
		let t = this.bindings.get(e);
		if (t) return () => this.remove(e, t);
		let n = this.store.owned(`source|${this.next++}`), r = !1, i = [], a = {
			element: e,
			resource: n,
			size: null,
			busy: !1,
			stop: () => {
				r = !0;
				for (let e of i) e();
			}
		};
		this.bindings.set(e, a);
		let o = () => {
			if (r || a.busy || n.state === "ready" && n.refs === 0) return;
			let t = e instanceof HTMLVideoElement ? e : null, i = t ? {
				width: t.videoWidth,
				height: t.videoHeight
			} : {
				width: e.width,
				height: e.height
			};
			if (!(i.width > 0 && i.height > 0) || (t ? !se(t) || t.readyState < 2 : !le(e))) return;
			let o = a.size ?? i;
			a.busy = !0, rt(e, o.width, o.height).then((t) => {
				if (a.busy = !1, !t) return;
				if (r) {
					t.close();
					return;
				}
				let i = n.state === "ready" && (n.width !== t.width || n.height !== t.height), o = n.state !== "ready";
				this.store.replace(n, t), (i || o) && this.invalidate(e), this.onFrame();
			}, () => {
				a.busy = !1;
			});
		};
		if (e instanceof HTMLVideoElement) {
			if (typeof e.requestVideoFrameCallback == "function") {
				let t = 0, n = () => {
					r || (t = e.requestVideoFrameCallback(n), o());
				};
				t = e.requestVideoFrameCallback(n), i.push(() => e.cancelVideoFrameCallback(t));
			} else {
				let t = 0, n = () => {
					t = 0, r || e.paused || e.ended || (o(), t = requestAnimationFrame(n));
				}, a = () => {
					t ||= requestAnimationFrame(n);
				};
				e.addEventListener("play", a), i.push(() => {
					e.removeEventListener("play", a), cancelAnimationFrame(t);
				}), a();
			}
			let t = () => o();
			e.addEventListener("seeked", t), e.addEventListener("loadeddata", t), i.push(() => {
				e.removeEventListener("seeked", t), e.removeEventListener("loadeddata", t);
			});
		} else {
			let t = 0, n = !0, a = () => {
				t = 0, !r && n && (o(), t = requestAnimationFrame(a));
			}, s = typeof IntersectionObserver < "u" ? new IntersectionObserver((e) => {
				(n = e.some((e) => e.isIntersecting)) && !t && (t = requestAnimationFrame(a));
			}) : null;
			s?.observe(e), i.push(() => {
				s?.disconnect(), cancelAnimationFrame(t);
			}), t = requestAnimationFrame(a);
		}
		return o(), this.invalidate(e), () => this.remove(e, a);
	}
	remove(e, t) {
		this.bindings.get(e) === t && (t.stop(), this.bindings.delete(e), this.store.drop(t.resource), this.invalidate(e));
	}
	dispose() {
		for (let e of this.bindings.values()) e.stop();
		this.bindings.clear();
	}
}, st = /* @__PURE__ */ "fill.fill-opacity.fill-rule.stroke.stroke-width.stroke-opacity.stroke-linecap.stroke-linejoin.stroke-dasharray.stroke-dashoffset.stroke-miterlimit.opacity.color.stop-color.stop-opacity.flood-color.flood-opacity.clip-rule.paint-order.vector-effect.visibility.font-family.font-size.font-weight.font-style.text-anchor.dominant-baseline.letter-spacing".split("."), ct = /* @__PURE__ */ new WeakMap(), lt = /* @__PURE__ */ new WeakMap(), ut = null;
function dt(e) {
	ct.set(e, (ct.get(e) ?? 0) + 1);
}
var en = /url\(\s*["']?#([^"')\s]+)["']?\s*\)/g;
function tn(e, t, n, r) {
	let i = [
		ct.get(e) ?? 0,
		t.color,
		t.fill,
		t.stroke,
		t.strokeWidth,
		t.opacity,
		Math.round(n * 100),
		Math.round(r * 100)
	].join("|"), a = lt.get(e);
	if (a && a.signature === i) return a.markup;
	let o = e.cloneNode(!0), s = [e, ...e.querySelectorAll("*")], c = [o, ...o.querySelectorAll("*")];
	for (let e = 0; e < s.length; e += 1) {
		let n = s[e], r = c[e];
		if (!n || !r || !(r instanceof SVGElement)) continue;
		let i = e === 0 ? t : getComputedStyle(n);
		if (i.display === "none") {
			r.setAttribute("display", "none");
			continue;
		}
		let a = e === 0 ? "" : n.getAttribute("style") ?? "";
		a && !a.trimEnd().endsWith(";") && (a += ";");
		for (let e of st) {
			let t = i.getPropertyValue(e);
			t && (a += `${e}:${t};`);
		}
		e > 0 && !n.hasAttribute("transform") && i.transform !== "none" && (a += `transform:${i.transform};transform-origin:${i.transformOrigin};transform-box:${i.transformBox};`), r.setAttribute("style", a);
	}
	o.setAttribute("xmlns", "http://www.w3.org/2000/svg"), o.setAttribute("width", `${n}`), o.setAttribute("height", `${r}`), o.removeAttribute("class");
	let l = /* @__PURE__ */ new Set();
	for (let e of o.querySelectorAll("use")) {
		let t = e.getAttribute("href") ?? e.getAttribute("xlink:href") ?? "";
		t.startsWith("#") && l.add(t.slice(1));
	}
	let u = o.outerHTML;
	for (let e of u.matchAll(en)) e[1] && l.add(e[1]);
	let d = [];
	for (let t of l) {
		if (o.querySelector(`#${CSS.escape(t)}`)) continue;
		let n = e.ownerDocument.getElementById(t);
		n && n !== e && !n.contains(e) && d.push(n.cloneNode(!0));
	}
	if (d.length) {
		let t = e.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "defs");
		for (let e of d) t.appendChild(e);
		o.insertBefore(t, o.firstChild);
	}
	ut ??= new XMLSerializer();
	let f = ut.serializeToString(o);
	return lt.set(e, {
		signature: i,
		markup: f
	}), f;
}
async function nn(e, t, n) {
	let r = new Image();
	r.decoding = "async", r.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(e)}`;
	try {
		await r.decode();
	} catch {
		return null;
	}
	let i = new OffscreenCanvas(t, n), a = i.getContext("2d");
	return a ? (a.drawImage(r, 0, 0, t, n), s(i)) : null;
}
// src/capture/text.ts
var rn = {
	"50%": "ultra-condensed",
	"62.5%": "extra-condensed",
	"75%": "condensed",
	"87.5%": "semi-condensed",
	"100%": "normal",
	"112.5%": "semi-expanded",
	"125%": "expanded",
	"150%": "extra-expanded",
	"200%": "ultra-expanded"
};
function Y(t, n) {
	let r = t.webkitTextFillColor || t.color, i = e(r);
	if (!i || i[3] <= 0) return null;
	let a = p(t.fontSize);
	if (!(a > 0)) return null;
	let o = t.fontStyle.startsWith("oblique") ? "oblique" : t.fontStyle, s = t.fontVariantCaps || "normal", c = rn[t.fontStretch] ?? (t.fontStretch.endsWith("%") ? "normal" : t.fontStretch || "normal"), l = t.fontWeight, u = `${o} ${s === "small-caps" ? "small-caps " : ""}${l} ${a}px ${t.fontFamily}`, d = t.letterSpacing === "normal" ? 0 : p(t.letterSpacing), f = t.wordSpacing === "normal" ? 0 : p(t.wordSpacing), m = t.textAlign, h = m === "justify", g = t.whiteSpace, _ = t.textTransform, v = t.direction === "rtl" ? "rtl" : "ltr", y = t.fontKerning || "auto", b = S(t.textShadow), x = Number.parseFloat(t.tabSize) || 8, C = n.map((e) => `${e.underline ? "u" : ""}${e.overline ? "o" : ""}${e.lineThrough ? "s" : ""}${e.color}/${e.thickness}/${e.offset}`).join(";");
	return {
		font: u,
		size: a,
		color: r,
		direction: v,
		letterSpacing: d,
		wordSpacing: f,
		justify: h,
		align: m,
		whiteSpace: g,
		transform: _,
		stretch: c,
		caps: s,
		kerning: y,
		shadows: b,
		decorations: n,
		tabSize: x,
		key: [
			u,
			r,
			v,
			d,
			f,
			c,
			s,
			y,
			b.map((e) => e.join(" ")).join(","),
			C
		].join("|")
	};
}
var an = null, on = "";
function sn() {
	return an ||= new OffscreenCanvas(1, 1).getContext("2d");
}
function cn(e, t) {
	e.font = t.font, e.fontKerning = t.kerning === "none" ? "none" : t.kerning === "normal" ? "normal" : "auto", e.fontStretch = t.stretch, t.caps !== "small-caps" && (e.fontVariantCaps = t.caps), e.letterSpacing = `${t.letterSpacing}px`, e.wordSpacing = `${t.wordSpacing}px`;
}
var ln = () => {
	let e = sn();
	return !!e && "letterSpacing" in e && "wordSpacing" in e;
}, un = null, dn = () => un ??= ln(), er = /* @__PURE__ */ new Map();
function tr(e) {
	let t = er.get(e.font);
	if (t) return t;
	let n = sn(), r = {
		ascent: e.size * .8,
		descent: e.size * .2,
		xHeight: e.size * .5
	};
	if (n) {
		n.font = e.font, on = "";
		let t = n.measureText("Hxg"), i = n.measureText("x"), a = t.fontBoundingBoxAscent, o = t.fontBoundingBoxDescent;
		r = {
			ascent: Number.isFinite(a) && a > 0 ? a : t.actualBoundingBoxAscent || e.size * .8,
			descent: Number.isFinite(o) && o >= 0 ? o : t.actualBoundingBoxDescent || e.size * .2,
			xHeight: i.actualBoundingBoxAscent || e.size * .5
		};
	}
	return er.size > 512 && er.clear(), er.set(e.font, r), r;
}
function X(e, t) {
	let n = sn();
	if (!n) return e.length * t.size * .5;
	on !== t.key && (cn(n, t), on = t.key);
	let r = n.measureText(e).width;
	return dn() ? r : r + t.letterSpacing * [...e].length;
}
function nr(e) {
	let t = [], n = null;
	for (let r = 0; r < e.length; r += 1) {
		let i = e[r];
		!i || i.width <= 0 || i.height <= 0 || (n && Math.min(n.bottom, i.bottom) - Math.max(n.top, i.top) > Math.min(n.bottom - n.top, i.height) * .5 ? (n.left = Math.min(n.left, i.left), n.right = Math.max(n.right, i.right), n.top = Math.min(n.top, i.top), n.bottom = Math.max(n.bottom, i.bottom)) : (n = {
			left: i.left,
			right: i.right,
			top: i.top,
			bottom: i.bottom
		}, t.push(n)));
	}
	return t;
}
var rr = /\s/;
function ir(e) {
	return e <= 32 ? e === 32 || e >= 9 && e <= 13 : e === 160 || e === 5760 || e >= 8192 && e <= 8202 || e === 8232 || e === 8233 || e === 8239 || e === 8287 || e === 12288 || e === 65279;
}
function ar(e) {
	let t = [];
	for (let n = 0; n < e.length; n += 1) {
		let r = e.charCodeAt(n);
		if (!ir(r) && (t.push(n), r >= 55296 && r <= 56319)) {
			let t = e.charCodeAt(n + 1);
			t >= 56320 && t <= 57343 && (n += 1);
		}
	}
	return t;
}
function or(e, t, n, r, i) {
	let a = t.data, o = n.length, s = Array(o + 1).fill(-1);
	if (s[0] = 0, s[o] = a.length, o <= 1) return s;
	let c = i === "pre" ? sr(a, n.length) : null;
	if (c) return c;
	let l = ar(a), u = l.length, d = /* @__PURE__ */ new Map(), f = (e) => {
		let t = 0, r = o - 1;
		for (; t < r;) {
			let i = t + r + 1 >> 1;
			(n[i]?.top ?? 0) <= e ? t = i : r = i - 1;
		}
		return t;
	}, p = (n) => {
		let r = d.get(n);
		if (r !== void 0) return r;
		let i = l[n] ?? a.length, o = a.codePointAt(i) ?? 0;
		e.setStart(t, i), e.setEnd(t, Math.min(a.length, i + (o > 65535 ? 2 : 1)));
		let s = e.getClientRects(), c = -1;
		for (let e = 0; e < s.length; e += 1) {
			let t = s[e];
			if (t && t.height > 0) {
				c = f((t.top + t.bottom) / 2);
				break;
			}
		}
		return d.set(n, c), c;
	}, m = (e, t, n) => {
		let r = t, i = u;
		if (r >= u) return u;
		let a = Math.min(u - 1, Math.max(r, n));
		if (p(a) >= e) {
			i = a;
			for (let t = 1;; t *= 2) {
				let n = a - t;
				if (n < r) break;
				if (p(n) < e) {
					r = n + 1;
					break;
				}
				a = i = n;
			}
		} else {
			r = a + 1;
			for (let t = 1;; t *= 2) {
				let n = a + t;
				if (n >= u) break;
				if (p(n) >= e) {
					i = n;
					break;
				}
				r = n + 1, a = n;
			}
		}
		for (; r < i;) {
			let t = r + i >> 1;
			p(t) >= e ? i = t : r = t + 1;
		}
		return r;
	}, h = u / o, g = /* @__PURE__ */ new Set();
	for (let e of r) e > 0 && g.add(e), e + 1 < o && g.add(e + 1);
	let _ = [...g].sort((e, t) => e - t), v = 0, y = 0;
	for (let e of _) {
		let t = v + Math.round(h * (e - y)), n = m(e, v, t);
		s[e] = n < u ? l[n] ?? a.length : a.length, v = n, y = e;
	}
	return s;
}
function sr(e, t) {
	if (!e.includes("\n")) return null;
	let n = [], r = 0;
	for (let t of e.split("\n")) t.length > 0 && n.push(r), r += t.length + 1;
	return n.length === t ? (n.push(e.length), n) : null;
}
function cr(e, t, n) {
	e.setStart(t, n), e.setEnd(t, n + 1);
	let r = e.getClientRects();
	for (let e = 0; e < r.length; e += 1) if ((r[e]?.width ?? 0) > .5) return !0;
	return !1;
}
var lr = /[\t\n\r\f ]+/g;
function ur(e, t, n, r) {
	let i = e, a = t.whiteSpace;
	if (a === "pre" || a === "pre-wrap" || a === "break-spaces" ? (i = i.replace(/\r?\n/g, "")).includes("	") && (i = dr(i, t.tabSize)) : (i = i.replace(lr, " "), !n && i.startsWith(" ") && (i = i.slice(1))), (i = i.replace(/\s+$/u, "")).includes("­")) {
		let e = !r && i.endsWith("­");
		i = i.replaceAll("­", "") + (e ? "-" : "");
	}
	return sa(i, t.transform);
}
function dr(e, t) {
	let n = "", r = 0;
	for (let i of e) if (i === "	") {
		let e = t - r % t;
		n += " ".repeat(e), r += e;
	} else n += i, r += 1;
	return n;
}
function ei(e, t, n) {
	if (X(e, t) <= n + .5) return e;
	let r = [...e], i = 0, a = r.length;
	for (; i < a;) {
		let e = i + a + 1 >> 1;
		X(`${r.slice(0, e).join("")}…`, t) <= n + .5 ? i = e : a = e - 1;
	}
	return `${r.slice(0, i).join("")}…`;
}
var ti = (e) => {
	for (let t = 0; t < e.length; t += 1) if (!rr.test(e[t] ?? "")) return !0;
	return !1;
};
function ni(e, t) {
	return t * (Math.abs(e - 1) < .01 ? 1 : Math.min(4, Math.max(.125, Math.round(e * 8) / 8)));
}
var ri = (e, t) => {
	let n = e * t;
	return Math.round((n - Math.floor(n)) * 4) / 4;
}, ii = (e) => e.subpixel !== !1 && Math.abs(e.zoom - 1) < .01 ? ri(e.box.x, e.dpr) : 0;
function ai(e) {
	let t = ni(e.zoom, e.dpr), n = Math.round(e.box.width / e.zoom * 4), r = Math.round(e.box.height / e.zoom * 4), i = ii(e);
	return `t|${e.text}|${e.style.key}|${t}|${n}x${r}|${i}|${+!!e.fill}`;
}
var Z = null, oi = null, Q = null, si = null, ci = 8192;
function li(e) {
	let { style: t, zoom: n } = e, r = ni(n, e.dpr), i = e.box.width / n, a = e.box.height / n, o = tr(t), s = a * (o.ascent / (o.ascent + o.descent || 1)), c = 0, l = 0, u = 0, d = 0;
	for (let [e, n, r] of t.shadows) c = Math.max(c, r - e), l = Math.max(l, r + e), u = Math.max(u, r - n), d = Math.max(d, r + n);
	let f = t.size * .35, p = t.size * .3 + u, m = t.size * .4 + d;
	(i + f * 2 + c + l) * r > ci && (r = ci / (i + f * 2 + c + l));
	let h = Math.ceil((f + c) * r), g = Math.ceil(p * r), _ = ii(e), v = Math.max(1, h + Math.ceil(i * r + _) + Math.ceil((f + l) * r)), y = g + Math.round(s * r), b = Math.max(1, y + Math.ceil((a - s + m) * r));
	if (b > ci) return null;
	let x = (h + _) / r;
	return {
		scale: r,
		width: i,
		height: a,
		left: h,
		phase: _,
		baseline: y,
		ascent: s,
		pixelWidth: v,
		pixelHeight: b,
		meta: {
			left: x,
			baseline: y,
			ascent: s,
			scale: r
		}
	};
}
function ui(e, t, n, r, i, a, o) {
	let { style: s } = t, { scale: c, width: l, baseline: u, pixelWidth: d, pixelHeight: f } = n, p = o && s.shadows.length > 0;
	p && (e.save(), e.setTransform(1, 0, 0, 1, 0, 0), e.beginPath(), e.rect(r, i, d, f), e.clip()), e.setTransform(c, 0, 0, c, r, i), (p || a !== s.key) && (cn(e, s), e.textBaseline = "alphabetic", e.direction = s.direction, e.textAlign = "start", a = s.key), e.fillStyle = s.color;
	let m = n.meta.left, h = u / c, g = s.direction === "rtl", _ = g ? m + l : m, v = t.text, y = 0;
	if (t.fill && v.includes(" ")) {
		let e = X(v, s), t = v.split(" ").length - 1;
		l - e > .5 && t > 0 && (y = (l - e) / t);
	}
	let b = (t) => {
		y > 0 && !dn() ? ia(e, v, s, _ + t, h, y, g) : (y > 0 && (e.wordSpacing = `${s.wordSpacing + y}px`), s.letterSpacing !== 0 && !dn() && !g ? function(e, t, n, r, i) {
			let a = aa ? Array.from(aa.segment(t), (e) => e.segment) : [...t], o = r;
			for (let t of a) e.fillText(t, o, i), o += X(t, n);
		}(e, v, s, _ + t, h) : e.fillText(v, _ + t, h));
	};
	if (s.shadows.length) {
		for (let t = s.shadows.length - 1; t >= 0; --t) {
			let n = s.shadows[t];
			n && (e.shadowColor = n[3], e.shadowBlur = n[2] * c, e.shadowOffsetX = (n[0] + 4096) * c, e.shadowOffsetY = n[1] * c, b(-4096));
		}
		e.shadowColor = "transparent", e.shadowBlur = 0, e.shadowOffsetX = 0, e.shadowOffsetY = 0;
	}
	if (b(0), y > 0 && dn() && (e.wordSpacing = `${s.wordSpacing}px`), s.decorations.length) {
		let t = tr(s);
		for (let n of s.decorations) {
			e.fillStyle = n.color;
			let r = n.thickness > 0 ? n.thickness : Math.max(1 / c, s.size / 14), i = m;
			if (n.underline) {
				let t = h + Math.max(1 / c, s.size * .09) + n.offset;
				e.fillRect(i, na(t, c), l, ra(r, c));
			}
			n.overline && e.fillRect(i, na(h - t.ascent, c), l, ra(r, c)), n.lineThrough && e.fillRect(i, na(h - t.xHeight / 2 - r / 2, c), l, ra(r, c));
		}
	}
	return p ? (e.restore(), "") : a;
}
function di(e, t) {
	if (typeof OffscreenCanvas > "u") return null;
	let n = t ?? li(e);
	if (!n) return null;
	Z ? (Z.width = n.pixelWidth, Z.height = n.pixelHeight) : (Z = new OffscreenCanvas(n.pixelWidth, n.pixelHeight), oi = Z.getContext("2d"));
	let r = oi;
	return !Z || !r ? null : (ui(r, e, n, 0, 0, "", !1), {
		image: s(Z),
		meta: n.meta
	});
}
function ea(e, t, n) {
	if (typeof OffscreenCanvas > "u" || !e.length) return null;
	Q ? (Q.width = t, Q.height = n) : (Q = new OffscreenCanvas(t, n), si = Q.getContext("2d"));
	let r = si;
	if (!Q || !r) return null;
	let i = e.length > 1 ? [...e].sort(ta) : e, a = "";
	for (let e = 0; e < i.length; e += 1) {
		let t = i[e];
		a = ui(r, t.run, t.layout, t.x, t.y, a, !0);
	}
	return s(Q);
}
function ta(e, t) {
	let n = e.run.style.key, r = t.run.style.key;
	return n < r ? -1 : +(n > r);
}
var na = (e, t) => Math.round(e * t) / t, ra = (e, t) => Math.max(1, Math.round(e * t)) / t;
function ia(e, t, n, r, i, a, o) {
	let s = t.split(" "), c = X(" ", n) + a, l = r;
	for (let t of s) {
		t && e.fillText(t, l, i);
		let r = X(t, n) + c;
		l += o ? -r : r;
	}
}
var aa = typeof Intl < "u" && "Segmenter" in Intl ? new Intl.Segmenter(void 0, { granularity: "grapheme" }) : null;
function oa(e, t, n, r, i) {
	let a = t / r.scale, o = e.x - r.left * t, s = e.y + r.ascent * t - r.baseline * a;
	return Math.abs(t - 1) < .01 && (o = Math.round(o * n) / n, s = Math.round((e.y + r.ascent) * n) / n - r.baseline / r.scale), {
		x: o,
		y: s,
		width: i.width * a,
		height: i.height * a
	};
}
function sa(e, t) {
	switch (t) {
		case "uppercase": return e.toUpperCase();
		case "lowercase": return e.toLowerCase();
		case "capitalize": return e.replace(/(^|[\s\p{P}])(\p{Ll})/gu, (e, t, n) => t + n.toUpperCase());
		default: return e;
	}
}
// src/capture/paint.ts
var ca = /^url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)]*))\s*\)$/, la = /^(repeating-)?(linear|radial|conic)-gradient\(/, ua = 4194304, da = 384, eo = (e, t) => e[t] ?? e[t % Math.max(1, e.length)] ?? "", to = null, no = null;
function ro(e, t, n, r, i, a, o, c, l) {
	let u = m(n, ",");
	if (!u.length || !(r > 0 && i > 0)) return null;
	let d = m(t.backgroundSize, ","), f = m(t.backgroundPositionX, ","), h = m(t.backgroundPositionY, ","), g = m(t.backgroundRepeat, ","), _ = m(t.backgroundOrigin, ","), v = m(t.backgroundClip, ","), y = [], b = "";
	for (let t = 0; t < u.length; t += 1) {
		let n = u[t] ?? "none", r = eo(v, t) || "border-box";
		if (n === "none" || r === "text") continue;
		let i = null, a = null, o = ca.exec(n);
		if (o) {
			if (!(i = (o[1] ?? o[2] ?? o[3] ?? "").replace(/\\(.)/g, "$1").trim()) || !(a = at(i, e, l))) continue;
			b += `${a.naturalWidth}x${a.naturalHeight};`;
		} else if (!la.test(n)) continue;
		y.push({
			text: n,
			url: i,
			image: a,
			size: eo(d, t) || "auto",
			x: eo(f, t) || "0%",
			y: eo(h, t) || "0%",
			repeat: eo(g, t) || "repeat",
			origin: eo(_, t) || "padding-box",
			clip: r
		});
	}
	if (!y.length) return null;
	let x = r / o, S = i / o, C = a.map((e) => e / o), w = [
		p(t.paddingTop),
		p(t.paddingRight),
		p(t.paddingBottom),
		p(t.paddingLeft)
	], T = c * o;
	if (y.every((e) => !e.url && !e.text.startsWith("repeating-"))) {
		let e = Math.max(x, S);
		e * T > da && (T = da / e);
	}
	x * S * T * T > ua && (T = Math.sqrt(ua / (x * S))), T = Math.min(T, 4096 / x, 4096 / S);
	let E = [
		"bg",
		n,
		b,
		t.backgroundSize,
		t.backgroundPositionX,
		t.backgroundPositionY,
		t.backgroundRepeat,
		t.backgroundOrigin,
		t.backgroundClip,
		Math.round(x * 4),
		Math.round(S * 4),
		C.join(","),
		w.join(","),
		T.toFixed(3)
	].join("|"), D = (e) => {
		if (e === "border-box") return {
			x: 0,
			y: 0,
			width: x,
			height: S
		};
		let t = e === "content-box" ? [
			C[0] + w[0],
			C[1] + w[1],
			C[2] + w[2],
			C[3] + w[3]
		] : C;
		return {
			x: t[3] ?? 0,
			y: t[0] ?? 0,
			width: Math.max(0, x - (t[1] ?? 0) - (t[3] ?? 0)),
			height: Math.max(0, S - (t[0] ?? 0) - (t[2] ?? 0))
		};
	};
	return {
		key: E,
		draw: () => {
			let e = Math.max(1, Math.ceil(x * T)), t = Math.max(1, Math.ceil(S * T));
			to ? (to.width = e, to.height = t) : (to = new OffscreenCanvas(e, t), no = to.getContext("2d"));
			let n = to, r = no;
			if (!r) return null;
			r.scale(T, T);
			for (let e = y.length - 1; e >= 0; --e) {
				let t = y[e];
				t && oo(r, t, D(t.origin), D(t.clip), T);
			}
			return s(n);
		}
	};
}
function io(e, t) {
	let n = e.split(" ");
	if (n.length === 2) {
		let e = h(n[1] ?? "", t) ?? 0;
		return n[0] === "right" || n[0] === "bottom" ? t - e : e;
	}
	switch (e) {
		case "left":
		case "top": return 0;
		case "right":
		case "bottom": return t;
		case "center": return t / 2;
	}
	let r = /^calc\(\s*(-?[\d.]+)%\s*([+-])\s*(-?[\d.]+)px\s*\)$/.exec(e);
	return r ? Number(r[1]) / 100 * t + (r[2] === "-" ? -1 : 1) * Number(r[3]) : h(e, t) ?? 0;
}
function ao(e, t, n) {
	if (e === "cover" || e === "contain") {
		if (!n) return {
			width: t.width,
			height: t.height
		};
		let r = e === "cover" ? Math.max(t.width / n.width, t.height / n.height) : Math.min(t.width / n.width, t.height / n.height);
		return {
			width: n.width * r,
			height: n.height * r
		};
	}
	let [r = "auto", i = "auto"] = e.split(" "), a = r === "auto" ? null : h(r, t.width), o = i === "auto" ? null : h(i, t.height);
	return n ? a === null && o === null ? {
		width: n.width,
		height: n.height
	} : (a === null && (a = (o ?? 0) * n.width / n.height), o === null && (o = a * n.height / n.width), {
		width: a,
		height: o
	}) : {
		width: a ?? t.width,
		height: o ?? t.height
	};
}
function oo(e, t, n, r, i) {
	if (r.width <= 0 || r.height <= 0) return;
	let a = t.image ? {
		width: t.image.naturalWidth || 1,
		height: t.image.naturalHeight || 1
	} : null, o = ao(t.size, n, a);
	if (!(o.width > 0 && o.height > 0)) return;
	let s = n.x + io(t.x, n.width - o.width), c = n.y + io(t.y, n.height - o.height), [l, u] = so(t.repeat);
	if (e.save(), e.beginPath(), e.rect(r.x, r.y, r.width, r.height), e.clip(), !l && !u) {
		t.image ? e.drawImage(t.image, s, c, o.width, o.height) : (e.translate(s, c), tc(e, t.text, o.width, o.height)), e.restore();
		return;
	}
	let d = t.image, f = a?.width ?? 1, p = a?.height ?? 1;
	if (!d) {
		f = Math.max(1, Math.round(o.width * i)), p = Math.max(1, Math.round(o.height * i));
		let n = new OffscreenCanvas(f, p), r = n.getContext("2d");
		if (!r) {
			e.restore();
			return;
		}
		r.scale(f / o.width, p / o.height), tc(r, t.text, o.width, o.height), d = n;
	}
	let m = e.createPattern(d, l && u ? "repeat" : l ? "repeat-x" : "repeat-y");
	m && (m.setTransform(new DOMMatrix().translateSelf(s, c).scaleSelf(o.width / f, o.height / p)), e.fillStyle = m, e.fillRect(r.x, r.y, r.width, r.height)), e.restore();
}
function so(e) {
	switch (e) {
		case "no-repeat": return [!1, !1];
		case "repeat-x": return [!0, !1];
		case "repeat-y": return [!1, !0];
	}
	let [t = "repeat", n = t] = e.split(" ");
	return [t !== "no-repeat", n !== "no-repeat"];
}
var co = /* @__PURE__ */ new Set([
	"to",
	"at",
	"from",
	"in",
	"circle",
	"ellipse",
	"closest-side",
	"closest-corner",
	"farthest-side",
	"farthest-corner"
]), lo = /^-?[\d.]+(?:e-?\d+)?(deg|rad|grad|turn|px|%)?$/i;
function uo(e) {
	let t = /^(-?[\d.]+(?:e-?\d+)?)(deg|rad|grad|turn)?$/i.exec(e);
	if (!t) return null;
	let n = Number(t[1]);
	switch ((t[2] ?? "deg").toLowerCase()) {
		case "rad": return n;
		case "grad": return n * Math.PI / 200;
		case "turn": return n * Math.PI * 2;
		default: return n * Math.PI / 180;
	}
}
function es(e, t) {
	if (e.endsWith("%")) return Number.parseFloat(e) / 100;
	if (e.endsWith("px")) return t > 0 ? Number.parseFloat(e) / t : 0;
	let n = uo(e);
	if (n !== null && /[a-z]$/i.test(e)) return n / (Math.PI * 2);
	let r = Number.parseFloat(e);
	return Number.isFinite(r) && r === 0 ? 0 : null;
}
function ts(t, n) {
	let r = [];
	for (let i of t) {
		let t = m(i, " "), a = [];
		for (; t.length > 1 && lo.test(t[t.length - 1] ?? "");) a.unshift(t.pop() ?? "");
		if (t.length === 1 && lo.test(t[0] ?? "")) continue;
		let o = e(t.join(" "));
		if (o) {
			a.length || r.push({
				color: o,
				pos: null
			});
			for (let e of a) r.push({
				color: o,
				pos: es(e, n)
			});
		}
	}
	return r;
}
function ns(e) {
	if (!e.length) return [];
	let t = e[0], n = e[e.length - 1];
	t && t.pos === null && (t.pos = 0), n && n.pos === null && (n.pos = 1);
	let r = -1e400;
	for (let t of e) t.pos !== null && (t.pos = Math.max(t.pos, r), r = t.pos);
	let i = 0;
	for (let t = 1; t < e.length; t += 1) if (e[t]?.pos !== null) {
		let n = e[i]?.pos ?? 0, r = e[t]?.pos ?? n;
		for (let a = i + 1; a < t; a += 1) {
			let o = e[a];
			o && (o.pos = n + (r - n) * (a - i) / (t - i));
		}
		i = t;
	}
	return e.map((e) => ({
		color: e.color,
		pos: e.pos ?? 0
	}));
}
function rs(e, t, n) {
	let r = e[0]?.pos ?? 0, i = (e[e.length - 1]?.pos ?? 0) - r;
	if (!(i > 1e-6)) return e;
	let a = Math.floor((t - r) / i), o = Math.ceil((n - r) / i), s = [];
	for (let t = a; t <= o && s.length < 2048; t += 1) for (let n of e) s.push({
		color: n.color,
		pos: n.pos + t * i
	});
	return s;
}
var is = (e) => e <= .04045 ? e / 12.92 : ((e + .055) / 1.055) ** 2.4, as = (e) => e <= .0031308 ? e * 12.92 : 1.055 * Math.max(0, e) ** (1 / 2.4) - .055;
function os([e, t, n]) {
	let r = is(e), i = is(t), a = is(n), o = Math.cbrt(.4122214708 * r + .5363325363 * i + .0514459929 * a), s = Math.cbrt(.2119034982 * r + .6806995451 * i + .1073969566 * a), c = Math.cbrt(.0883024619 * r + .2817188376 * i + .6299787005 * a);
	return [
		.2104542553 * o + .793617785 * s - .0040720468 * c,
		1.9779984951 * o - 2.428592205 * s + .4505937099 * c,
		.0259040371 * o + .7827717662 * s - .808675766 * c
	];
}
function ss([e, t, n]) {
	let r = (e + .3963377774 * t + .2158037573 * n) ** 3, i = (e - .1055613458 * t - .0638541728 * n) ** 3, a = (e - .0894841775 * t - 1.291485548 * n) ** 3;
	return [
		as(4.0767416621 * r - 3.3077115913 * i + .2309699292 * a),
		as(-1.2684380046 * r + 2.6097574011 * i - .3413193965 * a),
		as(-.0041960863 * r - .7034186147 * i + 1.707614701 * a)
	];
}
function cs(e, t, n, r) {
	let i = e[3] + (t[3] - e[3]) * n;
	if (i <= 0) return [
		0,
		0,
		0,
		0
	];
	if (r) {
		let r = os(e), a = os(t), [o, s, c] = ss([
			0,
			1,
			2
		].map((o) => ((r[o] ?? 0) * e[3] + ((a[o] ?? 0) * t[3] - (r[o] ?? 0) * e[3]) * n) / i));
		return [
			o,
			s,
			c,
			i
		];
	}
	let a = (r) => (e[r] * e[3] + (t[r] * t[3] - e[r] * e[3]) * n) / i;
	return [
		a(0),
		a(1),
		a(2),
		i
	];
}
var ls = 8, us = (e, t) => e[0] === t[0] && e[1] === t[1] && e[2] === t[2] && e[3] === t[3];
function ds(e, n, r, i, a) {
	let o = i - r || 1, s = (e) => Math.min(1, Math.max(0, (e - r) / o));
	for (let o = 0; o < n.length; o += 1) {
		let c = n[o];
		if (!c) continue;
		e.addColorStop(s(c.pos), t(c.color));
		let l = n[o + 1];
		if (!(!l || l.pos <= c.pos || us(c.color, l.color)) && !(c.pos < r && l.pos < r || c.pos > i && l.pos > i)) for (let n = 1; n < ls; n += 1) {
			let r = n / ls;
			e.addColorStop(s(c.pos + (l.pos - c.pos) * r), t(cs(c.color, l.color, r, a)));
		}
	}
}
function ec(e) {
	let t = e.indexOf("in");
	if (t < 0) return !1;
	let n = e[t + 1] ?? "", r = t + 2;
	return e[r + 1] === "hue" && (r += 2), e.splice(t, r - t), n === "oklab" || n === "oklch";
}
function tc(e, t, n, r) {
	let i = la.exec(t);
	if (!i) return;
	let a = !!i[1], o = i[2], s = m(t.slice(i[0].length, t.lastIndexOf(")")), ","), c = m(s[0] ?? "", " "), l = co.has(c[0] ?? "") || lo.test(c[0] ?? ""), u = l ? c : [], d = l ? s.slice(1) : s, f = ec(u);
	if (o === "linear") {
		let t = Math.PI;
		if (u[0] === "to") {
			let e = new Set(u.slice(1)), i = e.has("right") ? 1 : e.has("left") ? -1 : 0, a = e.has("bottom") ? 1 : e.has("top") ? -1 : 0;
			t = i && a ? Math.atan2(i * r, -(a * n)) : i > 0 ? Math.PI / 2 : i < 0 ? -Math.PI / 2 : a < 0 ? 0 : Math.PI;
		} else u[0] && (t = uo(u[0]) ?? Math.PI);
		let i = Math.sin(t), o = Math.cos(t), s = Math.abs(n * i) + Math.abs(r * o), c = ns(ts(d, s));
		if (!c.length) return;
		a && (c = rs(c, 0, 1));
		let l = c[0]?.pos ?? 0, p = c[c.length - 1]?.pos ?? 1;
		p - l < 1e-6 && (p = l + 1e-6);
		let m = n / 2, h = r / 2, g = (e) => [m + i * s * (e - .5), h - o * s * (e - .5)], [_, v] = g(l), [y, b] = g(p), x = e.createLinearGradient(_, v, y, b);
		ds(x, c, l, p, f), e.fillStyle = x, e.fillRect(0, 0, n, r);
		return;
	}
	let p = u.indexOf("at"), g = n / 2, _ = r / 2;
	if (p >= 0) {
		let [e = "center", t = "center"] = u.slice(p + 1);
		(e === "top" || e === "bottom" || t === "left" || t === "right") && ([e, t] = [t, e]), g = io(e, n), _ = io(t, r);
	}
	let v = p >= 0 ? u.slice(0, p) : u;
	if (o === "conic") {
		let t = v.indexOf("from"), i = t >= 0 ? uo(v[t + 1] ?? "0") ?? 0 : 0, o = ns(ts(d, 1));
		if (!o.length) return;
		a && (o = rs(o, 0, 1));
		let s = e.createConicGradient(i - Math.PI / 2, g, _);
		ds(s, o, 0, 1, f), e.fillStyle = s, e.fillRect(0, 0, n, r);
		return;
	}
	let y = v.includes("circle") || !v.includes("ellipse") && v.filter((e) => lo.test(e)).length === 1, b = v.filter((e) => lo.test(e)), x = v.find((e) => e.startsWith("closest-") || e.startsWith("farthest-")) ?? "farthest-corner", S = [g, n - g].map(Math.abs), C = [_, r - _].map(Math.abs), w = {
		x: Math.min(...S),
		y: Math.min(...C)
	}, T = {
		x: Math.max(...S),
		y: Math.max(...C)
	}, E, D;
	if (b.length) E = h(b[0] ?? "0", n) ?? 0, D = y ? E : h(b[1] ?? b[0] ?? "0", r) ?? E;
	else {
		let e = x.endsWith("side"), t = x.startsWith("closest") ? w : T;
		y ? (E = D = e ? Math.min(t.x, t.y) : Math.hypot(t.x, t.y), e && x.startsWith("farthest") && (E = D = Math.max(t.x, t.y))) : e ? (E = t.x, D = t.y) : (E = t.x * Math.SQRT2, D = t.y * Math.SQRT2);
	}
	E = Math.max(E, .001), D = Math.max(D, .001);
	let O = ns(ts(d, E));
	if (!O.length) return;
	for (let e of O) e.pos = Math.max(0, e.pos);
	if (a) {
		let e = Math.max(...[0, n].flatMap((e) => [0, r].map((t) => Math.hypot((e - g) / E, (t - _) / D))));
		O = rs(O, 0, e);
	}
	let k = O[0]?.pos ?? 0, A = O[O.length - 1]?.pos ?? 1;
	A - k < 1e-6 && (A = k + 1e-6);
	let j = e.createRadialGradient(g, _, k * E, g, _, A * E);
	ds(j, O, k, A, f);
	let M = D / E;
	e.save(), e.translate(0, _), e.scale(1, M), e.translate(0, -_), e.fillStyle = j, e.fillRect(0, _ - _ / M, n, r / M), e.restore();
}
// src/capture/walk.ts
var nc = /* @__PURE__ */ new Set([
	"SCRIPT",
	"STYLE",
	"LINK",
	"META",
	"TITLE",
	"HEAD",
	"BASE",
	"NOSCRIPT",
	"TEMPLATE",
	"SOURCE",
	"TRACK",
	"PARAM",
	"AREA",
	"MAP",
	"DATALIST",
	"BR",
	"WBR",
	"AUDIO",
	"OPTION",
	"OPTGROUP"
]), rc = /* @__PURE__ */ new Set([
	"checkbox",
	"radio",
	"range",
	"color",
	"file",
	"hidden",
	"image"
]), ic = /* @__PURE__ */ new Set([
	"button",
	"submit",
	"reset"
]), ac = [
	.5,
	.5,
	.5,
	.18
], oc = 1e7, sc = "data-lg-labels", cc = "data-lg-ink", lc = "data-lg-lifted", uc = 1024, dc = 512, el = 1, tl = {
	key: "",
	bitmap: 0,
	state: "pending",
	width: 0,
	height: 0,
	refs: 0,
	waiting: /* @__PURE__ */ new Set(),
	owned: !0,
	keep: !1,
	meta: null,
	generation: 0
}, nl = {
	...tl,
	state: "failed",
	waiting: /* @__PURE__ */ new Set()
}, rl = 0, il = 1, al = 2, ol = (e) => e === 0 ? rl : 4 + e * 2, sl = (e) => 3 + e * 2, cl = (e) => e.nodeType === 1, ll = (e) => e.nodeType === 3;
function ul(e, t) {
	try {
		return e.matches(t);
	} catch {
		return !1;
	}
}
function dl(e, t) {
	return e.owner === t.owner && e.flow.scroller === t.flow.scroller && e.flow.clip === t.flow.clip && e.abs.scroller === t.abs.scroller && e.abs.clip === t.abs.clip && e.fixed.scroller === t.fixed.scroller && e.fixed.clip === t.fixed.clip && Math.abs(e.opacity - t.opacity) < 1e-4 && Math.abs(e.zoom - t.zoom) < 1e-4 && e.flexItem === t.flexItem && e.decorations.length === t.decorations.length && e.decorations.every((e, n) => {
		let r = t.decorations[n];
		return !!r && e.underline === r.underline && e.overline === r.overline && e.lineThrough === r.lineThrough && e.color === r.color && e.thickness === r.thickness && e.offset === r.offset;
	}) && (e.ellipsis === t.ellipsis || !!e.ellipsis && !!t.ellipsis && e.ellipsis.left === t.ellipsis.left && e.ellipsis.right === t.ellipsis.right);
}
function eu(e) {
	let t = 1;
	for (let n = e.parentElement; n; n = n.parentElement) {
		let e = getComputedStyle(n);
		t *= T(e.transform, e.scale, e.zoom);
	}
	return t;
}
function tu(e) {
	let t = {
		scroller: 0,
		clip: 0
	};
	return {
		owner: 0,
		flow: t,
		abs: t,
		fixed: {
			scroller: 1,
			clip: 0
		},
		opacity: 1,
		zoom: eu(e),
		decorations: [],
		ellipsis: null,
		flexItem: !1
	};
}
function nu(e) {
	if (e.shadowRoot) return e.shadowRoot.childNodes;
	if (e instanceof HTMLSlotElement) {
		let t = e.assignedNodes({ flatten: !0 });
		return t.length ? t : e.childNodes;
	}
	return e.childNodes;
}
var ru = class {
	root;
	frames;
	store;
	ledger;
	host;
	records = /* @__PURE__ */ new Map();
	labelHosts = /* @__PURE__ */ new Set();
	forms = /* @__PURE__ */ new Set();
	keys = /* @__PURE__ */ new WeakMap();
	textCache = /* @__PURE__ */ new Map();
	pendingText = /* @__PURE__ */ new Map();
	nextSheet = 1;
	nextKey = 1;
	range = document.createRange();
	lifted = [];
	snapshots = /* @__PURE__ */ new WeakMap();
	dpr = 1;
	epoch = 0;
	constructor(e, t, n, r, i) {
		this.root = e, this.frames = t, this.store = n, this.ledger = r, this.host = i;
	}
	begin(e, t) {
		this.dpr = devicePixelRatio || 1, this.frames.begin();
		let n = this.frames.scrollers.get(0), r = this.frames.scrollers.get(1);
		if (n && (t || !n.cull)) {
			let e = this.frames.chain(0), t = innerWidth, r = innerHeight;
			n.cull = k({
				x: e.x,
				y: e.y,
				width: t,
				height: r
			}, t, r);
		}
		r && (t || !r.cull) && (r.cull = k({
			x: 0,
			y: 0,
			width: innerWidth,
			height: innerHeight
		}, innerWidth / 4, innerHeight / 4));
		for (let t of this.labelHosts) t.isConnected ? e.some((e) => t.contains(e) || e.contains(t)) && this.lift(t) : this.labelHosts.delete(t);
	}
	end() {
		this.pendingText.clear();
		for (let { host: e, attribute: t } of this.lifted) e.setAttribute(t, ""), e.removeAttribute(lc);
		this.lifted = [];
	}
	flushText() {
		if (!this.pendingText.size) return;
		let e = [], t = [];
		for (let n of this.pendingText.values()) {
			let r = n.waiters.filter((e) => e.draft.res === tl);
			if (r.length) {
				n.waiters.length = 0;
				for (let e of r) n.waiters.push(e);
				n.layout.pixelWidth <= uc && n.layout.pixelHeight <= dc ? t.push(n) : e.push(n);
			}
		}
		this.pendingText.clear(), t.length === 1 && e.push(t.pop());
		for (let t of e) {
			let e = di(t.run, t.layout);
			if (!e) {
				this.discardPending(t);
				continue;
			}
			let n = this.store.putSync(t.cacheKey, e.image);
			n.meta = e.meta;
			let r = {
				x: 0,
				y: 0,
				width: n.width,
				height: n.height
			};
			for (let { draft: e } of t.waiters) e.res = n, e.source = r, this.ledger.adopt(e);
		}
		if (t.length) {
			t.sort((e, t) => t.layout.pixelHeight - e.layout.pixelHeight);
			let e = (e, t, n) => {
				if (!e.length) return;
				let r = ea(e.map(({ group: e, x: t, y: n }) => ({
					run: e.run,
					layout: e.layout,
					x: t,
					y: n
				})), t, n);
				if (!r) {
					for (let { group: t } of e) this.discardPending(t);
					return;
				}
				let i = this.store.putSync(`ts|${this.epoch}|${this.nextSheet++}`, r);
				for (let { group: t, x: n, y: r } of e) {
					let e = {
						x: n,
						y: r,
						width: t.layout.pixelWidth,
						height: t.layout.pixelHeight
					};
					this.textCache.set(t.cacheKey, {
						res: i,
						source: e,
						meta: t.layout.meta
					});
					for (let { draft: n } of t.waiters) n.res = i, n.source = e, this.ledger.adopt(n);
				}
			}, n = [], r = 0, i = 0, a = 0, o = 0;
			for (let s of t) {
				let t = s.layout.pixelWidth, c = s.layout.pixelHeight;
				r > 0 && r + t > uc && (i += a + el, r = 0, a = 0), i + c > dc && n.length > 0 && (e(n, o, i + a), n = [], r = 0, i = 0, a = 0, o = 0), n.push({
					group: s,
					x: r,
					y: i
				}), (r += t + el) - el > o && (o = r - el), c > a && (a = c);
			}
			if (n.length && e(n, o, i + a), this.textCache.size > 1024) for (let [e, t] of this.textCache) t.res.state !== "ready" && this.textCache.delete(e);
		}
	}
	discardPending(e) {
		for (let { draft: t, record: n } of e.waiters) {
			t.res = nl;
			let e = n.drafts.indexOf(t);
			e >= 0 && n.drafts.splice(e, 1);
		}
		this.ledger.markStructural();
	}
	lift(e) {
		let t = e.hasAttribute(sc) ? sc : cc;
		e.hasAttribute(t) && (e.setAttribute(lc, ""), e.removeAttribute(t), this.lifted.push({
			host: e,
			attribute: t
		}));
	}
	key(e, t) {
		let n = this.keys.get(e);
		n || this.keys.set(e, n = []);
		let r = n[t];
		return r === void 0 && (r = this.nextKey++, n[t] = r), r;
	}
	cullOf(e) {
		return this.frames.scrollers.get(e)?.cull ?? null;
	}
	visible(e, t) {
		let n = this.cullOf(t.scroller);
		if (n && !D(e, n)) return !1;
		if (t.clip && this.frames.clipScroller(t.clip) === t.scroller) {
			let n = this.frames.clipRect(t.clip);
			if (n && !D(e, n)) return !1;
		}
		return !0;
	}
	walk(e, t, n, r) {
		let i = this.records.get(e), a = !i, o = i ? i.children : [], s = i?.state, c = i?.layered, l = i?.context, u = i?.z, d = i?.top, f = i ? i.drafts.map((e) => e.key) : null, p = i ? i.children.map((e) => e.kind === "text" ? e.drafts.map((e) => e.key) : null) : null;
		if (i ? (this.retireOwn(i), i.parent = n, i.input = t) : (i = {
			kind: "element",
			el: e,
			parent: n,
			input: t,
			state: "hidden",
			rect: {
				x: 0,
				y: 0,
				width: 0,
				height: 0
			},
			boxScroller: 0,
			drafts: [],
			children: [],
			layered: !1,
			context: !1,
			z: 0,
			top: !1,
			fixed: !1,
			scroller: 0,
			clip: 0,
			value: null
		}, this.records.set(e, i)), i.drafts = [], i.children = [], i.layered = !1, i.context = !1, i.z = 0, i.top = !1, i.fixed = !1, i.scroller = 0, i.clip = 0, i.value = null, this.fill(i, r), o.length) {
			let e = new Set(i.children);
			for (let t of o) e.has(t) || (t.kind !== "element" || t.parent === i) && this.drop(t);
		}
		return !a && s === i.state && c === i.layered && l === i.context && u === i.z && d === i.top && iu(f, i.drafts) && au(o, p, i.children) || this.ledger.markStructural(), i;
	}
	reconcile(e) {
		if (e.state === "hidden") return;
		let t = e.el.getBoundingClientRect(), n = this.frames.normalise(t, e.boxScroller);
		if (e.state === "culled") {
			let t = this.cullOf(e.boxScroller);
			!t || D(n, t) ? this.walk(e.el, e.input, e.parent, !0) : e.rect = n;
		} else E(n, e.rect) || (Math.abs(n.width - e.rect.width) < .01 && Math.abs(n.height - e.rect.height) < .01 ? this.translate(e, n.x - e.rect.x, n.y - e.rect.y) : this.walk(e.el, e.input, e.parent, !1));
	}
	translate(e, t, n) {
		e.rect = A(e.rect, t, n);
		for (let r of e.drafts) this.move(r, t, n);
		if (e.clip && this.frames.shiftClip(e.clip, t, n), e.scroller) {
			let r = this.frames.scrollers.get(e.scroller);
			r?.cull && (r.cull = A(r.cull, t, n));
		}
		for (let r of e.children) if (r.kind === "text") {
			for (let e of r.drafts) this.move(e, t, n);
			r.covered &&= {
				top: r.covered.top + n,
				bottom: r.covered.bottom + n
			};
		} else !r.fixed && !r.top && this.translate(r, t, n);
	}
	move(e, t, n) {
		e.rect = A(e.rect, t, n), this.ledger.touch(e);
	}
	retireDraft(e) {
		if (e.kind === "bitmap") {
			if (e.res === tl) {
				e.res = nl;
				return;
			}
			if (e.res === nl) return;
		}
		this.ledger.retire(e);
	}
	retireOwn(e) {
		for (let t of e.drafts) this.retireDraft(t);
		e.drafts = [], this.frames.scrollers.get(e.boxScroller)?.sticky.delete(e), this.forms.delete(e);
	}
	drop(e) {
		if (e.kind === "text") {
			for (let t of e.drafts) this.retireDraft(t);
			e.drafts = [];
		} else {
			this.records.get(e.el) === e && this.records.delete(e.el), this.retireOwn(e);
			for (let t of e.children) (t.kind !== "element" || t.parent === e) && this.drop(t);
			e.children = [];
		}
	}
	adopt(e, t) {
		t.drafts.push(e), (e.kind !== "bitmap" || e.res !== tl) && this.ledger.adopt(e);
	}
	fill(e, t) {
		let n = e.el, r = e.input, i = this.host.surfaceOf(n);
		i?.labelsInGlass && (this.labelHosts.add(n), this.lift(n));
		let a = getComputedStyle(n), o = a.display;
		if (o === "none") {
			e.state = "hidden", e.rect = {
				x: 0,
				y: 0,
				width: 0,
				height: 0
			};
			return;
		}
		let s = a.position, c = n.tagName;
		e.top = c === "DIALOG" && ul(n, ":modal") || n.hasAttribute("popover") && ul(n, ":popover-open");
		let l = e.top ? {
			scroller: 1,
			clip: 0
		} : s === "absolute" ? r.abs : s === "fixed" ? r.fixed : r.flow;
		e.boxScroller = l.scroller, e.fixed = s === "fixed" || e.top;
		let u = n.getBoundingClientRect(), d = this.frames.normalise(u, l.scroller);
		if (e.rect = d, u.width > 0 && u.height > 0 && !this.visible(d, l)) {
			e.state = "culled";
			return;
		}
		let f = a.visibility, m = Number.parseFloat(a.opacity);
		if (f !== "visible" || a.contentVisibility === "hidden" || !(m > 0)) {
			e.state = "hidden";
			return;
		}
		e.state = "drawn";
		let h = a.transform, g = a.scale, b = a.rotate, x = a.translate, S = r.zoom * T(h, g, a.zoom), C = s !== "static", w = a.zIndex, E = (C || r.flexItem) && w !== "auto" ? Number.parseInt(w, 10) || 0 : null, D = (e) => !!e && e !== "none", O = h !== "none" || D(g) || D(b) || D(x), j = a.filter, M = a.contain, ee = M !== "none" && /paint|strict|content|layout/.test(M);
		e.context = n === this.root || E !== null || s === "fixed" || s === "sticky" || m < 1 || O || j !== "none" || a.isolation === "isolate" || a.mixBlendMode !== "normal" || ee, e.layered = n !== this.root && (C || e.context), e.z = E ?? 0, s === "sticky" && this.frames.scrollers.get(l.scroller)?.sticky.add(e);
		let te = r.opacity * m, N = {
			owner: r.owner,
			scroller: l.scroller,
			clip: l.clip,
			opacity: te
		}, P = [
			p(a.borderTopWidth) * S,
			p(a.borderRightWidth) * S,
			p(a.borderBottomWidth) * S,
			p(a.borderLeftWidth) * S
		], ne = null, F = () => ne ??= _(a, d.width / S, d.height / S, S), I = n === document.documentElement || n === document.body;
		if (!i?.body) {
			this.box(e, a, d, P, N, o, S, F, I);
			let t = a.backgroundImage;
			t !== "none" && !I && this.background(e, a, t, d, P, N, S, F);
		}
		let L = i ? i.id : r.owner;
		if (o === "list-item" && this.marker(e, a, d, P, {
			...N,
			owner: L
		}, S), this.content(e, a, c, d, P, N, S, F)) return;
		let R = l, z = a.overflowX, B = a.overflowY, V = o === "inline" ? r.ellipsis : null;
		if ((z !== "visible" || B !== "visible") && !I) {
			let t = y(d, P[0], P[1], P[2], P[3]), r = {
				x: z === "visible" ? t.x - oc : t.x,
				y: B === "visible" ? t.y - oc : t.y,
				width: z === "visible" ? t.width + oc * 2 : t.width,
				height: B === "visible" ? t.height + oc * 2 : t.height
			}, i = this.frames.ensureClip(n, l.clip, l.scroller, r, v(F(), P[0], P[1], P[2], P[3]));
			e.clip = i;
			let o = /^(auto|scroll)$/.test(z) || /^(auto|scroll)$/.test(B), s = (z === "hidden" || B === "hidden") && (n.scrollTop !== 0 || n.scrollLeft !== 0 || !!this.frames.scrollerFor(n));
			if (o || s) {
				let r = this.frames.ensureScroller(n, l.scroller, S, i);
				e.scroller = r.id;
				let a = this.frames.chain(l.scroller), o = this.frames.chain(r.id), s = A(t, o.x - a.x, o.y - a.y);
				r.cull = k(s, Math.max(s.width, 256), Math.max(s.height, 256)), R = {
					scroller: r.id,
					clip: i
				}, this.host.watch(n);
			} else if (R = {
				scroller: l.scroller,
				clip: i
			}, a.textOverflow === "ellipsis" && z !== "visible") {
				let e = y(t, p(a.paddingTop) * S, p(a.paddingRight) * S, p(a.paddingBottom) * S, p(a.paddingLeft) * S);
				V = {
					scroller: l.scroller,
					left: e.x,
					right: e.x + e.width
				};
			}
		}
		let H = a.textDecorationLine, re = o.startsWith("inline-") || s === "absolute" || s === "fixed" ? [] : r.decorations;
		if (H && H !== "none") {
			let e = {
				underline: H.includes("underline"),
				overline: H.includes("overline"),
				lineThrough: H.includes("line-through"),
				color: a.textDecorationColor,
				thickness: a.textDecorationThickness.endsWith("px") ? p(a.textDecorationThickness) : 0,
				offset: a.textUnderlineOffset.endsWith("px") ? p(a.textUnderlineOffset) : 0
			};
			re = [...re, e];
		}
		let U = {
			owner: L,
			flow: R,
			abs: C || e.top ? R : r.abs,
			fixed: O || j !== "none" || ee || e.top ? R : r.fixed,
			opacity: te,
			zoom: S,
			decorations: re,
			ellipsis: V,
			flexItem: /flex|grid/.test(o)
		};
		n.shadowRoot && this.host.shadow(n.shadowRoot), this.children(e, a, U, t);
	}
	children(e, t, n, r) {
		let i = nu(e.el), a;
		for (let o = 0; o < i.length; o += 1) {
			let s = i[o];
			if (!s) continue;
			if (ll(s)) {
				if (!ti(s.data) || (a === void 0 && (a = Y(t, n.decorations)), !a)) continue;
				e.children.push(this.text(s, a, n));
				continue;
			}
			if (!cl(s) || nc.has(s.tagName) || s.hasAttribute("data-lg-ignore") || s.hasAttribute("data-lg-canvas")) continue;
			let c = this.records.get(s);
			!r && c && c.parent === e && dl(c.input, n) ? (this.reconcile(c), e.children.push(c)) : e.children.push(this.walk(s, n, e, !0));
		}
	}
	box(t, n, r, a, o, s, c, l, u) {
		let d = e(n.backgroundColor) ?? i, p = i;
		for (let t = 0; t < 4; t += 1) {
			if ((a[t] ?? 0) <= 0) continue;
			let r = t === 0 ? n.borderTopColor : t === 1 ? n.borderRightColor : t === 2 ? n.borderBottomColor : n.borderLeftColor;
			p = e(r) ?? i;
			break;
		}
		let m = p[3] > 0, h = u ? [] : x(n.boxShadow, c);
		if (d[3] <= 0 && !m && !h.length) return;
		let g = (e, t, n) => ({
			kind: "box",
			key: e,
			...o,
			order: NaN,
			rect: t,
			radii: n,
			fill: d,
			border: m ? a : [
				0,
				0,
				0,
				0
			],
			borderColor: p,
			shadows: h
		});
		if (u) {
			if (d[3] <= 0) return;
			let e = g(this.key(t.el, rl), {
				x: 0,
				y: 0,
				width: innerWidth,
				height: innerHeight
			}, f);
			e.scroller = 1, e.clip = 0, e.kind === "box" && (e.border = [
				0,
				0,
				0,
				0
			]), this.adopt(e, t);
		} else {
			if (s === "inline") {
				let e = t.el.getClientRects();
				if (e.length > 1) {
					for (let r = 0; r < e.length; r += 1) {
						let i = e[r];
						if (!i || i.width <= 0 || i.height <= 0) continue;
						let a = this.frames.normalise(i, o.scroller);
						this.adopt(g(this.key(t.el, ol(r)), a, _(n, a.width / c, a.height / c, c)), t);
					}
					return;
				}
			}
			r.width <= 0 || r.height <= 0 || this.adopt(g(this.key(t.el, rl), r, l()), t);
		}
	}
	background(e, t, n, r, i, a, o, s) {
		if (r.width <= 0 || r.height <= 0) return;
		let c = ro(e.el, t, n, r.width, r.height, i, o, this.dpr, (e) => this.host.loaded(e));
		if (!c) return;
		let l = this.store.get(c.key);
		if (!l) {
			let e = c.draw();
			if (!e) return;
			l = this.store.putSync(c.key, e);
		}
		this.adopt(this.bitmap(this.key(e.el, il), a, r, s(), l), e);
	}
	bitmap(e, t, n, r, i, a) {
		return {
			kind: "bitmap",
			key: e,
			...t,
			order: NaN,
			rect: n,
			radii: r,
			res: i,
			source: a ?? {
				x: 0,
				y: 0,
				width: i.width,
				height: i.height
			}
		};
	}
	text(e, t, n) {
		let r = n.flow, i = {
			kind: "text",
			node: e,
			drafts: [],
			covered: null,
			scroller: r.scroller
		}, a = this.range;
		a.selectNodeContents(e);
		let o = nr(a.getClientRects());
		if (!o.length) return i;
		let s = this.frames.chain(r.scroller), c = this.cullOf(r.scroller), l = r.clip && this.frames.clipScroller(r.clip) === r.scroller ? this.frames.clipRect(r.clip) : null, u = [], d = [];
		for (let e = 0; e < o.length; e += 1) {
			let t = o[e];
			if (!t) continue;
			let n = {
				x: t.left + s.x,
				y: t.top + s.y,
				width: t.right - t.left,
				height: t.bottom - t.top
			};
			u.push(n), c && !D(n, c) || l && !D(n, l) || d.push(e);
		}
		if (d.length < o.length && c && (i.covered = {
			top: c.y,
			bottom: c.y + c.height
		}), !d.length) return i;
		let f = e.data, p = o.length === 1 ? [0, f.length] : or(a, e, o, d, t.whiteSpace), m = !/^(pre|pre-wrap|break-spaces)$/.test(t.whiteSpace), h = {
			owner: n.owner,
			scroller: r.scroller,
			clip: r.clip,
			opacity: n.opacity
		};
		for (let s of d) {
			let c = p[s] ?? -1, l = p[s + 1] ?? -1, d = u[s];
			if (c < 0 || l <= c || !d) continue;
			let g = f.slice(c, l), _ = ur(g, t, m && /^\s/.test(g) && cr(a, e, c), s === o.length - 1);
			if (!_) continue;
			let v = n.ellipsis;
			if (v && v.scroller === r.scroller) {
				if (t.direction === "ltr" && d.x + d.width > v.right + .5) {
					let e = Math.max(0, v.right - d.x);
					_ = ei(_, t, e / n.zoom), d = {
						...d,
						width: e
					};
				} else if (t.direction === "rtl" && d.x < v.left - .5) {
					let e = Math.max(0, d.x + d.width - v.left);
					_ = ei(_, t, e / n.zoom), d = {
						...d,
						x: v.left,
						width: e
					};
				}
			}
			let y = t.justify && s < o.length - 1, b = this.run(this.key(e, s), _, t, d, n.zoom, h, y, i, this.labelDpr(e.parentElement, h.owner));
			b && this.adopt(b, i);
		}
		return i;
	}
	labelDpr(e, t) {
		return t && this.dpr < 2 && e?.closest("[data-lg-segmented]:not([data-lg-native-labels])") ? this.dpr * 2 : this.dpr;
	}
	run(e, t, n, r, i, a, o, s, c = this.dpr) {
		if (r.width <= 0 || r.height <= 0) return null;
		let l = {
			text: t,
			style: n,
			box: r,
			zoom: i,
			dpr: c,
			fill: o,
			subpixel: a.owner !== 0
		}, u = `${this.epoch}${ai(l)}`, d = this.textCache.get(u);
		if (d) {
			if (d.res.state === "ready") return this.store.get(d.res.key), this.bitmap(e, a, oa(r, i, c, d.meta, d.source), f, d.res, d.source);
			this.textCache.delete(u);
		}
		let p = this.store.get(u);
		if (p?.meta) return this.bitmap(e, a, oa(r, i, c, p.meta, p), f, p);
		let m = li(l);
		if (!m) return null;
		let h = {
			width: m.pixelWidth,
			height: m.pixelHeight
		}, g = this.bitmap(e, a, oa(r, i, c, m.meta, h), f, tl, {
			x: 0,
			y: 0,
			width: m.pixelWidth,
			height: m.pixelHeight
		}), _ = this.pendingText.get(u);
		return _ || (_ = {
			cacheKey: u,
			run: l,
			layout: m,
			waiters: []
		}, this.pendingText.set(u, _)), _.waiters.push({
			draft: g,
			record: s
		}), g;
	}
	marker(t, n, r, a, o, s) {
		let c = n.listStyleType;
		if (c === "none") return;
		let l = Y(getComputedStyle(t.el, "::marker"), []) ?? Y(n, []);
		if (!l) return;
		let u = tr(l), d = r.y + a[0] + p(n.paddingTop) * s, m = (u.ascent + u.descent) * s, h = ou(t.el);
		if (h) {
			this.range.selectNodeContents(h);
			let e = nr(this.range.getClientRects())[0];
			e && (d = e.top + this.frames.chain(o.scroller).y, m = e.bottom - e.top);
		}
		let g = n.listStylePosition === "inside", _ = n.direction === "rtl", v = r.x + a[3] + p(n.paddingLeft) * s, y = r.x + r.width - a[1] - p(n.paddingRight) * s, b = this.key(t.el, al);
		if (c === "disc" || c === "circle" || c === "square") {
			let n = u.ascent, r = (n * 2 / 3 + 1) / 2, a = d + m * (n / (n + u.descent || 1)), p = l.size * .78, h = r * s, x = _ ? g ? y - h : y + p * s : g ? v : v - (r + p) * s, S = a - n / 2 * s, C = e(l.color) ?? i, w = c === "circle", T = Math.max(1, r / 5) * s;
			this.adopt({
				kind: "box",
				key: b,
				...o,
				order: NaN,
				rect: {
					x,
					y: S,
					width: h,
					height: h
				},
				radii: c === "square" ? f : [
					h / 2,
					h / 2,
					h / 2,
					h / 2
				],
				fill: w ? i : C,
				border: w ? [
					T,
					T,
					T,
					T
				] : [
					0,
					0,
					0,
					0
				],
				borderColor: w ? C : i,
				shadows: []
			}, t);
			return;
		}
		let x = uu(t.el, c);
		if (!x) return;
		let S = X(x, l) * s, C = X(" ", l) * s, w = _ ? g ? y - S : y + C : g ? v : v - C - S, T = this.run(b, x, l, {
			x: w,
			y: d,
			width: S,
			height: m
		}, s, o, !1, t);
		T && this.adopt(T, t);
	}
	content(e, t, n, r, i, a, o, s) {
		let c = e.el, l = () => y(r, i[0] + p(t.paddingTop) * o, i[1] + p(t.paddingRight) * o, i[2] + p(t.paddingBottom) * o, i[3] + p(t.paddingLeft) * o), u = (e) => v(s(), e.y - r.y, r.x + r.width - e.x - e.width, r.y + r.height - e.y - e.height, e.x - r.x);
		return c instanceof HTMLImageElement ? (this.image(e, c, t, l(), a, o, u), !0) : c instanceof SVGSVGElement ? (this.svg(e, c, t, r, a, o), !0) : c instanceof HTMLVideoElement || c instanceof HTMLCanvasElement ? (this.media(e, c, t, l(), a, o, u), !0) : c instanceof HTMLInputElement || c instanceof HTMLTextAreaElement || c instanceof HTMLSelectElement ? (this.form(e, c, t, r, i, l(), a, o, s), !0) : n === "IFRAME" || n === "OBJECT" || n === "EMBED" || c instanceof SVGElement;
	}
	placeholder(e, t, n, r) {
		this.host.tainted(), this.adopt({
			kind: "box",
			key: this.key(e.el, sl(0)),
			...r,
			order: NaN,
			rect: t,
			radii: n,
			fill: ac,
			border: [
				0,
				0,
				0,
				0
			],
			borderColor: i,
			shadows: []
		}, e);
	}
	image(e, t, n, r, i, a, o) {
		let s = t.currentSrc || t.src;
		if (!s || !t.complete) return;
		let c = q(t, r);
		if (t.naturalWidth === 0 && !c.vector) return;
		let l = de(n.objectFit, n.objectPosition, r, c, a);
		if (!l) return;
		let u = E(l.dest, r) ? o(r) : f, d = oe(t, s) ? t : at(s, t, (e) => this.host.loaded(e));
		if (!d) {
			this.placeholder(e, l.dest, u, i);
			return;
		}
		let p = tt(c, l.object, this.dpr, c.vector), m = `img|${p.width}x${p.height}|${s}`, h = this.store.get(m) ?? this.store.putAsync(m, () => rt(d, p.width, p.height)), g = p.width / c.width, _ = {
			x: l.source.x * g,
			y: l.source.y * g,
			width: l.source.width * g,
			height: l.source.height * g
		};
		this.adopt(this.bitmap(this.key(t, sl(0)), i, l.dest, u, h, _), e);
	}
	svg(e, t, n, r, i, a) {
		let o = r.width / a, s = r.height / a;
		if (!(o > 0 && s > 0)) return;
		let c = Math.min(ni(a, this.labelDpr(t, i.owner)), 4096 / o, 4096 / s), l = Math.max(1, Math.round(o * c)), u = Math.max(1, Math.round(s * c)), d = tn(t, n, o, s), p = `svg|${l}x${u}|${d}`, m = this.store.get(p) ?? this.store.putAsync(p, () => nn(d, l, u)), h = {
			x: 0,
			y: 0,
			width: l,
			height: u
		};
		this.adopt(this.bitmap(this.key(t, sl(0)), i, r, f, m, h), e);
	}
	media(e, t, n, r, i, a, o) {
		let s = t instanceof HTMLVideoElement ? t : null, c = s ? {
			width: s.videoWidth,
			height: s.videoHeight
		} : {
			width: t.width,
			height: t.height
		};
		if (!(c.width > 0 && c.height > 0)) {
			s?.poster && this.poster(e, s, n, r, i, a, o);
			return;
		}
		let l = de(n.objectFit, n.objectPosition, r, c, a);
		if (!l) return;
		let u = E(l.dest, r) ? o(r) : f, d = this.key(t, sl(0)), p = tt(c, l.object, this.dpr, !1), m = this.host.sourceOf(t, p);
		if (m) {
			let t = m.state === "ready" ? m.width / c.width : 0, n = {
				x: l.source.x * t,
				y: l.source.y * t,
				width: l.source.width * t,
				height: l.source.height * t
			};
			this.adopt(this.bitmap(d, i, l.dest, u, m, n), e);
			return;
		}
		if (!(s ? se(s) && s.readyState >= 2 : le(t))) {
			s?.poster ? this.poster(e, s, n, r, i, a, o) : s && this.placeholder(e, l.dest, u, i);
			return;
		}
		let h = (this.snapshots.get(t) ?? 0) + 1;
		this.snapshots.set(t, h);
		let g = this.store.putAsync(`still|${d}|${h}`, () => rt(t, p.width, p.height)), _ = p.width / c.width, v = {
			x: l.source.x * _,
			y: l.source.y * _,
			width: l.source.width * _,
			height: l.source.height * _
		};
		this.adopt(this.bitmap(d, i, l.dest, u, g, v), e);
	}
	poster(e, t, n, r, i, a, o) {
		let s = at(t.poster, t, (e) => this.host.loaded(e));
		if (!s) return;
		let c = {
			width: s.naturalWidth,
			height: s.naturalHeight
		}, l = de(n.objectFit, n.objectPosition, r, c, a);
		if (!l) return;
		let u = tt(c, l.object, this.dpr, !1), d = `img|${u.width}x${u.height}|${t.poster}`, p = this.store.get(d) ?? this.store.putAsync(d, () => rt(s, u.width, u.height)), m = u.width / c.width, h = {
			x: l.source.x * m,
			y: l.source.y * m,
			width: l.source.width * m,
			height: l.source.height * m
		}, g = E(l.dest, r) ? o(r) : f;
		this.adopt(this.bitmap(this.key(t, sl(0)), i, l.dest, g, p, h), e);
	}
	form(e, t, n, r, i, a, o, s, c) {
		let l;
		if (t instanceof HTMLSelectElement) l = t.selectedOptions[0]?.text ?? "";
		else if (t instanceof HTMLInputElement) {
			if (rc.has(t.type)) return;
			l = t.value, ic.has(t.type) && !l ? l = t.type === "reset" ? "Reset" : t.type === "submit" ? "Submit" : "" : t.type === "password" && (l = "•".repeat([...l].length));
		} else l = t.value;
		e.value = t instanceof HTMLSelectElement ? `${t.selectedIndex}` : t.value, this.forms.add(e);
		let u = !l && !(t instanceof HTMLSelectElement) ? t.placeholder : "", d = l || u;
		if (!d) return;
		let f = Y(u ? getComputedStyle(t, "::placeholder") : n, []);
		if (!f) return;
		let m = y(r, i[0], i[1], i[2], i[3]), h = this.frames.ensureClip(t, o.clip, o.scroller, m, v(c(), i[0], i[1], i[2], i[3]));
		e.clip = h;
		let g = {
			...o,
			clip: h
		}, _ = tr(f), b = (_.ascent + _.descent) * s, x = f.direction === "rtl", S = f.align, C = (n, r, i) => {
			let o = X(n, f) * s, c = S === "center" ? a.x + (a.width - o) / 2 : S === "right" || S === "end" && !x || S === "start" && x ? a.x + a.width - o : a.x;
			c -= t.scrollLeft * s;
			let l = this.run(this.key(t, sl(i)), n, f, {
				x: c,
				y: r,
				width: o,
				height: b
			}, s, g, !1, e);
			l && this.adopt(l, e);
		}, w = sa(d, f.transform);
		if (!(t instanceof HTMLTextAreaElement)) {
			C(w.replace(/[\r\n]+/g, " "), a.y + (a.height - b) / 2, 0);
			return;
		}
		let T = (n.lineHeight === "normal" ? f.size * 1.2 : p(n.lineHeight)) * s, E = du(w, f, a.width / s), D = a.y - t.scrollTop * s + (T - b) / 2;
		for (let e = 0; e < E.length; e += 1) {
			let t = D + e * T;
			if (t > a.y + a.height) break;
			t + b < a.y || C(E[e] ?? "", t, e);
		}
	}
	recull(e, t) {
		let n = this.cullOf(t);
		if (!n) return;
		let r = k(n, n.width / 3, n.height / 3), i = (e) => {
			for (let a of e.children) if (a.kind !== "text") {
				if (a.boxScroller === t) {
					if (a.state === "culled" && D(a.rect, n)) {
						this.walk(a.el, a.input, a.parent, !0);
						continue;
					}
					if (a.state === "drawn" && a.rect.width > 0 && a.rect.height > 0 && !D(a.rect, r)) {
						this.release(a);
						continue;
					}
					if (a.state === "drawn" && this.partial(a, n)) {
						this.walk(a.el, a.input, a.parent, !1);
						continue;
					}
				}
				a.state === "drawn" && i(a);
			}
		};
		this.partial(e, n) && this.walk(e.el, e.input, e.parent, !1), i(e);
	}
	partial(e, t) {
		for (let n of e.children) if (n.kind === "text" && n.covered && (n.covered.top > t.y || n.covered.bottom < t.y + t.height)) return !0;
		return !1;
	}
	release(e) {
		for (let t of e.children) (t.kind !== "element" || t.parent === e) && this.drop(t);
		this.retireOwn(e), e.children = [], e.state = "culled", this.ledger.markStructural();
	}
};
function iu(e, t) {
	if (e.length !== t.length) return !1;
	for (let n = 0; n < e.length; n += 1) if (e[n] !== t[n]?.key) return !1;
	return !0;
}
function au(e, t, n) {
	if (e.length !== n.length) return !1;
	for (let r = 0; r < e.length; r += 1) {
		let i = e[r], a = n[r];
		if (i.kind !== a.kind) return !1;
		if (i.kind === "element") {
			if (i !== a) return !1;
		} else if (a.kind === "text") {
			if (i.node !== a.node) return !1;
			let e = t[r];
			if (!e || !iu(e, a.drafts)) return !1;
		}
	}
	return !0;
}
function ou(e) {
	let t = document.createTreeWalker(e, NodeFilter.SHOW_TEXT, { acceptNode: (e) => ti(e.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP }).nextNode();
	return t instanceof Text ? t : null;
}
function su(e, t) {
	let n = "", r = e;
	for (; r > 0;) --r, n = String.fromCharCode(97 + r % 26) + n, r = Math.floor(r / 26);
	return t ? n.toUpperCase() : n;
}
function cu(e, t) {
	if (e <= 0 || e >= 4e3) return `${e}`;
	let n = [
		[1e3, "m"],
		[900, "cm"],
		[500, "d"],
		[400, "cd"],
		[100, "c"],
		[90, "xc"],
		[50, "l"],
		[40, "xl"],
		[10, "x"],
		[9, "ix"],
		[5, "v"],
		[4, "iv"],
		[1, "i"]
	], r = "", i = e;
	for (let [e, t] of n) for (; i >= e;) r += t, i -= e;
	return t ? r.toUpperCase() : r;
}
function lu(e) {
	let t = e.parentElement;
	if (e instanceof HTMLLIElement && e.hasAttribute("value")) return e.value;
	if (!t) return 1;
	let n = [...t.children].filter((e) => e.tagName === "LI"), r = t instanceof HTMLOListElement && t.reversed, i = t instanceof HTMLOListElement && t.hasAttribute("start") ? t.start : r ? n.length : 1;
	for (let t of n) {
		if (t instanceof HTMLLIElement && t.hasAttribute("value") && (i = t.value), t === e) return i;
		i += r ? -1 : 1;
	}
	return i;
}
function uu(e, t) {
	switch (t) {
		case "disc": return "•";
		case "circle": return "◦";
		case "square": return "▪";
		case "disclosure-closed": return "▸";
		case "disclosure-open": return "▾";
	}
	if (t.startsWith("\"") || t.startsWith("'")) return t.slice(1, -1);
	let n = lu(e);
	switch (t) {
		case "decimal-leading-zero": return `${n < 10 && n >= 0 ? "0" : ""}${n}.`;
		case "lower-alpha":
		case "lower-latin": return `${su(n, !1)}.`;
		case "upper-alpha":
		case "upper-latin": return `${su(n, !0)}.`;
		case "lower-roman": return `${cu(n, !1)}.`;
		case "upper-roman": return `${cu(n, !0)}.`;
		default: return `${n}.`;
	}
}
function du(e, t, n) {
	let r = [];
	for (let i of e.split(/\r?\n/)) {
		if (!i) {
			r.push("");
			continue;
		}
		let e = "";
		for (let a of i.split(/(?<=\s)/)) {
			let i = e + a;
			e && X(i.trimEnd(), t) > n ? (r.push(e.trimEnd()), e = a) : e = i;
		}
		if (r.push(e.trimEnd()), r.length > 500) break;
	}
	return r;
}
// src/capture/index.ts
var ed = 100, td = 1e3, nd = 3, rd = [
	"class",
	"style",
	"dir",
	"lang",
	"data-theme",
	"data-mode",
	"data-color-scheme"
];
function id(e) {
	if (!(e instanceof SVGElement)) return null;
	let t = e instanceof SVGSVGElement ? e : e.ownerSVGElement;
	for (; t?.ownerSVGElement;) t = t.ownerSVGElement;
	return t;
}
var $ = (e) => {
	if (e.assignedSlot) return e.assignedSlot;
	if (e.parentElement) return e.parentElement;
	let t = e.parentNode;
	return t instanceof ShadowRoot ? t.host : null;
};
function ad(e, t, i) {
	let o = t.telemetry, s = i.backdrop, c = !1, l = !0, u = new ee(), f = new d((e) => {
		p.ready(e), t.requestFrame();
	}), p = new B(f), m = new ot(f, () => t.requestFrame(), (e) => an(e)), h = /* @__PURE__ */ new Map(), g = /* @__PURE__ */ new Set(), _ = /* @__PURE__ */ new Set(), v = /* @__PURE__ */ new Set(), y = /* @__PURE__ */ new Set(), b = /* @__PURE__ */ new WeakSet(), x = /* @__PURE__ */ new WeakSet(), S = /* @__PURE__ */ new WeakSet(), C = new AbortController(), w = C.signal, T = new ru(e, u, f, p, {
		surfaceOf: (e) => t.surfaceOf(e),
		sourceOf: (e, t) => m.resourceOf(e, t),
		loaded: (e) => {
			j(e, "deep"), N();
		},
		shadow: (e) => {
			S.has(e) || (S.add(e), U.observe(e, P), K(e, "scroll", tt));
		},
		watch: (e) => {
			b.has(e) || (b.add(e), G?.observe(e));
		},
		tainted: () => o.tick("page.capture.tainted")
	});
	function j(t, n) {
		if (c || !t) return null;
		let r = t.nodeType === 1 ? t : t instanceof ShadowRoot ? t.host : t.parentElement, i = n;
		for (; r && !T.records.has(r);) r = $(r), i = "shallow";
		return r ? (h.get(r) !== "deep" && h.set(r, i), r) : T.records.has(e) ? null : (h.set(e, "deep"), e);
	}
	let M = null, te = typeof requestIdleCallback == "function";
	function N() {
		c || M !== null || (M = te ? requestIdleCallback(Y, { timeout: 250 }) : window.setTimeout(Y, 50));
	}
	let P = {
		subtree: !0,
		childList: !0,
		attributes: !0,
		attributeOldValue: !0,
		characterData: !0
	}, ne = (e) => e.nodeType === 1 ? e.hasAttribute("data-lg-canvas") || e.hasAttribute("data-lg-ignore") : e.nodeType === 8, F = (e) => !!(e.nodeType === 1 ? e : e.parentElement)?.closest("[data-lg-ignore],[data-lg-canvas]"), I = /* @__PURE__ */ new WeakMap(), L = 0, R = /* @__PURE__ */ new WeakMap();
	function z(e) {
		let n = R.get(e);
		if (n?.generation === L) return n.value;
		let r = e.drafts.length === 0;
		for (let n of e.children) {
			if (!r) break;
			r = n.kind === "element" ? t.surfaceOf(n.el) ? n.drafts.length === 0 : z(n) : !1;
		}
		return n ? (n.generation = L, n.value = r) : R.set(e, {
			generation: L,
			value: r
		}), r;
	}
	let V = /* @__PURE__ */ new Set();
	function H() {
		for (let e of V) {
			let t = e.el;
			if (T.records.get(t) === e && e.state === "culled") {
				let n = u.scrollers.get(e.boxScroller)?.cull, r = t.getBoundingClientRect();
				if (n && r.width > 0 && r.height > 0) {
					let t = u.normalise(r, e.boxScroller);
					if (!D(t, n)) {
						e.rect = t;
						continue;
					}
				}
			}
			j(t, "deep") && N();
		}
		V.clear();
	}
	function re(e, t, r) {
		if (!(e instanceof HTMLElement)) return !1;
		let i = T.records.get(e);
		if (!i) return !1;
		if (r === "style" && i.state !== "hidden" && z(i) && n(t, e.getAttribute("style"))) {
			if (i.state === "culled") return V.add(i), !0;
			if (I.has(e)) return !0;
		}
		if (i.state !== "drawn" || !z(i)) return !1;
		let a = getComputedStyle(e), o = [
			a.display,
			a.visibility,
			a.opacity,
			a.backgroundColor,
			a.backgroundImage,
			a.borderTopWidth,
			a.borderRightWidth,
			a.borderBottomWidth,
			a.borderLeftWidth,
			a.borderTopColor,
			a.boxShadow,
			a.outlineStyle,
			a.filter,
			a.clipPath,
			a.overflow,
			a.zIndex,
			a.position,
			e.offsetWidth,
			e.offsetHeight
		].join("|"), s = I.get(e);
		return I.set(e, o), s === o;
	}
	let U = new MutationObserver((e) => {
		let t = !1;
		for (let n of e) {
			let e = n.target;
			if (!F(e)) {
				if (n.type === "attributes") {
					let r = n.attributeName ?? "";
					if (r.startsWith("data-lg-") || a(n) || (r === "style" || r === "class") && re(e, n.oldValue, r)) continue;
					let i = id(e);
					i && dt(i), t = j(i ?? e, "deep") !== null || t;
				} else if (n.type === "characterData") {
					let n = id(e.parentElement);
					n && dt(n), t = j(n ?? e.parentElement, n ? "deep" : "shallow") !== null || t;
				} else {
					let r = [...n.addedNodes, ...n.removedNodes];
					if (r.length && r.every(ne)) continue;
					let i = id(e);
					i && dt(i), t = j(i ?? e, i ? "deep" : "shallow") !== null || t;
				}
			}
		}
		t && N();
	});
	U.observe(e, P);
	let W = new MutationObserver(() => {
		j(e, "deep"), N();
	});
	for (let t of [document.documentElement, document.body]) t && !e.contains(t) && t !== e && W.observe(t, {
		attributes: !0,
		attributeFilter: rd
	});
	let G = typeof ResizeObserver < "u" ? new ResizeObserver((t) => {
		let n = !1;
		for (let r of t) x.has(r.target) ? n = j(r.target, r.target === e ? "deep" : "shallow") !== null || n : x.add(r.target);
		n && N();
	}) : null;
	b.add(e), G?.observe(e);
	let K = (e, t, n) => e.addEventListener(t, n, {
		capture: !0,
		passive: !0,
		signal: w
	}), ie = (e) => {
		let t = e.composedPath()[0] ?? e.target;
		return t instanceof Element ? t : null;
	}, ae = (e) => !!e.closest("[data-lg-ignore]"), oe = (e) => {
		let t = ie(e);
		t && !ae(t) && j(t, "deep") && N();
	};
	for (let t of [
		"load",
		"error",
		"input",
		"change",
		"toggle",
		"focusin",
		"focusout"
	]) K(e, t, oe);
	let se = (e) => {
		e && !ae(e) && (v.add(e), t.requestFrame());
	}, ce = (e) => {
		if (!e || !v.delete(e)) return;
		let n = j(e, "deep");
		n && (_.add(n), N(), t.requestFrame());
	};
	K(e, "transitionrun", (e) => se(ie(e))), K(e, "animationstart", (e) => se(ie(e)));
	for (let t of [
		"transitionend",
		"transitioncancel",
		"animationend",
		"animationcancel"
	]) K(e, t, (e) => ce(ie(e)));
	let le = /* @__PURE__ */ new WeakSet();
	function ue() {
		let n = t.scriptedAnimations ? t.scriptedAnimations() : null;
		if (n === null && typeof e.getAnimations != "function") return;
		let i = n ?? e.getAnimations({ subtree: !0 });
		for (let t of i) {
			if (!r(t) || le.has(t) || t.playState !== "running") continue;
			let i = t.effect instanceof KeyframeEffect ? t.effect.target : null;
			if (n !== null && i && e !== document.body && !e.contains(i) || (le.add(t), !i || ae(i))) continue;
			se(i);
			let a = () => ce(i);
			t.addEventListener("finish", a, {
				once: !0,
				signal: w
			}), t.addEventListener("cancel", a, {
				once: !0,
				signal: w
			}), t.addEventListener("remove", a, {
				once: !0,
				signal: w
			});
		}
	}
	let de = (t) => {
		let n = ie(t);
		if (!n || ae(n)) return;
		let r = t.relatedTarget, i = n;
		if (r instanceof Node) {
			let t = 0;
			for (let a = $(n); a && a !== e && !a.contains(r) && t < nd; a = $(a)) i = a, t += 1;
		}
		j(i, "deep") && N();
	};
	K(e, "pointerover", de), K(e, "pointerout", de);
	let et = (e) => {
		e.moved = !0;
		for (let t of e.sticky) y.add(t);
		t.onScrolled ? t.onScrolled() : t.requestFrame();
	}, tt = (e) => {
		let n = e.target;
		if (n === document || n === document.documentElement || n === document.body || !(n instanceof Element) || ae(n)) return;
		let r = u.scrollerFor(n);
		r ? et(r) : T.records.has(n) && j(n, "deep") && (g.add(n), t.onScrolled ? t.onScrolled() : t.requestFrame());
	};
	K(e, "scroll", tt), window.addEventListener("scroll", () => {
		let e = u.scrollers.get(0);
		e && et(e);
	}, {
		passive: !0,
		signal: w
	}), window.visualViewport?.addEventListener("scroll", () => t.requestFrame(), {
		passive: !0,
		signal: w
	}), window.visualViewport?.addEventListener("resize", () => t.requestFrame(), {
		passive: !0,
		signal: w
	}), window.addEventListener("resize", () => {
		j(e, "deep"), N();
	}, {
		passive: !0,
		signal: w
	});
	let nt = () => {
		typeof matchMedia == "function" && matchMedia(`(resolution: ${devicePixelRatio}dppx)`)?.addEventListener?.("change", () => {
			T.epoch += 1, j(e, "deep"), g.add(e), t.requestFrame(), nt();
		}, {
			once: !0,
			signal: w
		});
	};
	nt(), document.fonts?.addEventListener("loadingdone", () => {
		T.epoch += 1, er.clear(), on = "", j(e, "deep"), N();
	}, { signal: w });
	let q = null;
	function rt() {
		if (q) return q;
		q = [];
		let e = {
			x: 0,
			y: 0,
			width: innerWidth,
			height: innerHeight
		};
		for (let n of t.surfaces()) {
			if (!n.isConnected) continue;
			let r = t.surfaceOf(n);
			if (!r) continue;
			let i = t.surfaceRect?.(n), a;
			if (i) {
				if (i.width <= 0 || i.height <= 0) continue;
				a = k(i, ed, ed);
			} else {
				let e = n.getBoundingClientRect();
				if (e.width <= 0 || e.height <= 0) continue;
				a = k({
					x: e.left,
					y: e.top,
					width: e.width,
					height: e.height
				}, ed, ed);
			}
			q.push({
				id: r.id,
				labelsInGlass: r.labelsInGlass,
				rank: r.rank,
				rect: a,
				onScreen: D(a, e)
			});
		}
		return q;
	}
	function it(e) {
		let n = T.records.get(e);
		for (let t = e; !n && t; t = $(t)) n = T.records.get(t);
		if (!n) return !1;
		let r = t.surfaceOf(n.el), i = r ? r.id : n.input.owner, a = rt();
		if (i !== 0 && (r?.labelsInGlass || a.some((e) => e.id === i && e.labelsInGlass))) return !0;
		let o = n.rect, s = n.boxScroller;
		for (let e = n.parent; (o.width <= 0 || o.height <= 0) && e; e = e.parent) o = e.rect, s = e.boxScroller;
		let c = u.chain(s), l = A(o, -c.x, -c.y);
		if (i === 0) return a.some((e) => e.onScreen && D(e.rect, l));
		let d = a.find((e) => e.id === i)?.rank;
		return a.some((e) => e.onScreen && e.id !== i && (d === void 0 || e.rank === void 0 || e.rank > d) && D(e.rect, l));
	}
	let J = (e) => {
		let t = 0;
		for (let n = $(e); n; n = $(n)) t += 1;
		return t;
	};
	function at(e) {
		let t = u.chain(e.id);
		if (e.id === 0) return {
			x: t.x,
			y: t.y,
			width: innerWidth,
			height: innerHeight
		};
		let n = u.clipRect(e.clip);
		if (!n) return null;
		let r = u.chain(e.parent);
		return A(n, t.x - r.x, t.y - r.y);
	}
	function st(e) {
		let t = at(e);
		if (!t || !e.cull) return 0;
		let n = Math.max(t.width, 256), r = Math.max(t.height, 256);
		return O(k(e.cull, -n * .85, -r * .85), t) ? +!O(k(e.cull, -n * .5, -r * .5), t) : 2;
	}
	function ct(t) {
		let n = at(t), r = t.id === 0 ? T.records.get(e) : t.el ? T.records.get(t.el) : void 0;
		n && r && (t.cull = k(n, Math.max(n.width, 256), Math.max(n.height, 256)), T.recull(r, t.id));
	}
	let lt = 1, ut = NaN;
	function en() {
		let { width: t } = e.getBoundingClientRect();
		if (t === ut) return !1;
		ut = t;
		let n = lt;
		return lt = eu(e), Math.abs(lt - n) > .001;
	}
	function tn(t, n, r) {
		o.time("page.capture", () => {
			let i = en() || !T.records.has(e), a = i || t.some(([t, n]) => t === e && n === "deep"), o = t.map(([e]) => e);
			for (let t of n) o.push(t.el ?? e);
			for (let e of r) o.push(e.el);
			T.begin(o, a);
			try {
				if (i) T.walk(e, tu(e), null, !0);
				else {
					let e = t.map(([e, t]) => ({
						element: e,
						mode: t,
						depth: J(e)
					}));
					e.sort((e, t) => e.depth - t.depth);
					let n = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Set();
					for (let { element: t, mode: i } of e) {
						let e = !1;
						for (let r = $(t); r && !e; r = $(r)) e = n.has(r);
						if (e) continue;
						let a = T.records.get(t);
						if (!a) continue;
						let o = a.rect;
						T.walk(t, a.input, a.parent, i === "deep"), i === "deep" && n.add(t), a.parent && !E(o, a.rect) && r.add(a.parent);
					}
					let i = [...r].sort((e, t) => J(t.el) - J(e.el)), a = /* @__PURE__ */ new Set();
					for (let e of i) for (let t = e; t && !a.has(t) && (a.add(t), T.records.get(t.el) === t); t = t.parent) {
						let e = t.rect;
						if (T.walk(t.el, t.input, t.parent, !1), E(e, t.rect)) break;
					}
				}
				for (let e of r) T.records.get(e.el) === e && e.state !== "hidden" && T.reconcile(e);
				for (let e of n) ct(e);
				T.flushText(), p.commit(T.records.get(e) ?? null);
			} finally {
				T.end(), L += 1;
			}
		});
	}
	function nn() {
		if (!T.records.has(e) || !l && !p.pending && !f.hasPending() && !u.hasChanges()) return !1;
		let { upsert: n, remove: r } = p.take(), { bitmaps: i, transfer: a, releases: c } = f.take(), { scrollers: d, clips: m } = u.take(l);
		if (!l && !n.length && !r.length && !i.length && !c.length && !d.length && !m.length) return !1;
		let h = {
			reset: l,
			scrollers: d,
			clips: m,
			upsert: n,
			remove: r,
			bitmaps: i,
			releaseBitmaps: c,
			backdrop: s
		};
		return l = !1, o.tick("page.capture.items", n.length), t.send(h, a), !0;
	}
	let rn = -1e400;
	function Y() {
		if (M = null, c) return;
		if (T.records.has(e) && t.busy?.()) {
			let e = performance.now();
			if (rn === -1e400 && (rn = e), e - rn < td) {
				N();
				return;
			}
		}
		rn = -1e400, q = null, u.begin(), H();
		let n = [...h];
		h.clear(), g.clear(), _.clear();
		let r = [];
		for (let e of u.scrollers.values()) e.moved && (e.moved = !1, st(e) > 0 && r.push(e));
		let i = [...y];
		y.clear(), (n.length || r.length || i.length) && tn(n, r, i), u.prune(), nn() && t.requestFrame();
	}
	function an(n) {
		if (c) return;
		L += 1;
		let r = j(n ?? e, "deep");
		r && g.add(r), N(), t.requestFrame();
	}
	return h.set(e, "deep"), g.add(e), N(), {
		scrollDeltas: () => u.deltas(),
		scrolledFrom: (e) => u.movedFrom(e),
		invalidate: an,
		flush: function() {
			if (c) return;
			q = null, u.begin(), H();
			for (let e of T.forms) {
				let t = e.el;
				!t.isConnected || T.records.get(t) !== e ? T.forms.delete(e) : (t instanceof HTMLSelectElement ? `${t.selectedIndex}` : t.value) !== e.value && j(t, "deep") && (it(t) && g.add(t), N());
			}
			ue();
			let n = !1;
			for (let e of v) {
				if (!e.isConnected) {
					v.delete(e);
					continue;
				}
				if (!it(e)) continue;
				let t = j(e, "deep");
				t && (g.add(t), n = !0);
			}
			let r = [];
			for (let [t, n] of h) (t === e && !T.records.has(e) || g.has(t) || it(t)) && r.push([t, n]);
			for (let [e] of r) h.delete(e), g.delete(e);
			_.clear();
			let i = [], a = !1;
			for (let e of u.scrollers.values()) {
				if (!e.moved) continue;
				let t = st(e);
				t === 2 ? (e.moved = !1, i.push(e)) : t === 1 ? a = !0 : e.moved = !1;
			}
			let o = [...y];
			y.clear(), (r.length || i.length || o.length) && tn(r, i, o), (a || h.size) && N(), nn(), n && t.requestFrame();
		},
		addSource: (e) => m.add(e),
		scrollerOf: (e) => u.scrollerFor(e)?.id ?? null,
		settled(t) {
			if (t === void 0) return T.records.has(e) && g.size === 0 && _.size === 0 && !f.busy;
			if (f.busy) {
				for (let e of p.live.values()) if (e.owner === t && e.kind === "bitmap" && !e.res.owned && e.res.state === "pending") return !1;
			}
			return !0;
		},
		destroy() {
			c || (c = !0, M !== null && (te ? cancelIdleCallback(M) : clearTimeout(M), M = null), C.abort(), U.disconnect(), W.disconnect(), G?.disconnect(), m.dispose(), f.dispose(), h.clear(), g.clear(), _.clear(), v.clear(), y.clear(), V.clear());
		}
	};
}
export { ad as createCapture };
