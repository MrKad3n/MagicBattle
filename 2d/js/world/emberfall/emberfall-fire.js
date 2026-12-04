/* EmberFall fire (Cinder Ridge) — the volcano country's moving parts.
     lava(W, L)                 a molten pool or river (from kit.lava): a glowing surface with dark crust plates drifting on
                                it, bright cracks, bubbles that swell and pop, and a heat glow above. Drawn over the terrain.
     plume(ctx, x, y, sc, t, k) a volcano's crater glow and its column of smoke, rolling up and leaning downwind (called by a
                                mountain range with o.plume, in the far layer).
   The touch damage and the heat meter are in emberfall-cold.js; the ash in the air is in emberfall-life.js. */
(function (global) {
	'use strict';
	function hash(n) {
		n = Math.imul(n | 0, 374761393) ^ 0x5bd1e995;
		n = Math.imul(n ^ (n >>> 13), 1274126177);
		return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
	}

	/* the molten surface, painted once: a 256 px tile that scrolls (flowing rivers) or drifts (still pools) */
	let lavaTile = null;
	function tileCv() {
		if (lavaTile) return lavaTile;
		const T = 256;
		const cv = document.createElement('canvas');
		cv.width = T; cv.height = 96;
		const g = cv.getContext('2d');
		const base = g.createLinearGradient(0, 0, 0, 96);
		base.addColorStop(0, '#ffcf5a');
		base.addColorStop(0.18, '#ff8a1e');
		base.addColorStop(0.6, '#c2340e');
		base.addColorStop(1, '#5a1206');
		g.fillStyle = base;
		g.fillRect(0, 0, T, 96);
		// crust plates: dark, cooled skins floating on the melt, with glowing seams between them
		for (let i = 0; i < 26; i++) {
			const x = hash(i * 7 + 1) * T, y = 8 + hash(i * 13 + 2) * 70, w = 18 + hash(i * 3 + 3) * 46, h = 4 + hash(i * 5 + 4) * 9;
			g.fillStyle = 'rgba(40,16,10,' + (0.55 + hash(i) * 0.35).toFixed(2) + ')';
			for (const dx of [-T, 0, T]) {
				g.beginPath();
				g.moveTo(x + dx, y);
				g.lineTo(x + dx + w * 0.3, y - h * 0.6);
				g.lineTo(x + dx + w, y - h * 0.2);
				g.lineTo(x + dx + w * 0.85, y + h * 0.6);
				g.lineTo(x + dx + w * 0.2, y + h * 0.5);
				g.closePath();
				g.fill();
			}
		}
		g.strokeStyle = 'rgba(255,230,140,0.65)';
		g.lineWidth = 1;
		for (let i = 0; i < 14; i++) {
			const x = hash(i * 17 + 9) * T, y = 6 + hash(i * 11 + 5) * 60;
			for (const dx of [-T, 0, T]) { g.beginPath(); g.moveTo(x + dx, y); g.lineTo(x + dx + 20 + hash(i) * 30, y + (hash(i * 3) - 0.5) * 8); g.stroke(); }
		}
		lavaTile = cv;
		return cv;
	}

	function lava(W, L) {
		const E = global.EmberfallWorld;
		const flow = L.flow || 0;      // px per second along x (0: a still pool that only drifts)
		W.structs.push({ x0: L.x0 - 60, x1: L.x1 + 60, draw(ctx, cam, t) {
			const vw = ctx.canvas.width, vh = ctx.canvas.height;
			// the fire dungeon's lava renderer, cut to the shape of the hole it lies in
			if (global.MoltenLava && global.MoltenLava.body) { global.MoltenLava.body(ctx, L.x0, L.x1, L.y, (x) => E.surf(x), L.x0, cam); return; }
			const a = Math.max(L.x0, cam.x - 20), b = Math.min(L.x1, cam.x + vw + 20);
			if (b <= a) return;
			const sy = L.y - cam.y;
			if (sy > vh + 40 || sy < -200) return;
			// the pool's shape: from its surface down to the ground below it
			ctx.save();
			ctx.beginPath();
			ctx.moveTo(a - cam.x, sy);
			for (let x = a; x <= b; x += 12) ctx.lineTo(x - cam.x, sy);
			ctx.lineTo(b - cam.x, sy);
			for (let x = b; x >= a; x -= 12) ctx.lineTo(x - cam.x, Math.max(sy, E.surf(x) - cam.y + 3));
			ctx.closePath();
			ctx.clip();
			const tile = tileCv();
			const off = ((t * (flow || 6)) % 256 + 256) % 256;
			const bob = Math.sin(t * 0.7 + L.x0) * 2;
			for (let x = Math.floor((a - cam.x - off) / 256) * 256 + off - 256; x < b - cam.x + 256; x += 256) {
				ctx.drawImage(tile, Math.floor(x), Math.floor(sy - 4 + bob), 256, 96);
				ctx.fillStyle = '#5a1206';
				ctx.fillRect(Math.floor(x), Math.floor(sy + 92 + bob), 256, 400);
			}
			ctx.restore();
			// the bright skin at the surface, and bubbles swelling and popping
			ctx.save();
			ctx.globalCompositeOperation = 'lighter';
			ctx.fillStyle = 'rgba(255,200,90,0.5)';
			ctx.fillRect(a - cam.x, sy - 2, b - a, 3);
			const seedBase = Math.floor(L.x0);
			for (let i = 0; i < Math.max(2, (b - a) / 140); i++) {
				const ph = (t * 0.6 + hash(seedBase + i * 31) * 10) % 1;
				const bx = a + hash(seedBase + i * 7 + Math.floor(t * 0.6 + hash(seedBase + i * 31) * 10)) * (b - a);
				const r = 3 + ph * 9;
				ctx.fillStyle = 'rgba(255,170,60,' + (0.7 * (1 - ph)).toFixed(3) + ')';
				ctx.beginPath(); ctx.arc(bx - cam.x, sy - r * 0.4, r, Math.PI, 0); ctx.fill();
			}
			// heat glow above the surface
			const gl = ctx.createLinearGradient(0, sy - 90, 0, sy);
			gl.addColorStop(0, 'rgba(255,110,30,0)');
			gl.addColorStop(1, 'rgba(255,110,30,0.22)');
			ctx.fillStyle = gl;
			ctx.fillRect(a - cam.x, sy - 90, b - a, 90);
			ctx.restore();
		} });
	}

	/* ---- smoke: one soft puff, painted once, reused for every puff of every plume */
	let puffCv = null;
	function puff() {
		if (puffCv) return puffCv;
		puffCv = document.createElement('canvas');
		puffCv.width = puffCv.height = 128;
		const g = puffCv.getContext('2d');
		const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
		gr.addColorStop(0, 'rgba(70,62,62,0.85)');
		gr.addColorStop(0.6, 'rgba(70,62,62,0.45)');
		gr.addColorStop(1, 'rgba(70,62,62,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, 128, 128);
		return puffCv;
	}
	let glowCv = null;
	function glowSprite() {
		if (glowCv) return glowCv;
		glowCv = document.createElement('canvas');
		glowCv.width = glowCv.height = 128;
		const g = glowCv.getContext('2d');
		const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
		gr.addColorStop(0, 'rgba(255,200,90,1)');
		gr.addColorStop(0.4, 'rgba(255,110,30,0.55)');
		gr.addColorStop(1, 'rgba(255,80,20,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, 128, 128);
		return glowCv;
	}
	function plume(ctx, x, y, sc, t, k) {
		const time = performance.now() / 1000;
		ctx.save();
		// the crater's glow, pulsing
		ctx.globalCompositeOperation = 'lighter';
		const gr = (70 + 14 * Math.sin(time * 1.7)) * sc;
		ctx.globalAlpha = 0.75 * k;
		ctx.drawImage(glowSprite(), x - gr, y - gr * 0.7, gr * 2, gr * 1.4);
		ctx.globalCompositeOperation = 'source-over';
		// the column: puffs born at the crater, rising, swelling and leaning downwind, lit orange near the bottom
		const N = 18;
		for (let i = 0; i < N; i++) {
			const u = ((time * 0.045 + i / N) % 1);
			const px = x + (u * u * 260 + Math.sin(time * 0.3 + i) * 18) * sc;
			const py = y - u * 520 * sc;
			const r = (30 + u * 140) * sc;
			ctx.globalAlpha = Math.min(1, (1 - u) * 1.3) * 0.75 * k;
			ctx.drawImage(puff(), px - r, py - r, r * 2, r * 2);
		}
		ctx.globalCompositeOperation = 'lighter';
		for (let i = 0; i < 5; i++) {
			const u = ((time * 0.045 + i / 5) % 1) * 0.3;
			const r = (40 + u * 120) * sc;
			ctx.globalAlpha = (0.3 - u) * k;
			ctx.drawImage(glowSprite(), x + u * u * 260 * sc - r, y - u * 520 * sc - r, r * 2, r * 2);
		}
		ctx.restore();
	}

	/* a fall of lava pouring off a lip (kit.fall with { lava: true }): a glowing column, bright streaks running down it */
	function fall(ctx, cam, f, t, vw) {
		const sx = f.x - cam.x, top = f.top - cam.y, bot = f.bottom - cam.y, w = f.w;
		if (sx + w < -50 || sx > vw + 50) return;
		ctx.save();
		const g = ctx.createLinearGradient(sx, 0, sx + w, 0);
		g.addColorStop(0, 'rgba(150,30,8,0.95)'); g.addColorStop(0.35, '#ff8a1e'); g.addColorStop(0.55, '#ffd36a'); g.addColorStop(0.75, '#ff7a18'); g.addColorStop(1, 'rgba(150,30,8,0.95)');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.moveTo(sx + 6, top); ctx.lineTo(sx + w - 6, top);
		ctx.quadraticCurveTo(sx + w + 4, (top + bot) / 2, sx + w + 10, bot);
		ctx.lineTo(sx - 10, bot);
		ctx.quadraticCurveTo(sx - 4, (top + bot) / 2, sx + 6, top);
		ctx.fill();
		ctx.strokeStyle = 'rgba(255,240,180,0.8)';
		ctx.lineWidth = 2;
		for (let i = 0; i < 6; i++) {
			const fx = sx + 12 + (i / 5) * (w - 24), off = ((t * 120 + i * 47) % (bot - top));
			ctx.beginPath(); ctx.moveTo(fx, top + off); ctx.lineTo(fx + 1, Math.min(bot, top + off + 40)); ctx.stroke();
		}
		ctx.globalCompositeOperation = 'lighter';
		ctx.globalAlpha = 0.5;
		ctx.drawImage(glowSprite(), sx - w, bot - w * 1.2, w * 3, w * 2);
		ctx.restore();
	}


	/* ---- lava spouts: a jet of lava that bursts up out of a pool on a timer. Bubbling and a swelling glow warn first.
	   S = { x, y (pool surface), p (period, s), o (offset, s), h (height, px), w (width, px) }. The hurt is in emberfall-cold.js. */
	function spoutState(S, t) {
		const ph = (((t + (S.o || 0)) % S.p) + S.p) % S.p / S.p;
		if (ph < 0.6) return { warn: 0, k: 0, cycle: Math.floor((t + (S.o || 0)) / S.p) };
		if (ph < 0.8) return { warn: (ph - 0.6) / 0.2, k: 0, cycle: Math.floor((t + (S.o || 0)) / S.p) };
		const e = (ph - 0.8) / 0.2;
		return { warn: 1, k: e < 0.85 ? Math.min(1, 1.6 * Math.sin(Math.PI * e / 0.85)) : 0, cycle: Math.floor((t + (S.o || 0)) / S.p) };
	}
	/* a geyser's column: white water and steam instead of lava */
	function geyser(ctx, sx, sy, S, st, t) {
		const H = S.h * st.k, top = sy - H, w = S.w * (0.8 + 0.2 * st.k);
		const g = ctx.createLinearGradient(0, top, 0, sy);
		g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.5, 'rgba(214,236,248,0.85)'); g.addColorStop(1, 'rgba(150,196,220,0.9)');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.moveTo(sx - w * 0.8, sy + 4);
		for (let i = 0; i <= 8; i++) { const u = i / 8; ctx.lineTo(sx - w / 2 * (1 - u * 0.3) + Math.sin(t * 14 + u * 7) * 4, sy - H * u); }
		ctx.bezierCurveTo(sx - w, top - 30 * st.k, sx + w, top - 30 * st.k, sx + w / 2 * 0.7, top);
		for (let i = 8; i >= 0; i--) { const u = i / 8; ctx.lineTo(sx + w / 2 * (1 - u * 0.3) + Math.sin(t * 12 + u * 6 + 2) * 4, sy - H * u); }
		ctx.lineTo(sx + w * 0.8, sy + 4);
		ctx.closePath(); ctx.fill();
		// steam billowing off the top and drifting
		for (let i = 0; i < 7; i++) {
			const u = (t * 0.6 + i / 7) % 1, r = 20 + u * 70;
			const cx = sx + Math.sin(i * 2.7) * 30 + u * 60, cy = top - u * 120;
			const sg = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
			sg.addColorStop(0, 'rgba(240,246,250,' + (0.5 * (1 - u)).toFixed(3) + ')'); sg.addColorStop(1, 'rgba(240,246,250,0)');
			ctx.fillStyle = sg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
		}
		// droplets falling back
		ctx.fillStyle = 'rgba(225,240,250,0.85)';
		for (let i = 0; i < 10; i++) {
			const a = hash(i * 13 + Math.floor(S.x)) - 0.5, u = (t * 1.7 + hash(i * 7)) % 1;
			const gx = sx + a * 140 * u, gy = top + (u * u * 300 - u * 110) * st.k;
			if (gy > sy) continue;
			ctx.fillRect(gx, gy, 2.5, 5);
		}
	}
	function spout(W, S) {
		S.h = S.h || 420; S.w = S.w || 48;
		(W.spouts = W.spouts || []).push(S);
		W.structs.push({ x0: S.x - 120, x1: S.x + 120, draw(ctx, cam, t) {
			const sx = S.x - cam.x, sy = S.y - cam.y;
			if (sx < -160 || sx > ctx.canvas.width + 160 || sy < -40 || sy - S.h > ctx.canvas.height + 40) return;
			const st = spoutState(S, t);
			ctx.save();
			ctx.globalCompositeOperation = 'lighter';
			if (st.warn > 0) {
				// the warning: the surface swells and boils, a glow gathering
				const r = 30 + st.warn * 40;
				const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r * 1.6);
				g.addColorStop(0, S.water ? 'rgba(235,245,255,' + (0.2 + st.warn * 0.4).toFixed(3) + ')' : 'rgba(255,220,120,' + (0.25 + st.warn * 0.5).toFixed(3) + ')');
				g.addColorStop(1, S.water ? 'rgba(200,225,240,0)' : 'rgba(255,90,10,0)');
				ctx.fillStyle = g; ctx.fillRect(sx - r * 1.6, sy - r * 1.6, r * 3.2, r * 3.2);
				ctx.fillStyle = S.water ? 'rgba(230,242,250,0.85)' : 'rgba(255,190,80,0.8)';
				for (let i = 0; i < 5; i++) {
					const ph = (t * 2.4 + i * 0.37) % 1, bx = sx + Math.sin(i * 2.1 + t) * r * 0.6;
					ctx.beginPath(); ctx.arc(bx, sy - ph * 10 * st.warn, 2 + ph * 6 * st.warn, Math.PI, 0); ctx.fill();
				}
			}
			ctx.globalCompositeOperation = 'source-over';
			if (S.water && st.k > 0.02) { geyser(ctx, sx, sy, S, st, t); ctx.restore(); return; }
			if (st.k > 0.02) {
				const H = S.h * st.k, top = sy - H, w = S.w * (0.8 + 0.2 * st.k);
				const g = ctx.createLinearGradient(0, top, 0, sy);
				g.addColorStop(0, '#ffe7a0'); g.addColorStop(0.25, '#ffb347'); g.addColorStop(0.7, '#ff6a12'); g.addColorStop(1, '#c42a04');
				ctx.fillStyle = g;
				ctx.beginPath();
				ctx.moveTo(sx - w * 0.9, sy + 4);
				for (let i = 0; i <= 8; i++) { const u = i / 8; ctx.lineTo(sx - w / 2 * (1 - u * 0.3) + Math.sin(t * 13 + u * 7) * 4, sy - H * u); }
				ctx.bezierCurveTo(sx - w, top - 30 * st.k, sx + w, top - 30 * st.k, sx + w / 2 * 0.7, top);
				for (let i = 8; i >= 0; i--) { const u = i / 8; ctx.lineTo(sx + w / 2 * (1 - u * 0.3) + Math.sin(t * 11 + u * 6 + 2) * 3, sy - H * u); }
				ctx.lineTo(sx + w * 0.9, sy + 4);
				ctx.closePath(); ctx.fill();
				ctx.fillStyle = 'rgba(255,245,200,0.55)'; ctx.fillRect(sx - w * 0.12, top + 10, w * 0.24, H - 10);
				// gobbets thrown out of the top, falling back
				ctx.fillStyle = '#ff9a2a';
				for (let i = 0; i < 9; i++) {
					const a = hash(i * 13 + Math.floor(S.x)) - 0.5, u = (t * 1.7 + hash(i * 7) ) % 1;
					const gx = sx + a * 150 * u, gy = top + (u * u * 320 - u * 120) * st.k;
					if (gy > sy) continue;
					ctx.beginPath(); ctx.arc(gx, gy, 3 + hash(i) * 4, 0, Math.PI * 2); ctx.fill();
				}
				ctx.globalCompositeOperation = 'lighter';
				const hg = ctx.createRadialGradient(sx, sy - H * 0.5, 10, sx, sy - H * 0.5, H * 0.7 + 60);
				hg.addColorStop(0, 'rgba(255,140,40,0.35)'); hg.addColorStop(1, 'rgba(255,80,10,0)');
				ctx.fillStyle = hg; ctx.fillRect(sx - H - 60, sy - H * 1.2 - 60, H * 2 + 120, H * 1.4 + 120);
			}
			ctx.restore();
		} });
		return S;
	}

	global.EmberfallFire = { lava, plume, fall, spout, spoutState };
})(typeof window !== 'undefined' ? window : globalThis);
