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
		const S = {
			x0: o.xa - reach, x1: o.xa + reach,
			draw(ctx, cam, t, vw, vh) {
				const camCX = cam.x + vw / 2, camCY = cam.y + vh / 2;
				const far = Math.abs(camCX - o.xa);
				const alpha = Math.max(0, Math.min(1, 1 - (far - reach * 0.6) / (reach * 0.4)));
				if (alpha <= 0.01) return;
				// the horizon sinks as you climb toward the anchor's height
				const up = Math.max(0, Math.min(1, 1 - (camCY - o.ya) / 2400));
				const hz = vh * ((o.h0 == null ? 0.48 : o.h0) + 0.24 * up);
				const sc = vh / 840;
				const ox = vw / 2 - (camCX - o.xa) * px;
				const i0 = Math.max(0, Math.floor((-ox / sc - d0) / STEPL) - 2);
				const i1 = Math.min(n - 1, Math.ceil(((vw - ox) / sc - d0) / STEPL) + 2);
				if (i1 <= i0) return;
				const SX = (i) => ox + (d0 + i * STEPL) * sc;
				const SY = (i) => hz - ridge[i] * sc;
				const bottom = vh + 40;
				ctx.save();
				ctx.globalAlpha = alpha;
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
					ctx.globalAlpha = alpha * (haze > 0 ? 0.12 : 0.22);
					ctx.fillStyle = ap.pattern(ctx, 'rockfaceCold', ox, hz, sc * 0.8, sc * 0.8);
					ctx.fillRect(SX(i0), hz - hmax * sc - 20, SX(i1) - SX(i0), bottom - hz + hmax * sc + 20);
					ctx.globalAlpha = alpha;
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
				// couloirs
				// haze toward the foot of the range
				const hzG = ctx.createLinearGradient(0, hz - hmax * sc * 0.5, 0, hz + 200 * sc);
				hzG.addColorStop(0, 'rgba(214,226,240,0)');
				hzG.addColorStop(1, 'rgba(214,226,240,' + (0.35 + haze).toFixed(2) + ')');
				ctx.fillStyle = hzG;
				ctx.fillRect(SX(i0), hz - hmax * sc * 0.5, SX(i1) - SX(i0), bottom - hz + hmax * sc * 0.5);
				if (haze > 0) {
					ctx.fillStyle = 'rgba(214,226,240,' + haze.toFixed(2) + ')';
					ctx.fillRect(SX(i0), hz - hmax * sc - 40, SX(i1) - SX(i0), bottom - hz + hmax * sc + 40);
				}
				ctx.restore();
				ctx.restore();
			}
		};
		W.backStructs = W.backStructs || [];
		W.backStructs.push(S);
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

	global.EmberfallMountains = { range, cliff };
})(typeof window !== 'undefined' ? window : globalThis);
