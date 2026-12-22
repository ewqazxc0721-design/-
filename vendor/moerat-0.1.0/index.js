import { a as e, c as t, d as n, f as r, g as i, h as a, i as o, l as s, m as c, n as l, o as u, p as d, r as f, s as p, t as m, u as h, v as g, w as _ } from "./chunks/scene-bNWqI_Gp.js";
import { $ as v, B as y, H as b, I as x, L as S, R as C, U as w, V as T, X as E, Y as D, Z as O, _ as k, a as A, at as j, c as M, d as N, et as P, f as F, g as I, h as L, i as R, it as z, l as B, n as V, o as H, p as U, q as W, r as G, rt as K, s as q, t as J, tt as Y, u as X, x as Z } from "./chunks/styles-GBgQeC-w.js";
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
export { g as TelemetryCounter, W as capsuleRadii, x as clamped, D as concentricRadii, R as contentBlur, i as createGlassScene, u as createHighlightMachine, t as createLensMachine, A as createMorph, n as createPressMachine, m as createSliderMachine, S as createSpring, l as createSwitchMachine, f as createThumbMachine, C as cubicBezier, E as fitRadii, $ as fitSearchRing, J as forecast, V as forecastSprings, O as fromBox, p as highlightShapes, s as lensRoom, h as lensShapes, G as lookAhead, v as mixRect, H as morphFrame, P as outset, Z as press, r as pressScale, d as pressShapes, _ as resolveColor, Y as resolveRadii, q as retarget, L as rubberBand, I as rubberBandInverse, k as rubberBandPull, c as sameShapes, M as saveMorph, K as scaleRect, Q as searchRingPath, B as setFilter, a as shape, N as snapValue, y as solveSpring, T as springSet, b as springTo, X as stepMorph, w as stepSpring, o as thumbLensRect, e as thumbShapes, z as toBox, j as uniformRadii, F as valueAt, U as valueFraction };
