// src/core/tone.ts
// src/core/spring.ts
var f = {
	displacement: 1e-4,
	speed: .001
}, p = (e = 0) => ({
	value: e,
	velocity: 0,
	target: e,
	params: null,
	active: false
}), m = (e) => ({
	...e,
	clamp: true
});
function h(e, t, n, r) {
	e.target = t, e.params = n, e.active = true;
}
function g(e, t) {
	e.value = t, e.target = t, e.velocity = 0, e.active = false;
}
function _(e, t, n, r) {
	let i = 2 * Math.PI / e.response, a = e.dampingRatio;
	if (a < 1) {
		let e = i * Math.sqrt(1 - a * a), o = Math.exp(-a * i * r), s = (n + a * i * t) / e, c = Math.cos(e * r), l = Math.sin(e * r);
		return {
			offset: o * (t * c + s * l),
			velocity: o * ((s * e - a * i * t) * c - (t * e + a * i * s) * l)
		};
	}
	if (a === 1) {
		let e = n + i * t, a = Math.exp(-i * r);
		return {
			offset: (t + e * r) * a,
			velocity: (e - i * (t + e * r)) * a
		};
	}
	let o = i * Math.sqrt(a * a - 1), s = -a * i + o, c = -a * i - o, l = (n - s * t) / (c - s), u = t - l, d = Math.exp(s * r), f = Math.exp(c * r);
	return {
		offset: u * d + l * f,
		velocity: u * s * d + l * c * f
	};
}
function v(e, t) {
	if (!e.active || !e.params || !(t > 0)) return e.active;
	let n = e.value - e.target, { offset: r, velocity: i } = _(e.params, n, e.velocity, t), a = e.params.clamp === true && (r === 0 || n !== 0 && Math.sign(r) !== Math.sign(n)), o = Math.abs(r) < f.displacement && Math.abs(i) < f.speed;
	return a || o ? (e.value = e.target, e.velocity = 0, e.active = false) : (e.value = e.target + r, e.velocity = i), e.active;
}
function y(e, t, n, r, i) {
	let a = 2 * Math.PI / r.response, o = t + (a * a * (n - e) - 2 * r.dampingRatio * a * t) * i;
	return {
		value: e + o * i,
		rate: o
	};
}
var x = .99, S = {
	rise: {
		dampingRatio: .8,
		response: .18
	},
	fall: {
		dampingRatio: 1,
		response: .44
	},
	slice: 1 / 120,
	gone: .001,
	restValue: 5e-4,
	restRate: .005
}, C = {
	limit: 32,
	crossLimit: 12,
	drift: 1.1,
	resistance: .12,
	squeeze: .38,
	segmentLimit: 6
}, w = {
	lift: {
		rise: {
			dampingRatio: .54,
			response: .18
		},
		fall: {
			dampingRatio: .45,
			response: .3
		},
		fallsIfPeakedOnRelease: true
	},
	scale: 1 + 16 / 90,
	measuredSize: 90,
	pullLimit: 32,
	drift: 1.1,
	minimumGrow: 5.5,
	follow: {
		dampingRatio: .82,
		response: .14
	},
	settle: {
		dampingRatio: .62,
		response: .33
	}
}, T = {
	lift: {
		rise: m({
			dampingRatio: .85,
			response: .185
		}),
		fall: m({
			dampingRatio: .86,
			response: .225
		}),
		fallsIfPeakedOnRelease: true
	},
	tap: m({
		dampingRatio: .84,
		response: .315
	}),
	snap: m({
		dampingRatio: .86,
		response: .245
	}),
	follow: {
		dampingRatio: .84,
		response: .19
	},
	growRise: {
		dampingRatio: .74,
		response: .235
	},
	growFall: {
		dampingRatio: .78,
		response: .265
	},
	recoil: {
		dampingRatio: .62,
		response: .33
	},
	pressWidth: 1.047,
	pressHeight: 1.06,
	outsetAlong: .28,
	outsetAcross: .22,
	magnify: 1.12,
	followSlopPx: 2,
	minLiftMs: 135
}, E = {
	fade: {
		dampingRatio: 1,
		response: .16
	},
	slide: {
		dampingRatio: .9,
		response: .15
	}}, D = {
	spring: {
		dampingRatio: .52,
		response: .235
	},
	fastAt: 850,
	fastest: .108,
	jolt: 6,
	narrowest: -0.115,
	widest: .14
}, O = {
	lift: {
		rise: {
			dampingRatio: .82,
			response: .18
		},
		fall: m({
			dampingRatio: .9,
			response: .245
		}),
		fallsIfPeakedOnRelease: true
	},
	tap: {
		dampingRatio: .84,
		response: .34
	},
	snap: {
		dampingRatio: .86,
		response: .32
	},
	follow: {
		dampingRatio: .82,
		response: .14
	},
	outsetAlong: .4,
	outsetAcross: .34,
	followSlopPx: 3,
	magnify: 1.19,
	minLiftMs: 180
}, k = {
	spring: {
		dampingRatio: .48,
		response: .26
	},
	fastAt: 520,
	fastest: .09,
	jolt: 5.5,
	narrowest: -0.06,
	widest: .11
}, A = 2.4, j = 1.65; ({
	lift: {
		rise: m({
			dampingRatio: .78,
			response: .16
		}),
		fall: m({
			dampingRatio: .87,
			response: .28
		})}}); var P = () => ({
	phase: "resting",
	value: p(0)
}), F = (e, t) => {
	e.phase = "falling", h(e.value, 0, t.fall);
};
function te(e, t) {
	e.phase = "rising", h(e.value, 1, t.rise);
}
function ne(e, t) {
	let n = e.phase === "rising" || e.phase === "waiting", r = t.fallsIfPeakedOnRelease && e.value.value >= .99;
	n && !r ? e.phase = "waiting" : F(e, t);
}
function I(e, t, n) {
	v(e.value, t);
	let r = e.value.value >= x;
	e.phase === "rising" && r ? e.phase = "peaked" : e.phase === "waiting" && r ? F(e, n) : e.phase === "falling" && !e.value.active && (e.phase = "resting");
}
var L = (e) => e.value.active || e.phase === "waiting", R = () => ({
	state: { phase: "idle" },
	value: 0,
	rate: 0
}), z = (e) => e.state.phase === "rising" || e.state.phase === "full";
function B(e) {
	e.state = { phase: "rising" };
}
function V(e) {
	e.state.phase === "rising" ? e.state = { phase: "finishing" } : e.state.phase === "full" && (e.state = {
		phase: "lingering",
		wait: 0,
		waitRate: 0
	});
}
function H(e) {
	switch (e.state.phase) {
		case "rising":
		case "full": return Math.abs(e.value - 1) > S.restValue || Math.abs(e.rate) > S.restRate;
		case "lingering": return true;
		case "idle":
		case "finishing":
		case "falling": return e.value > 0;
	}
}
var U = (e, t) => {
	let n = y(e.value, e.rate, 1, S.rise, t);
	return e.value = n.value, e.rate = n.rate, e.value >= 1;
};
function W(e, t) {
	let { state: n } = e;
	switch (n.phase) {
		case "idle": return;
		case "rising":
			U(e, t) && (e.state = { phase: "full" });
			return;
		case "full":
			U(e, t);
			return;
		case "finishing":
			if (e.value <= 0) {
				e.state = { phase: "idle" };
				return;
			}
			U(e, t) && (e.state = { phase: "falling" });
			return;
		case "lingering": {
			U(e, t);
			let r = y(n.wait, n.waitRate, 1, S.rise, t);
			e.state = r.value >= 1 ? { phase: "falling" } : {
				phase: "lingering",
				wait: r.value,
				waitRate: r.rate
			};
			return;
		}
		case "falling": {
			let n = y(e.value, e.rate, 0, S.fall, t), r = n.value <= S.gone;
			e.value = r ? 0 : n.value, e.rate = r ? 0 : n.rate, r && (e.state = { phase: "idle" });
			return;
		}
	}
}
function G(e, t) {
	for (let n = t; n > 0; n -= S.slice) W(e, Math.min(S.slice, n));
}

// src/core/geometry.ts
var Y = (e, t, n) => Math.min(n, Math.max(t, e)), X = (e) => ({
	x: e.x - e.width / 2,
	y: e.y - e.height / 2,
	width: e.width,
	height: e.height
});
// src/core/rubber-band.ts
function An(e, t, n = .55) {
	return !(t > 0) || e === 0 ? 0 : Math.sign(e) * (1 - 1 / (Math.abs(e) * n / t + 1)) * t;
}
function Mn(e, t, n, r, i = n) {
	let a = e.x < t.x ? e.x - t.x : e.x > t.x + t.width ? e.x - t.x - t.width : 0, o = e.y < t.y ? e.y - t.y : e.y > t.y + t.height ? e.y - t.y - t.height : 0;
	return {
		x: An(a, n, r),
		y: An(o, i, r)
	};
}
// src/motion/stretch.ts
var Nn = () => ({
	x: p(0),
	y: p(0)
});
function Pn(e, t, n, r, i = C.limit, a = i) {
	let o = Mn(t, n, i, C.resistance, a);
	(o.x !== e.x.target || e.x.active) && h(e.x, o.x, r), (o.y !== e.y.target || e.y.active) && h(e.y, o.y, r);
}
function Fn(e, t) {
	h(e.x, 0, t), h(e.y, 0, t);
}
function In(e, t) {
	v(e, t) && Math.abs(e.value - e.target) < .005 && Math.abs(e.velocity) < .1 && g(e, e.target);
}
function Ln(e, t) {
	In(e.x, t), In(e.y, t);
}
var Rn = (e) => e.x.active || e.y.active;
function zn(e, t, n, r, i = .5, a = .5) {
	let o = t.x.value, s = t.y.value, c = 1 / (1 + Math.abs(s) / Math.max(e.height, 1e-6) * C.squeeze), l = 1 / (1 + Math.abs(o) / Math.max(e.width, 1e-6) * C.squeeze);
	return {
		x: e.x + e.width / 2 + o * i,
		y: e.y + e.height / 2 + s * a,
		width: (e.width * n + Math.abs(o)) * c,
		height: (e.height * r + Math.abs(s)) * l
	};
}
// src/motion/press.ts
function Bn(e) {
	return e > 0 ? 1 + Y(e * (w.scale - 1), w.minimumGrow, w.measuredSize * (w.scale - 1)) / e : 1;
}
function Vn(e = {}) {
	let t = {
		x: 0,
		y: 0,
		width: 0,
		height: 0
	}, r = P(), i = R(), o = Nn(), s = e.pullLimit ?? w.pullLimit, c = () => e.reducedMotion?.() ?? false;
	return {
		get pressed() {
			return z(i);
		},
		size(e, n) {
			t = {
				x: 0,
				y: 0,
				width: e,
				height: n
			};
		},
		press() {
			B(i), c() || te(r, w.lift);
		},
		move(e) {
			z(i) && !c() && Pn(o, e, t, w.follow, Math.min(s, t.width * .45), Math.min(s, t.height * .45));
		},
		release() {
			z(i) && (ne(r, w.lift), Fn(o, w.settle)), V(i);
		},
		advance(s) {
			G(i, s), c() ? (g(o.x, 0), g(o.y, 0), g(r.value, 0), r.phase = "resting") : (I(r, s, w.lift), Ln(o, s));
			let l = 1 + ((e.scale ?? Bn(t.width)) - 1) * r.value.value;
			return {
				body: X(zn(t, o, l, l, w.drift, w.drift)),
				scale: l,
				light: i.value,
				moving: H(i) || L(r) || Rn(o)
			};
		}
	};
}
var Un = () => ({
	stretch: 0,
	rate: 0,
	pace: 0
});
function Wn(e, t, n, r) {
	if (r <= 0) return;
	let i = Math.min(1, Math.abs(t) / n.fastAt), a = n.jolt * Math.min(0, i - e.pace), o = y(e.stretch, e.rate + a, i * n.fastest, n.spring, r);
	e.stretch = Y(o.value, n.narrowest, n.widest), e.rate = o.rate, e.pace = i, i === 0 && !Gn(e) && (e.rate = 0, e.stretch = 0);
}
var Gn = (e) => Math.abs(e.stretch) > 5e-4 || Math.abs(e.rate) > .005;
// src/motion/lens.ts
function Kn(e, t, n = {}) {
	let r = e, o = () => n.reducedMotion?.() ?? false, s = n.profile === "segmented", l = s ? O : T, { minLiftMs: u, magnify: g$1, outsetAlong: _, outsetAcross: v$1 } = l, b = (e, t) => {
		o() ? g(I$1.x, e) : h(I$1.x, e, t);
	}, T$1 = (e) => {
		let t = r.segments[Y(e, 0, Math.max(0, r.segments.length - 1))];
		return t ? t.x + t.width / 2 : r.bar.x + r.bar.width / 2;
	}, k$1 = () => T$1(0) > T$1(r.segments.length - 1), M = () => T$1(k$1() ? r.segments.length - 1 : 0), N = () => T$1(k$1() ? 0 : r.segments.length - 1), P$1 = (e) => {
		let t = r.segments, n = {
			width: r.bar.height,
			height: r.bar.height,
			y: r.bar.y + r.bar.height / 2
		};
		if (t.length === 0) return n;
		let i = k$1(), a = (e) => {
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
	}, F = (e) => {
		let t = I$1.selected, n = Infinity;
		return r.segments.forEach((i, a) => {
			if (r.disabled?.[a]) return;
			let o = Math.abs(T$1(a) - e);
			o < n && (n = o, t = a);
		}), t;
	}, I$1 = {
		selected: t,
		touch: { phase: "idle" },
		finger: {
			originX: 0,
			drag: 0,
			pointerY: null
		},
		x: p(T$1(t)),
		lift: P(),
		bar: {
			grow: p(0),
			pull: Nn(),
			light: R()
		},
		deform: Un(),
		hover: {
			index: null,
			alpha: p(0),
			x: p(T$1(t))
		},
		pressedAt: 0,
		liftHoldUntil: null
	}, L$1 = () => I$1.touch.phase === "pressed" || I$1.touch.phase === "dragging", R$1 = () => {
		I$1.liftHoldUntil = null, ne(I$1.lift, l.lift);
	}, z = () => {
		if (o()) return;
		let { finger: e } = I$1, t = {
			x: e.originX + e.drag,
			y: e.pointerY ?? r.bar.y + r.bar.height / 2
		};
		s ? Pn(I$1.bar.pull, t, r.bar, l.follow, C.segmentLimit, 0) : Pn(I$1.bar.pull, t, r.bar, l.follow, C.limit, C.crossLimit);
	}, B$1 = (e, t) => {
		I$1.touch.phase === "idle" && (I$1.touch = { phase: "settling" }), I$1.selected = e, b(T$1(e), t);
	}, V$1 = () => {
		let e = I$1.hover.index;
		return !s || e === null || L$1() || I$1.lift.value.value > .001 || e === I$1.selected || e < 0 || e >= r.segments.length || r.disabled?.[e] ? null : e;
	}, H$1 = (e) => {
		let { alpha: t, x: n } = I$1.hover, r = V$1();
		if (r !== null) {
			let e = T$1(r);
			o() || t.value <= .001 ? g(n, e) : n.target !== e && h(n, e, E.slide);
		}
		let i = r === null ? 0 : 1;
		o() ? g(t, i) : t.target !== i && h(t, i, E.fade), v(t, e), v(n, e);
	};
	return {
		get selected() {
			return I$1.selected;
		},
		get touching() {
			return L$1();
		},
		get dragging() {
			return I$1.touch.phase === "dragging";
		},
		layout(e) {
			r = e, I$1.selected = Y(I$1.selected, 0, Math.max(0, e.segments.length - 1)), !L$1() && !I$1.x.active ? g(I$1.x, T$1(I$1.selected)) : L$1() || h(I$1.x, T$1(I$1.selected), I$1.x.params ?? l.tap);
		},
		hover(e) {
			I$1.hover.index = e;
		},
		press(e, t, n = performance.now()) {
			I$1.touch = {
				phase: "pressed",
				index: e
			}, I$1.pressedAt = n, I$1.liftHoldUntil = null, I$1.finger = {
				originX: t.x,
				drag: 0,
				pointerY: null
			};
			let r = T$1(e);
			I$1.x.target !== r && b(r, l.tap), o() || (g(I$1.hover.alpha, 0), te(I$1.lift, l.lift), s || (B(I$1.bar.light), h(I$1.bar.grow, 1, T.growRise)));
		},
		move(e) {
			let t = I$1.touch;
			if (t.phase !== "pressed" && t.phase !== "dragging") return;
			I$1.finger.pointerY = e.y;
			let n = t.index, r = e.x - I$1.finger.originX, i = l.followSlopPx;
			t.phase === "pressed" && Math.abs(r) < i || (I$1.touch = {
				phase: "dragging",
				index: n
			}, I$1.finger.drag = r, b(Y(T$1(n) + r, M(), N()), l.follow)), z();
		},
		release(e, t = performance.now()) {
			let n = I$1.touch, i = n.phase === "dragging", a = n.phase === "pressed" || n.phase === "dragging" ? n.index : null, d = I$1.selected;
			I$1.touch = { phase: "settling" }, s || (V(I$1.bar.light), I$1.bar.grow.target !== 0 && h(I$1.bar.grow, 0, T.growFall)), o() || Fn(I$1.bar.pull, T.recoil), e && a !== null && i ? B$1(F(T$1(a) + I$1.finger.drag), l.snap) : e && a !== null && !r.disabled?.[a] ? B$1(a, l.tap) : b(T$1(I$1.selected), l.tap);
			let f = I$1.selected !== d && !o() ? I$1.pressedAt + u : 0;
			return t < f ? I$1.liftHoldUntil = f : I$1.lift.phase !== "resting" && R$1(), I$1.selected;
		},
		select(e, t = true) {
			L$1() || (!t || o() ? (I$1.selected = e, g(I$1.x, T$1(e))) : (e !== I$1.selected || I$1.x.target !== T$1(e)) && (B$1(e, l.tap), R$1()));
		},
		advance(e, t) {
			o() && (I$1.liftHoldUntil = null, I$1.lift.phase = "resting", g(I$1.lift.value, 0), g(I$1.x, I$1.x.target), g(I$1.bar.grow, 0), g(I$1.bar.pull.x, 0), g(I$1.bar.pull.y, 0), I$1.deform.stretch = I$1.deform.rate = I$1.deform.pace = 0), I$1.liftHoldUntil !== null && t >= I$1.liftHoldUntil && R$1(), I(I$1.lift, e, l.lift);
			let n = Y(I$1.lift.value.value, 0, 1);
			for (let t = Math.min(e, .1); t > 0; t -= 1 / 120) {
				let e = Math.min(t, 1 / 120);
				v(I$1.x, e), Wn(I$1.deform, n > 0 ? I$1.x.velocity : 0, s ? k : D, e);
			}
			I$1.touch.phase === "settling" && !I$1.x.active && (I$1.touch = { phase: "idle" }), G(I$1.bar.light, e), H$1(e);
			let c = I$1.deform.stretch * n, u = s ? A : j, d = I$1.x.value, m = P$1(d), h = m.width + 2 * _ * m.height * n, b = m.height * (1 + 2 * v$1 * n), x = Y(n / .32, 0, 1), S = Y(1 - n / .55, 0, 1);
			v(I$1.bar.grow, e);
			let C$1 = 1 + (T.pressWidth - 1) * I$1.bar.grow.value, w = 1 + (T.pressHeight - 1) * I$1.bar.grow.value;
			Ln(I$1.bar.pull, e);
			let T$1 = r.bar, D$1 = s ? {
				x: T$1.x + T$1.width / 2,
				y: T$1.y + T$1.height / 2,
				width: T$1.width,
				height: T$1.height
			} : zn(T$1, I$1.bar.pull, C$1, w, C.drift), O = T$1.x + T$1.width / 2, k$1 = T$1.y + T$1.height / 2, M = D$1.width / Math.max(T$1.width, 1e-6), N = D$1.height / Math.max(T$1.height, 1e-6), F = s ? I$1.bar.pull.x.value : 0, L$1 = X({
				x: D$1.x + (d - O) * M + F / 2,
				y: D$1.y + (m.y - k$1) * N,
				width: h * (1 + c) * (M / C$1) + Math.abs(F),
				height: b * (1 - u * c) * (N / w)
			}), z = I$1.hover.x.value, B = P$1(z), V = Y(I$1.hover.alpha.value, 0, 1), ie = {
				x: D$1.x + (z - O) * M,
				y: D$1.y + (B.y - k$1) * N,
				width: B.width * M,
				height: B.height * N
			}, ae = Rn(I$1.bar.pull) || I$1.bar.grow.active || L(I$1.lift) || I$1.x.active || H(I$1.bar.light) || Gn(I$1.deform) || I$1.liftHoldUntil !== null || I$1.hover.alpha.active || I$1.hover.x.active;
			return {
				bar: X(D$1),
				barLight: I$1.bar.light.value,
				pill: L$1,
				pillAlpha: S,
				lens: L$1,
				lensAlpha: x,
				lift: n,
				magnify: 1 + (g$1 - 1) * n,
				hoverPill: V > .001 ? X(ie) : null,
				hoverAlpha: V,
				selected: I$1.selected,
				moving: ae
			};
		}
	};
}

export { Kn as createLensMachine, Vn as createPressMachine };
