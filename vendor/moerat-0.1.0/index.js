import { T as e, _ as t, a as n, c as r, d as i, f as a, g as o, h as s, i as c, l, m as u, n as d, o as f, p, r as m, s as h, t as g, u as _, y as v } from "./chunks/scene-DQry31Yv.js";
import { $ as y, B as b, H as x, I as S, L as C, R as w, U as T, V as E, X as D, Y as O, Z as k, _ as A, a as j, at as M, c as ee, d as N, et as P, f as F, g as I, h as L, i as R, it as z, l as B, n as V, o as H, p as U, q as W, r as G, rt as K, s as q, t as J, tt as Y, u as X, x as Z } from "./chunks/styles-GBgQeC-w.js";
// src/react/search-ring.ts
function Q(e, t) {
	let n = Math.min(e, t) / 2;
	if (n <= 0) return "";
	let r = Math.min(.8125, e / (2 * n) - 1), i = r * Math.PI / 4, a = n * (1 + r), o = n * (1 - Math.sin(i)), s = n * (1 - Math.cos(i)), c = n * (1 - Math.tan(i / 2)), l = (a + 2 * c) / 3, u = `A${n} ${n} 0 0 1`;
	return [
		`M${a} 0 H${e - a}`,
		`C${e - l} 0 ${e - c} 0 ${e - o} ${s}`,
		`${u} ${e} ${n} V${t - n} ${u} ${e - o} ${t - s}`,
		`C${e - c} ${t} ${e - l} ${t} ${e - a} ${t}`,
		`H${a} C${l} ${t} ${c} ${t} ${o} ${t - s}`,
		`${u} 0 ${t - n} V${n} ${u} ${o} ${s}`,
		`C${c} 0 ${l} 0 ${a} 0 Z`
	].join(" ");
}
function $(e, t, n) {
	let r = Q(t, n);
	if (e.firstElementChild?.getAttribute("d") !== r) {
		e.style.clipPath = `path(evenodd, "M-12 -12 H${t + 12} V${n + 12} H-12 Z ${r}")`;
		for (let t of e.children) t.setAttribute("d", r);
	}
}
// src/index.ts
function te() {
	let e = import("./chunks/client-D-RjXt2G.js");
	return Promise.all([e, import("./chunks/capture-DKyKAURb.js")]).then(([e, n]) => {
		t(e.createRenderClient, n.createCapture);
	}).catch(() => {}), e;
}
export { v as TelemetryCounter, W as capsuleRadii, S as clamped, O as concentricRadii, R as contentBlur, o as createGlassScene, f as createHighlightMachine, r as createLensMachine, j as createMorph, i as createPressMachine, g as createSliderMachine, C as createSpring, d as createSwitchMachine, m as createThumbMachine, w as cubicBezier, D as fitRadii, $ as fitSearchRing, J as forecast, V as forecastSprings, k as fromBox, h as highlightShapes, l as lensRoom, _ as lensShapes, te as loadRenderClient, G as lookAhead, y as mixRect, H as morphFrame, P as outset, Z as press, a as pressScale, p as pressShapes, e as resolveColor, Y as resolveRadii, q as retarget, L as rubberBand, I as rubberBandInverse, A as rubberBandPull, u as sameShapes, ee as saveMorph, K as scaleRect, Q as searchRingPath, B as setFilter, s as shape, N as snapValue, b as solveSpring, E as springSet, x as springTo, X as stepMorph, T as stepSpring, c as thumbLensRect, n as thumbShapes, z as toBox, M as uniformRadii, F as valueAt, U as valueFraction };
