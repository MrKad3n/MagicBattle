/* EmberFall mountains (Frostmere) — what makes the range read as mountains rather than a row of cliffs.

   range(W, o)   a mountain range drawn behind the world (W.backStructs): a ridge of jagged peaks with rock faces,
                 shaded flanks, snowfields that thicken toward the summits, couloirs of snow running down the gullies,
                 and haze toward the base. It sits in its own parallax layer anchored on a world point (xa, ya), and
                 its horizon sinks as you climb toward the anchor's height, so on the approach the range looms over
                 you and at the saddle the summits stand just above.
                   o = { xa, ya, reach, px, peaks: [[dx, h, wl, wr], ...], seed, haze, jag, tone }
                   dx: offset of a summit from the anchor (layer px); h: height above the horizon; wl/wr: flank widths.
   cliff(W, x, top, bottom, o)
                 dressing for a sheer face in the terrain (no collision): a jagged rock buttress that breaks up the
                 straight edge, ledges of snow, icicles under the lip and a snow cornice on top. */
(function (global) {
	'use strict';
	const A = () => global.EmberfallArt;

	function hash(n) {
		n = Math.imul(n | 0, 374761393) ^ 0x5bd1e995;
		n = Math.imul(n ^ (n >>> 13), 1274126177);
		return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
	}
	function vnoise(x, seed) {
		const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
		return hash(i * 7919 + seed) * (1 - s) + hash((i + 1) * 7919 + seed) * s;
	}
	function lerpRGB(a, b, t) { return a.map((v, i) => Math.round(v + (b[i] - v) * t)); }
	const rgb = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')';

	/* ------------------------------------------------------------------ ranges */
	function range(W, o) {
		const STEPL = 12;
		// heights are given at full scale; drawn at ~55% so the summits sit inside the view (o.hs overrides)
		const HS = o.hs || 0.55;
		const WS = o.ws || 0.55;
		const peaks = o.peaks.map(([dx, h, wl, wr]) => [dx, h * HS, wl * WS, wr * WS]);
		let d0 = Infinity, d1 = -Infinity, hmax = 0;
		for (const [dx, h, wl, wr] of peaks) { d0 = Math.min(d0, dx - wl * 1.4); d1 = Math.max(d1, dx + wr * 1.4); hmax = Math.max(hmax, h); }
		const n = Math.ceil((d1 - d0) / STEPL) + 1;
		const ridge = new Float32Array(n);      // height above the horizon at each sample
		const snow = new Float32Array(n);       // depth of the snow below the ridge
		const seed = o.seed || 1;
		const jag = o.jag == null ? 1 : o.jag;
		for (let i = 0; i < n; i++) {
			const dx = d0 + i * STEPL;
			let best = 0;
			for (const [px, h, wl, wr] of peaks) {
				const w = dx < px ? wl : wr;
				const t = Math.abs(dx - px) / w;
				// a summit: a sharp top easing into long concave flanks
				const v = h * Math.max(0, 1 - Math.pow(t, 0.7)) * (1 - 0.15 * t);
				if (v > best) best = v;
			}
			// rocky jaggedness on three scales, weakest in the deep saddles
			const k = best / hmax;
			best += ((vnoise(dx / 90, seed) - 0.5) * 30 + (vnoise(dx / 31, seed + 3) - 0.5) * 10 + (vnoise(dx / 260, seed + 7) - 0.5) * 44) * jag * (0.35 + k);
			ridge[i] = Math.max(20, best);
		}
		for (let i = 0; i < n; i++) {
			const dx = d0 + i * STEPL;
			const k = ridge[i] / hmax;
			// Frostmere is snowbound: even the low humps wear snow on top; the high ground is buried deep
			snow[i] = Math.max(ridge[i] * (0.35 + vnoise(dx / 70, seed + 5) * 0.25), (k - 0.3) * 230 * (0.55 + vnoise(dx / 140, seed + 11) * 0.9));
		}
		// flanks facing away from the light (east): where the ridge falls to the right
		const shade = [];
		for (let i = 1; i < n - 1; i++) {
			if (ridge[i] >= ridge[i - 1] && ridge[i] > ridge[i + 1] && ridge[i] > hmax * 0.25) {
				let j = i + 1;
				while (j < n - 1 && ridge[j + 1] <= ridge[j] + 4) j++;
				if ((j - i) * STEPL > 120) shade.push([i, j]);
				i = j;
			}
		}
		// couloirs: tapering streaks of snow down the gullies below the high ground
		const gullies = [];
		for (let i = 2; i < n - 2; i += 3) {
			if (ridge[i] > hmax * 0.45 && hash(i * 31 + seed) < 0.07) gullies.push([i, 0.25 + hash(i * 17 + seed) * 0.3]);
		}
		const px = o.px == null ? 0.35 : o.px;
		const reach = o.reach || 20000;
		const haze = o.haze == null ? 0.25 : o.haze;
		const rock = o.tone || [104, 116, 138];
		const rockDark = [52, 60, 82];
		/* painting: the range's layer between samples i0..i1, with the layer origin at ox and its horizon at hz */
		function paint(ctx, ox, hz, sc, i0, i1, bottom) {
			const SX = (i) => ox + (d0 + i * STEPL) * sc;
			const SY = (i) => hz - ridge[i] * sc;
			ctx.save();
			// the rock body
			ctx.beginPath();
			ctx.moveTo(SX(i0), bottom);
			for (let i = i0; i <= i1; i++) ctx.lineTo(SX(i), SY(i));
			ctx.lineTo(SX(i1), bottom);
			ctx.closePath();
			const body = ctx.createLinearGradient(0, hz - hmax * sc, 0, hz + 300 * sc);
			body.addColorStop(0, rgb(rock));
			body.addColorStop(1, rgb(lerpRGB(rock, rockDark, 0.5)));
			ctx.fillStyle = body;
			ctx.fill();
			ctx.save();
			ctx.clip();
			const ap = A();
			// ridges and gullies running down the slopes, so the faces read as mountainsides, not stacked strata
			ctx.lineCap = 'round';
			for (let i = i0 - (i0 % 5); i <= i1; i += 5) {
				if (i < 1 || i >= n - 1) continue;
				const slope = (ridge[i + 1] - ridge[i - 1]) / (2 * STEPL);      // > 0: rising to the right
				const len = (60 + hash(i * 7 + seed) * 160) * sc * Math.min(1, ridge[i] / (hmax * 0.6));
				if (len < 20 * sc) continue;
				const dir = slope > 0 ? -1 : 1;                                      // run down and away from the summit
				const x0 = SX(i), y0 = SY(i) + snow[i] * sc * 0.6;
				const dxl = dir * len * (0.25 + Math.min(0.5, Math.abs(slope) * 0.6));
				ctx.strokeStyle = hash(i * 13 + seed) < 0.5 ? 'rgba(24,32,58,0.28)' : 'rgba(236,244,252,0.32)';
				ctx.lineWidth = (2 + hash(i * 3 + seed) * 3) * sc;
				ctx.beginPath();
				ctx.moveTo(x0, y0);
				ctx.quadraticCurveTo(x0 + dxl * 0.3, y0 + len * 0.5, x0 + dxl, y0 + len);
				ctx.stroke();
			}
			if (ap && ap.pattern) {
				ctx.globalAlpha = haze > 0 ? 0.12 : 0.22;
				ctx.fillStyle = ap.pattern(ctx, 'rockfaceCold', ox, hz, sc * 0.8, sc * 0.8);
				ctx.fillRect(SX(i0), hz - hmax * sc - 20, SX(i1) - SX(i0), bottom - hz + hmax * sc + 20);
				ctx.globalAlpha = 1;
			}
			// shaded east flanks
			for (const [a, b] of shade) {
				if (b < i0 || a > i1) continue;
				// the shadowed flank: from the summit down its east side, fading out toward the valley haze
				const foot = hz + 60 * sc;
				const sg = ctx.createLinearGradient(0, SY(a), 0, foot);
				sg.addColorStop(0, 'rgba(18,26,50,0.4)');
				sg.addColorStop(1, 'rgba(18,26,50,0)');
				ctx.fillStyle = sg;
				ctx.beginPath();
				ctx.moveTo(SX(a), SY(a));
				for (let i = a; i <= b; i++) ctx.lineTo(SX(i), SY(i));
				ctx.lineTo(SX(b), foot);
				ctx.lineTo(SX(a) + (SX(b) - SX(a)) * 0.2, foot);
				ctx.closePath();
				ctx.fill();
			}
			if (o.lava) {
				// lava: glowing veins down the gullies from the high ground
				ctx.lineCap = 'round';
				for (let i = i0 - (i0 % 7); i <= i1; i += 7) {
					if (i < 1 || i >= n - 1 || ridge[i] < hmax * 0.45 || hash(i * 19 + seed) > 0.22) continue;
					const len = ridge[i] * (0.5 + hash(i * 5 + seed) * 0.5) * sc, dir = ridge[i + 1] > ridge[i - 1] ? -1 : 1, x0 = SX(i), y0 = SY(i) + 6;
					ctx.strokeStyle = 'rgba(255,110,30,0.75)'; ctx.lineWidth = (2 + hash(i + seed) * 3) * sc;
					ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + dir * len * 0.2, y0 + len * 0.5, x0 + dir * len * 0.35, y0 + len); ctx.stroke();
					ctx.strokeStyle = 'rgba(255,220,120,0.55)'; ctx.lineWidth = 1 * sc; ctx.stroke();
				}
			}
			if (o.snow !== false) {
			// snowfields hugging the ridge
			ctx.beginPath();
			ctx.moveTo(SX(i0), SY(i0));
			for (let i = i0; i <= i1; i++) ctx.lineTo(SX(i), SY(i) - 1);
			for (let i = i1; i >= i0; i--) ctx.lineTo(SX(i), SY(i) + snow[i] * sc);
			ctx.closePath();
			const sn = ctx.createLinearGradient(0, hz - hmax * sc, 0, hz);
			sn.addColorStop(0, '#f6faff');
			sn.addColorStop(1, '#c4d4e6');
			ctx.fillStyle = sn;
			ctx.fill();
			// the snow on the shaded flanks is blue
			ctx.fillStyle = 'rgba(70,96,150,0.28)';
			for (const [a, b] of shade) {
				if (b < i0 || a > i1) continue;
				ctx.beginPath();
				ctx.moveTo(SX(a), SY(a));
				for (let i = a; i <= b; i++) ctx.lineTo(SX(i), SY(i));
				for (let i = b; i >= a; i--) ctx.lineTo(SX(i), SY(i) + snow[i] * sc);
				ctx.closePath();
				ctx.fill();
			}
			}
			// couloirs
			// haze toward the foot of the range
			const hzG = ctx.createLinearGradient(0, hz - hmax * sc * 0.5, 0, hz + 200 * sc);
			const HC = o.hazeCol || '214,226,240';
			hzG.addColorStop(0, 'rgba(' + HC + ',0)');
			hzG.addColorStop(1, 'rgba(' + HC + ',' + (0.35 + haze).toFixed(2) + ')');
			ctx.fillStyle = hzG;
			ctx.fillRect(SX(i0), hz - hmax * sc * 0.5, SX(i1) - SX(i0), bottom - hz + hmax * sc * 0.5);
			if (haze > 0) {
				ctx.fillStyle = 'rgba(' + HC + ',' + haze.toFixed(2) + ')';
				ctx.fillRect(SX(i0), hz - hmax * sc - 40, SX(i1) - SX(i0), bottom - hz + hmax * sc + 40);
			}
			ctx.restore();
			ctx.restore();
		}
		/* the range is cached in tiles of its own layer, painted once at a reduced resolution and moved about with
		   drawImage, instead of rebuilding every path, gradient and texture fill each frame */
		const TILE = 1024, RES = 0.6;
		const tiles = new Map();
		let tileSc = 0;
		function tile(ti, sc, vh) {
			if (sc !== tileSc) { tiles.clear(); tileSc = sc; }
			let tc = tiles.get(ti);
			if (tc) { tc.t = performance.now(); return tc; }
			if (!A() || !A().texReady()) return null;
			const top = Math.ceil(hmax * sc + 40);
			const H = Math.ceil(top + vh * 1.05);      // tall enough to reach below the screen at any horizon
			const cv = document.createElement('canvas');
			cv.width = Math.ceil(TILE * RES); cv.height = Math.ceil(H * RES);
			const g = cv.getContext('2d');
			g.scale(RES, RES);
			const ox = -ti * TILE;
			const i0 = Math.max(0, Math.floor((-ox / sc - d0) / STEPL) - 2);
			const i1 = Math.min(n - 1, Math.ceil(((TILE - ox) / sc - d0) / STEPL) + 2);
			if (i1 > i0) paint(g, ox, top, sc, i0, i1, H + 4);
			// both ends of the range fade out over ~1600 layer px, so it never stops in a hard vertical edge
			const FE = 1600 * sc, lx0 = L0 * sc + ox, lx1 = L1 * sc + ox;
			g.globalCompositeOperation = 'destination-out';
			if (lx0 + FE > 0) { const fg = g.createLinearGradient(lx0, 0, lx0 + FE, 0); fg.addColorStop(0, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = fg; g.fillRect(Math.min(0, lx0) - 2, 0, lx0 + FE - Math.min(0, lx0) + 2, H + 4); }
			if (lx1 - FE < TILE) { const fg = g.createLinearGradient(lx1 - FE, 0, lx1, 0); fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = fg; g.fillRect(lx1 - FE, 0, Math.max(TILE, lx1) - (lx1 - FE) + 4, H + 4); }
			g.globalCompositeOperation = 'source-over';
			tc = { cv, top, H, t: performance.now() };
			tiles.set(ti, tc);
			if (tiles.size > 10) {
				const old = [...tiles.entries()].sort((a, b) => a[1].t - b[1].t);
				for (let k = 0; k < old.length - 8; k++) tiles.delete(old[k][0]);
			}
			return tc;
		}
		const L0 = d0, L1 = d0 + (n - 1) * STEPL;
		const S = {
			order: px,
			x0: o.xa - reach, x1: o.xa + reach,
			draw(ctx, cam, t, vw, vh) {
				const camCX = cam.x + vw / 2;
				// the horizon follows a slowly smoothed camera height, so jumps and bumps don't make the range bob
				const cy = cam.y + vh / 2;
				if (S.cy == null || Math.abs(cy - S.cy) > 1500) S.cy = cy; else S.cy += (cy - S.cy) * 0.02;
				const camCY = S.cy;
				const far = Math.abs(camCX - o.xa);
				const alpha = Math.max(0, Math.min(1, 1 - (far - reach * 0.6) / (reach * 0.4)));
				if (alpha <= 0.01) return;
				// the horizon sinks as you climb toward the anchor's height
				const up = Math.max(0, Math.min(1, 1 - (camCY - o.ya) / 2400));
				const hz = vh * ((o.h0 == null ? 0.48 : o.h0) + 0.24 * up);
				const sc = Math.round(vh / 840 * 100) / 100;
				const ox = vw / 2 - (camCX - o.xa) * px;
				const a0 = Math.floor((Math.max(L0 * sc, -ox)) / TILE), a1 = Math.floor((Math.min(L1 * sc, vw - ox)) / TILE);
				ctx.save();
				ctx.globalAlpha = alpha;
				for (let ti = a0; ti <= a1; ti++) {
					const tc = tile(ti, sc, vh);
					if (!tc) continue;
					const dy = hz - tc.top;
					ctx.drawImage(tc.cv, Math.floor(ox + ti * TILE), Math.floor(dy), TILE + 1, tc.H);
				}
				// a volcano: the crater glows and a column of smoke rolls up from it (animated, not cached)
				if (o.plume && global.EmberfallFire) global.EmberfallFire.plume(ctx, ox + o.plume[0] * sc, hz - o.plume[1] * HS * sc, sc, t, o.plumeK || 1);
				ctx.restore();
			}
		};
		W.farStructs = W.farStructs || [];
		W.farStructs.push(S);
		W.farStructs.sort((a, b) => a.order - b.order);
		return S;
	}

	/* ------------------------------------------------------------------ cliff dressing */
	function cliff(W, x, top, bottom, o) {
		/* x: where the face rises (terrain column); the face climbs from `bottom` (low ground, larger y) to `top` */
		o = o || {};
		const seed = o.seed || Math.round(x);
		const H = bottom - top;
		const side = o.side || 1;          // 1: the face looks left (climbing right), -1: looks right
		// a jagged outline: how far the rock juts out from the face at each height
		const N = Math.max(6, Math.round(H / 46));
		const jut = [];
		for (let i = 0; i <= N; i++) jut.push(10 + hash(seed + i * 13) * 34 + (i % 4 === 0 ? 16 : 0));
		const ledges = [];
		for (let i = 2; i < N - 1; i++) if (hash(seed * 3 + i) < 0.28) ledges.push(i);
		W.structs.push({ x0: x - 120, x1: x + 120, draw(ctx, cam, t) {
			const sx = x - cam.x, sTop = top - cam.y, sBot = bottom - cam.y;
			if (sx < -200 || sx > ctx.canvas.width + 200 || sBot < -50 || sTop > ctx.canvas.height + 50) return;
			const ap = A();
			ctx.save();
			// the buttress: rock jutting out of the face, irregular all the way up
			ctx.beginPath();
			ctx.moveTo(sx + 10 * side, sBot + 4);
			for (let i = 0; i <= N; i++) {
				const y = sBot - (H * i) / N;
				ctx.lineTo(sx - jut[i] * side, y);
			}
			ctx.lineTo(sx + 14 * side, sTop - 2);
			ctx.closePath();
			ctx.fillStyle = ap && ap.pattern ? ap.pattern(ctx, 'rockfaceCold', -cam.x % 300, -cam.y % 300) : '#6a7488';
			ctx.fill();
			const lg = ctx.createLinearGradient(sx - 50 * side, 0, sx + 10 * side, 0);
			lg.addColorStop(0, 'rgba(255,255,255,0.10)');
			lg.addColorStop(1, 'rgba(14,20,40,0.45)');
			ctx.fillStyle = lg;
			ctx.fill();
			// cracks down the face
			ctx.strokeStyle = 'rgba(20,26,44,0.5)';
			ctx.lineWidth = 2;
			for (let i = 1; i < N; i += 2) {
				const y = sBot - (H * i) / N;
				ctx.beginPath();
				ctx.moveTo(sx - jut[i] * side * 0.7, y);
				ctx.lineTo(sx - jut[i] * side * 0.2, y + H / N * 0.9);
				ctx.stroke();
			}
			// snow caught on the little ledges
			ctx.fillStyle = '#eef5fc';
			for (const i of ledges) {
				const y = sBot - (H * i) / N;
				ctx.beginPath();
				ctx.ellipse(sx - jut[i] * side * 0.55, y, jut[i] * 0.6, 5, 0, Math.PI, 0);
				ctx.fill();
			}
			// the cornice: an overhanging lip of snow, and icicles under it
			ctx.beginPath();
			ctx.moveTo(sx - 46 * side, sTop + 4);
			ctx.quadraticCurveTo(sx - 30 * side, sTop - 16, sx + 40 * side, sTop - 10);
			ctx.lineTo(sx + 60 * side, sTop + 2);
			ctx.lineTo(sx - 46 * side, sTop + 8);
			ctx.closePath();
			const cg = ctx.createLinearGradient(0, sTop - 16, 0, sTop + 8);
			cg.addColorStop(0, '#ffffff');
			cg.addColorStop(1, '#c8d8ea');
			ctx.fillStyle = cg;
			ctx.fill();
			ctx.fillStyle = 'rgba(210,235,255,0.9)';
			for (let k = 0; k < 6; k++) {
				const ix = sx - (40 - k * 9) * side, il = 10 + hash(seed + k * 7) * 26 + Math.sin(t * 0.5 + k) * 0.5;
				ctx.beginPath();
				ctx.moveTo(ix - 3, sTop + 6);
				ctx.lineTo(ix, sTop + 6 + il);
				ctx.lineTo(ix + 3, sTop + 6);
				ctx.fill();
			}
			// scree fanned out at the foot
			ctx.fillStyle = 'rgba(80,88,108,0.9)';
			for (let k = 0; k < 7; k++) {
				const rx = sx - (12 + hash(seed + k) * 90) * side, rr = 6 + hash(seed + k * 5) * 12;
				ctx.beginPath();
				ctx.ellipse(rx, sBot - rr * 0.4, rr, rr * 0.6, 0, Math.PI, 0);
				ctx.fill();
			}
			ctx.restore();
		} });
	}

	/* ------------------------------------------------------------------ jagged faces
	   face(u0, lo, hi, o) → ground keys for a cliff face that is slanted and broken, not a flat wall. It runs from
	   (u0, lo) to height hi going right (heights are B-offsets: climbing means hi < lo; o.down for a face falling to
	   the right). Every piece is at least o.min steep (default 1.8 rise per px), so with the slip rule
	   (emberfall-world.js) there is no footing anywhere on it: a plain jump from the foot cannot reach the top, and
	   you cannot jump again from the face. Returns { pts, end }: keys to splice into E.ground, and the u it ends at. */
	function face(u0, lo, hi, o) {
		o = o || {};
		const seed = o.seed || Math.round(u0);
		const R = Math.abs(lo - hi);
		const n = Math.max(4, Math.round(R / (o.chunk || 70)));
		const minS = o.min || 1.8, maxS = o.max || 6;
		const sgn = hi < lo ? -1 : 1;
		const pts = [[Math.round(u0), Math.round(lo)]];
		let u = u0, y = lo;
		for (let i = 0; i < n; i++) {
			const r = hash(seed + i * 17);
			const dy = (R / n) * (0.55 + hash(seed + i * 29) * 0.9);
			// most pieces steep, now and then a near-vertical tooth, never a ledge
			const sl = r < 0.22 ? 9 + r * 20 : minS + (maxS - minS) * hash(seed + i * 41);
			u += Math.max(2, dy / sl);
			y += sgn * dy;
			if ((sgn < 0 && y < hi) || (sgn > 0 && y > hi)) y = hi;
			pts.push([Math.round(u), Math.round(y)]);
			if (y === hi) break;
		}
		if (y !== hi) { u += Math.max(2, Math.abs(hi - y) / maxS); pts.push([Math.round(u), Math.round(hi)]); }
		return { pts, end: Math.round(u) };
	}

	/* crags(W, E, x0, x1, o): broken rock along a face between world x0 and x1 — slabs and spurs jutting out of the
	   rock with lit, snowy tops, shadowed undersides and icicles. Drawn over the terrain; no collision. */
	function crags(W, E, x0, x1, o) {
		o = o || {};
		const seed = o.seed || Math.round(x0);
		const side = o.side || 1;          // 1: the face looks left (it rises to the right); -1: it looks right
		const yTop = Math.min(E.surf(x0), E.surf(x1)), yBot = Math.max(E.surf(x0), E.surf(x1));
		const spurs = [];
		const N = Math.max(3, Math.round((yBot - yTop) / 55));
		for (let i = 0; i < N; i++) {
			const ty = yBot - (yBot - yTop) * ((i + 0.3 + hash(seed + i) * 0.4) / N);
			let fx = x0;
			for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x += 2) {
				const sy = E.surf(x);
				if ((side > 0 && sy <= ty) || (side < 0 && sy >= ty)) { fx = x; break; }
			}
			spurs.push({ x: fx, y: ty, w: 26 + hash(seed + i * 7) * 70, h: 16 + hash(seed + i * 11) * 40, t: hash(seed + i * 13) });
		}
		// painted once into a small canvas (all of it is static), then just drawn
		const bx0 = Math.min(x0, x1) - 120, bx1 = Math.max(x0, x1) + 120, by0 = yTop - 80, by1 = yBot + 80;
		let cache = null;
		function paint() {
			const cv = document.createElement('canvas');
			cv.width = Math.ceil(bx1 - bx0); cv.height = Math.ceil(by1 - by0);
			const ctx = cv.getContext('2d');
			const cam = { x: bx0, y: by0 };
			const ap = A();
			if (!ap || !ap.texReady || !ap.texReady()) return null;
			const pat = ap.pattern ? ap.pattern(ctx, 'rockfaceCold', -cam.x % 300, -cam.y % 300) : '#6a7488';
			ctx.save();
			for (const sp of spurs) {
				const sx = sp.x - cam.x, sy = sp.y - cam.y;
				const out = -side;      // out of the face, into the air
				const peakY = sy - sp.h * (0.5 + sp.t * 0.4);
				ctx.beginPath();
				ctx.moveTo(sx + side * 10, sy - sp.h * 0.2);
				ctx.lineTo(sx + out * sp.w * 0.55, peakY);
				ctx.lineTo(sx + out * sp.w, sy - sp.h * 0.15);
				ctx.lineTo(sx + out * sp.w * 0.7, sy + sp.h * 0.5);
				ctx.lineTo(sx + out * sp.w * 0.25, sy + sp.h * 0.8);
				ctx.lineTo(sx + side * 10, sy + sp.h);
				ctx.closePath();
				ctx.fillStyle = pat;
				ctx.fill();
				const g = ctx.createLinearGradient(0, sy - sp.h, 0, sy + sp.h);
				g.addColorStop(0, 'rgba(255,255,255,0.18)');
				g.addColorStop(0.45, 'rgba(0,0,0,0)');
				g.addColorStop(1, 'rgba(12,18,38,0.55)');
				ctx.fillStyle = g;
				ctx.fill();
				if (o.hot) { ctx.fillStyle = 'rgba(28,18,16,0.62)'; ctx.fill(); }      // volcanic: black rock
				ctx.fillStyle = o.hot ? 'rgba(96,84,80,0.9)' : 'rgba(240,246,252,0.95)';      // ash on the top, not snow
				ctx.beginPath();
				ctx.moveTo(sx + side * 8, sy - sp.h * 0.2 - 3);
				ctx.lineTo(sx + out * sp.w * 0.55, peakY - 4);
				ctx.lineTo(sx + out * sp.w * 0.92, sy - sp.h * 0.18 - 2);
				ctx.lineTo(sx + out * sp.w * 0.55, peakY + 3);
				ctx.closePath();
				ctx.fill();
				if (o.hot && sp.w > 50) {
					// a glowing seam under the slab
					ctx.strokeStyle = 'rgba(255,120,40,0.75)'; ctx.lineWidth = 2;
					ctx.beginPath(); ctx.moveTo(sx + out * sp.w * 0.25, sy + sp.h * 0.7); ctx.lineTo(sx + out * sp.w * 0.65, sy + sp.h * 0.45); ctx.stroke();
				} else if (sp.w > 60) {
					ctx.fillStyle = 'rgba(210,235,255,0.85)';
					for (let k = 0; k < 4; k++) {
						const ix = sx + out * sp.w * (0.3 + k * 0.15), il = 8 + hash(seed + k + sp.x) * 18;
						ctx.beginPath();
						ctx.moveTo(ix - 2.5, sy + sp.h * 0.55);
						ctx.lineTo(ix, sy + sp.h * 0.55 + il);
						ctx.lineTo(ix + 2.5, sy + sp.h * 0.55);
						ctx.fill();
					}
				}
			}
			ctx.restore();
			return cv;
		}
		W.structs.push({ x0: bx0, x1: bx1, draw(ctx, cam) {
			if (bx1 - cam.x < 0 || bx0 - cam.x > ctx.canvas.width || by1 - cam.y < 0 || by0 - cam.y > ctx.canvas.height) return;
			if (!cache) cache = paint();
			if (cache) ctx.drawImage(cache, Math.floor(bx0 - cam.x), Math.floor(by0 - cam.y));
		} });
	}

	/* massif(W, E, o): the mountain itself, standing up out of the ground right behind the path (no parallax): a rock
	   mass whose top is the walkable surface plus a profile of summits, so the slope you climb is only the near face
	   of something far bigger. Snow on the high ground, ribs and gullies, haze at its foot.
	     o = { x0, x1, peaks: [[x, above, wl, wr], ...] (world x, height above the path), seed } */
	function massif(W, E, o) {
		const seed = o.seed || 7;
		const above = (x) => {
			let best = 0;
			for (const [px, h, wl, wr] of o.peaks) {
				const w = x < px ? wl : wr;
				const t = Math.abs(x - px) / w;
				best = Math.max(best, h * Math.max(0, 1 - Math.pow(t, 0.75)));
			}
			const k = Math.min(1, best / 300);
			const v = best + ((vnoise(x / 70, seed) - 0.5) * 50 + (vnoise(x / 23, seed + 3) - 0.5) * 16) * k;
			// taper to nothing over the last 1800 px at each end
			let e = Math.min(1, (x - o.x0) / 1800, (o.x1 - x) / 1800);
			e = Math.max(0, e); e = e * e * (3 - 2 * e);
			return v * e;
		};
		/* one height range for the whole massif, so the snow and haze shading match from tile to tile (no seams) */
		let span = null;
		function getSpan() {
			if (span) return span;
			let lo = Infinity, hi = -Infinity;
			for (let x = o.x0; x <= o.x1; x += 48) { const sf = E.surf(x); lo = Math.min(lo, sf - Math.max(0, above(x))); hi = Math.max(hi, sf + 60); }
			span = { lo, hi };
			return span;
		}
		/* painted once per 1024 px of world into a half-resolution tile (it is background, and it never moves) */
		const TILE = 1024, RES = 0.5, ST = 12;
		const tiles = new Map();
		function tile(ti) {
			let tc = tiles.get(ti);
			if (tc) { tc.t = performance.now(); return tc; }
			if (!A() || !A().texReady()) return null;
			const a0 = Math.max(o.x0, ti * TILE), a1 = Math.min(o.x1, (ti + 1) * TILE);
			if (a1 <= a0) { tc = { empty: true, t: 0 }; tiles.set(ti, tc); return tc; }
			const xs = [], tops = [], bots = [], ab = [];
			let minTop = Infinity, maxBot = -Infinity;
			for (let x = a0 - ST; x <= a1 + ST; x += ST) {
				const ax = Math.max(0, above(x));
				const sf = E.surf(x);
				xs.push(x); ab.push(ax);
				tops.push(sf - ax); bots.push(sf + 60);
				minTop = Math.min(minTop, sf - ax); maxBot = Math.max(maxBot, sf + 60);
			}
			const oy = Math.floor(minTop - 20), H = Math.ceil(maxBot - oy + 10), ox = ti * TILE;
			const cv = document.createElement('canvas');
			cv.width = Math.ceil(TILE * RES); cv.height = Math.max(1, Math.ceil(H * RES));
			const g = cv.getContext('2d');
			g.scale(RES, RES);
			const X_ = (i) => xs[i] - ox, T_ = (i) => tops[i] - oy, B_ = (i) => bots[i] - oy;
			const ap = A();
			g.beginPath();
			g.moveTo(X_(0), B_(0));
			for (let i = 0; i < xs.length; i++) g.lineTo(X_(i), T_(i));
			for (let i = xs.length - 1; i >= 0; i--) g.lineTo(X_(i), B_(i));
			g.closePath();
			g.fillStyle = o.tone ? 'rgb(' + o.tone.join(',') + ')' : 'rgb(92,104,128)';
			g.fill();
			g.save();
			g.clip();
			if (ap && ap.pattern) {
				g.globalAlpha = 0.5;
				g.fillStyle = ap.pattern(g, 'rockfaceCold', -ox % 300, -oy % 300);
				g.fillRect(-20, 0, TILE + 40, H);
				g.globalAlpha = 1;
			}
			// ribs and gullies running down the mass
			g.lineCap = 'round';
			for (let i = 1; i < xs.length - 1; i++) {
				const ci = Math.floor(xs[i] / ST);
				if (hash(ci * 7 + seed) > 0.14 || ab[i] < 120) continue;
				const dir = tops[i + 1] < tops[i - 1] ? -1 : 1;
				const len = ab[i] * (0.4 + hash(ci + seed) * 0.5);
				g.strokeStyle = hash(ci * 3 + seed) < 0.5 ? 'rgba(20,28,52,0.32)' : 'rgba(236,244,252,0.3)';
				g.lineWidth = 3 + hash(ci * 5 + seed) * 4;
				g.beginPath();
				g.moveTo(X_(i), T_(i) + 10);
				g.quadraticCurveTo(X_(i) + dir * len * 0.15, T_(i) + len * 0.5, X_(i) + dir * len * 0.3, T_(i) + len);
				g.stroke();
			}
			if (o.lava) {
				// lava: short, wandering rivulets down from the high ground, a little glow around each
				g.lineCap = 'round'; g.lineJoin = 'round';
				for (let i = 1; i < xs.length - 1; i++) {
					const ci = Math.floor(xs[i] / ST);
					if (hash(ci * 23 + seed) > 0.05 || ab[i] < 260) continue;
					const dir = tops[i + 1] < tops[i - 1] ? -1 : 1, len = ab[i] * (0.18 + hash(ci + seed) * 0.22);
					const pts = [[X_(i), T_(i) + 10]];
					for (let q = 1; q <= 6; q++) {
						const u = q / 6;
						pts.push([X_(i) + dir * len * 0.25 * u + (hash(ci * 7 + q) - 0.5) * 16, T_(i) + 10 + len * u]);
					}
					const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p2 of pts.slice(1)) g.lineTo(p2[0], p2[1]); };
					g.strokeStyle = 'rgba(255,90,20,0.25)'; g.lineWidth = 9; path(); g.stroke();
					g.strokeStyle = 'rgba(255,110,30,0.85)'; g.lineWidth = 3; path(); g.stroke();
					g.strokeStyle = 'rgba(255,220,130,0.7)'; g.lineWidth = 1; path(); g.stroke();
				}
			}
			const SP = getSpan();
			if (o.snow !== false) {
			// snow: deep on the high ground, a skin elsewhere
			g.beginPath();
			for (let i = 0; i < xs.length; i++) g.lineTo(X_(i), T_(i) - 1);
			for (let i = xs.length - 1; i >= 0; i--) g.lineTo(X_(i), T_(i) + 14 + Math.min(260, ab[i] * 0.35) * (0.6 + vnoise(xs[i] / 120, seed + 9) * 0.8));
			g.closePath();
			const sn = g.createLinearGradient(0, SP.lo - oy, 0, SP.lo - oy + 1400);
			sn.addColorStop(0, '#f6faff');
			sn.addColorStop(1, '#c6d6e8');
			g.fillStyle = sn;
			g.fill();
			}
			// haze toward its foot, so the mass sits behind the path rather than on it
			const hz = g.createLinearGradient(0, SP.lo - oy, 0, SP.hi - oy);
			const HC = o.hazeCol || '200,214,232';
			hz.addColorStop(0, 'rgba(' + HC + ',0.08)');
			hz.addColorStop(1, 'rgba(' + HC + ',0.38)');
			g.fillStyle = hz;
			g.fillRect(-20, 0, TILE + 40, H);
			g.restore();
			tc = { cv, oy, H, t: performance.now() };
			tiles.set(ti, tc);
			if (tiles.size > 8) {
				const old = [...tiles.entries()].sort((p, q) => p[1].t - q[1].t);
				for (let k = 0; k < old.length - 6; k++) tiles.delete(old[k][0]);
			}
			return tc;
		}
		const S = {
			order: 1,
			x0: o.x0, x1: o.x1,
			draw(ctx, cam, t, vw, vh) {
				const a0 = Math.max(o.x0, cam.x - 40), a1 = Math.min(o.x1, cam.x + vw + 40);
				if (a1 <= a0) return;
				for (let ti = Math.floor(a0 / TILE); ti <= Math.floor(a1 / TILE); ti++) {
					const tc = tile(ti);
					if (!tc || tc.empty || tc.oy - cam.y > vh || tc.oy + tc.H - cam.y < 0) continue;
					ctx.drawImage(tc.cv, Math.floor(ti * TILE - cam.x), Math.floor(tc.oy - cam.y), TILE + 1, tc.H);
				}
			}
		};
		W.farStructs = W.farStructs || [];
		W.farStructs.push(S);
		W.farStructs.sort((p, q) => p.order - q.order);
		return S;
	}

	global.EmberfallMountains = { range, cliff, face, crags, massif };
})(typeof window !== 'undefined' ? window : globalThis);
