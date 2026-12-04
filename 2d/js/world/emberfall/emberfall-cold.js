/* EmberFall cold (Frostmere) — the second half of the mountain lock.
   On the upper Frostmere crossings and everywhere beyond the range, the cold gets into you: a frost meter fills while
   you stand in a cold zone (W.coldZones, laid out with kit.cold). Full, it bites: health drains and you slow down,
   until you warm up or die. Warmth comes from
     - a lit campfire nearby (W.warmth, every kit.campfire that burns),
     - being indoors (any room you can walk into),
     - casting fire magic (any of your own spells that burns),
     - a Warming Draught (frost_draught) from your pack, drunk automatically when the cold turns dangerous.
   Standing on a crest (W.crests) for the first time sets ef_frostmere_crossed, which opens the beyond-range roads on
   the main menu's grid map.
   Hooked from pages/dungeon.html: EmberfallCold.update(player, api) in the city update, EmberfallCold.draw(ctx, canvas)
   after the foreground. */
(function (global) {
	'use strict';
	const FILL = 1 / 2400;          // rate 1 → empty to full in ~40 s
	const THAW_FIRE = 1 / 150;      // by a fire: full to empty in ~2.5 s
	const THAW_ROOM = 1 / 240;
	const THAW_OUT = 1 / 900;       // out of the cold: it fades by itself in ~15 s
	const FIRE_CAST = 0.1;          // each burning spell you cast

	let cold = 0;                   // 0..1
	let shown = 0;                  // the bar fades in and out
	let biteT = 0;
	let warmFlash = 0;
	let notice = null;              // { text, t }
	const seen = new WeakSet();
	let crossedSaid = false;

	/* ---- heat (Cinder Ridge): the mirror of the cold, and gentle — the volcano country is dangerous, not locked.
	   W.heatZones (kit.heat) fill it; shade (kit.shade, rooms), water, frost/water magic and a Cooling Draught
	   (cool_draught, drunk automatically) bring it down. Full: you slow a little and lose ~2% max HP a second.
	   Lava (W.lavas, kit.lava) burns at a touch and throws you out of it. */
	const HEAT_FILL = 1 / 3000;     // rate 1 → full in ~50 s
	const COOL_SHADE = 1 / 300, COOL_WATER = 1 / 90, COOL_OUT = 1 / 700, COOL_CAST = 0.12;
	let heat = 0, heatShown = 0, heatBiteT = 0, coolFlash = 0, lavaT = 0;
	function heatRate(x) {
		const w = W();
		let r = 0;
		for (const z of (w && w.heatZones) || []) {
			if (x < z.x0 || x >= z.x1) continue;
			const k = z.ramp ? Math.min(1, (x - z.x0) / z.ramp, (z.x1 - x) / z.ramp) : 1;
			r = Math.max(r, z.rate * Math.max(0, k));
		}
		return r;
	}
	function inShade(x) { const w = W(); for (const z of (w && w.shades) || []) if (x >= z.x0 && x < z.x1) return true; return false; }
	function inWater(px, py) {
		const E = global.EmberfallWorld;
		const wv = E && E.waterAt ? E.waterAt(px) : null;
		return !!(wv && !wv.frozen && !wv.lava && !wv.hot && py > wv.y - 4);      // a hot spring doesn't cool you
	}
	function isCool(p) {
		if (!p) return false;
		const fx = p.effects || [];
		if (fx.indexOf('freeze') >= 0 || fx.indexOf('frost') >= 0 || fx.indexOf('chill') >= 0 || fx.indexOf('wet') >= 0) return true;
		if (p.trail === 'ice' || p.trail === 'frost' || p.trail === 'water' || p.trail === 'snow') return true;
		const el = String(p.element || p.elem || (p.phase && p.phase.element) || '').toLowerCase();
		return /frost|ice|water|snow|cold|aqua|tide|wave/.test(el);
	}
	function drinkCool(api) {
		const inv = api && api.inventory && api.inventory();
		if (!inv) return false;
		const i = inv.findIndex(e => e && e.itemId === 'cool_draught');
		if (i < 0) return false;
		if (inv[i].qty > 1) inv[i].qty--;
		else inv.splice(i, 1);
		heat = 0;
		coolFlash = 60;
		say('🧊 You drink a Cooling Draught. It runs through you like snowmelt.');
		return true;
	}
	function W() { return global.EmberfallWorld && global.EmberfallWorld.W; }
	function flag(k) { try { return !!localStorage.getItem('magicBattle_ef_' + k); } catch (e) { return false; } }
	function setFlag(k) { try { localStorage.setItem('magicBattle_ef_' + k, '1'); } catch (e) {} }
	function say(text) { notice = { text, t: 240 }; }

	function zoneRate(x) {
		const w = W();
		let r = 0;
		for (const z of (w && w.coldZones) || []) {
			if (x < z.x0 || x >= z.x1) continue;
			const k = z.ramp ? Math.min(1, (x - z.x0) / z.ramp) : 1;
			r = Math.max(r, z.rate * k);
		}
		return r;
	}
	function nearFire(px, py) {
		const w = W();
		for (const f of (w && w.warmth) || []) {
			const dx = px - f.x, dy = py - f.y;
			if (Math.abs(dx) < f.r && dy > -400 && dy < 200) return true;
		}
		return false;
	}
	function isFire(p) {
		if (!p) return false;
		if (p.effects && (p.effects.indexOf('burn') >= 0 || p.effects.indexOf('fire') >= 0)) return true;
		if (p.trail === 'flame' || p.trail === 'fire' || p.trail === 'ember') return true;
		const el = String(p.element || p.elem || (p.phase && p.phase.element) || '').toLowerCase();
		return /fire|flame|ember|burn|magma|lava|heat/.test(el);
	}
	function drink(api) {
		const inv = api && api.inventory && api.inventory();
		if (!inv) return false;
		const i = inv.findIndex(e => e && e.itemId === 'frost_draught');
		if (i < 0) return false;
		if (inv[i].qty > 1) inv[i].qty--;
		else inv.splice(i, 1);
		cold = 0;
		warmFlash = 60;
		say('🍵 You drink a Warming Draught. Heat floods back into your hands.');
		return true;
	}

	let livePlayer = null, liveCam = null;
	function update(player, api) {
		const w = W();
		if (!player || !w) return;
		livePlayer = player;
		liveCam = api && api.camera;
		const inside = !!(global.EmberfallCity && global.EmberfallCity.isInside && global.EmberfallCity.isInside());
		const px = player.x + player.w / 2, py = player.y + player.h;
		// the crests: standing on top of the range counts as crossing it
		if (!inside) {
			for (const c of w.crests || []) {
				if (px >= c.x0 && px <= c.x1 && py <= c.y + 40) {
					if (!flag('frostmere_crossed')) { setFlag('frostmere_crossed'); say('❄️ ' + (c.name || 'The crest') + ' — you have crossed the Frostmere Range. The roads beyond are open on your map.'); crossedSaid = true; }
					else if (!crossedSaid) { crossedSaid = true; say('❄️ ' + (c.name || 'The crest')); }
				}
			}
		}
		// fire magic you cast pushes the cold back
		const projs = api && api.projectiles;
		if (projs) {
			for (const p of projs) {
				if (!p || seen.has(p)) continue;
				seen.add(p);
				if (isFire(p) && cold > 0) { cold = Math.max(0, cold - FIRE_CAST); warmFlash = 30; }
				if (isCool(p) && heat > 0) { heat = Math.max(0, heat - COOL_CAST); coolFlash = 30; }
			}
		}
		// a gale: gusts that shove you back south, off the shelves (as a launch, so terrain still stops you)
		if (!inside) {
			const t = performance.now() / 1000;
			for (const g of w.gales || []) {
				if (px < g.x0 || px >= g.x1) continue;
				const gust = Math.max(0, Math.sin(t * 0.9 + g.x0 * 0.001) * 0.6 + Math.sin(t * 2.3) * 0.4);
				// only the real gusts shove (about a third of the time): brace, or get pushed back toward the edge
				if (gust > 0.55) {
					const shove = -g.push * (gust - 0.4) * (player.onGround ? 1 : 1.5);
					if (!player.launchVx || player.launchVx > shove) player.launchVx = shove;
				}
			}
		}
		const rate = inside ? 0 : zoneRate(px);
		if (inside) cold = Math.max(0, cold - THAW_ROOM);
		else if (nearFire(px, py)) { if (cold > 0) warmFlash = Math.max(warmFlash, 8); cold = Math.max(0, cold - THAW_FIRE); }
		else if (rate > 0) cold = Math.min(1, cold + FILL * rate);
		else cold = Math.max(0, cold - THAW_OUT);
		// a draught from the pack the moment the cold starts to bite
		if (cold >= 1 && drink(api)) {}
		// full: it bites
		player._coldSlow = cold >= 1 ? 0.6 : cold > 0.75 ? 1 - (cold - 0.75) * 1.2 : 1;
		if (cold >= 1 && api && api.hurt) {
			biteT++;
			if (biteT % 30 === 0) {
				const max = api.maxHp ? api.maxHp() : 100;
				api.hurt(Math.max(2, max * 0.035), '❄️');
			}
			if (biteT === 1) say('🥶 The cold is in your bones. Find a fire, drink something warm, or cast fire — or go back down.');
		} else biteT = 0;
		// ---- heat
		const hrate = inside ? 0 : heatRate(px);
		if (inside || inShade(px)) heat = Math.max(0, heat - COOL_SHADE);
		else if (inWater(px, py)) { if (heat > 0) coolFlash = Math.max(coolFlash, 8); heat = Math.max(0, heat - COOL_WATER); }
		else if (hrate > 0) heat = Math.min(1, heat + HEAT_FILL * hrate);
		else heat = Math.max(0, heat - COOL_OUT);
		// lava: it burns at a touch and throws you out
		let inLava = false;
		if (!inside) for (const L of w.lavas || []) if (px >= L.x0 && px <= L.x1 && py >= L.y - 6) { inLava = true; break; }
		if (inLava) {
			if (lavaT++ % 15 === 0 && api && api.hurt) {
				const max = api.maxHp ? api.maxHp() : 100;
				api.hurt(Math.max(2, max * 0.04), '🔥');
				if (lavaT === 1) say('🔥 Lava! Get out — and mind the glowing ground.');
			}
			heat = Math.min(1, heat + 0.01);
			player.vy = -11; player.onGround = false;
		} else lavaT = 0;
		// lava spouts: a jet bursting up through you burns and throws you clear (once per burst)
		const F = global.EmberfallFire;
		if (!inside && F && w.spouts) {
			const tt = performance.now() / 1000;
			for (const S of w.spouts) {
				if (Math.abs(px - S.x) > S.w * 0.6 + player.w / 2) continue;
				const st = F.spoutState(S, tt);
				if (st.k < 0.15 || S._hit === st.cycle) continue;
				const top = S.y - S.h * st.k;
				if (py < top || player.y > S.y + 10) continue;
				S._hit = st.cycle;
				if (api && api.hurt) { const max = api.maxHp ? api.maxHp() : 100; api.hurt(Math.max(4, max * (S.water ? 0.05 : 0.07)), S.water ? '♨️' : '🌋'); }
				if (!S.water) heat = Math.min(1, heat + 0.12);
				player.vy = -12; player.onGround = false;
				player.launchVx = (player.launchVx || 0) + (px < S.x ? -7 : 7);
				say(S.water ? '♨️ Scalded! The geysers bubble and steam before they blow.' : '🌋 The river spits lava — watch for the glow and the bubbling before it bursts.');
			}
		}
		if (heat >= 1 && drinkCool(api)) {}
		const heatSlow = heat >= 1 ? 0.82 : 1;
		player._coldSlow = Math.min(player._coldSlow || 1, heatSlow);
		if (heat >= 1 && api && api.hurt) {
			heatBiteT++;
			if (heatBiteT % 30 === 0) { const max = api.maxHp ? api.maxHp() : 100; api.hurt(Math.max(1, max * 0.01), '🔥'); }
			if (heatBiteT === 1) say('🥵 The heat is too much. Find shade or water, cast frost — or drink something cold.');
		} else heatBiteT = 0;
		heatShown += ((hrate > 0 || heat > 0.01 ? 1 : 0) - heatShown) * 0.06;
		if (coolFlash > 0) coolFlash--;
		const want = rate > 0 || cold > 0.01 ? 1 : 0;
		shown += (want - shown) * 0.06;
		if (warmFlash > 0) warmFlash--;
		if (notice && --notice.t <= 0) notice = null;
	}

	/* ------------------------------------------------------------------ the blizzard
	   Beyond the range the storm never stops: a whiteout that hides everything but the few strides around you, driving
	   snow in three depths, gusts that thicken it to nothing and brief lulls when the ground (and the lights) show. */
	const FLAKES = [];
	let blizLast = 0, blizCamX = null, blizCamY = null, blizShown = 0;
	function blizzardAt(x) {
		const w = W();
		let b = 0;
		for (const z of (w && w.blizzards) || []) {
			if (x < z.x0 || x >= z.x1) continue;
			const k = z.ramp ? Math.min(1, (x - z.x0) / z.ramp) : 1;
			b = Math.max(b, z.k * k);
		}
		return b;
	}
	function drawBlizzard(ctx, vw, vh, inside) {
		if (!livePlayer || !liveCam) return;
		const px = livePlayer.x + livePlayer.w / 2;
		const want = inside ? 0 : blizzardAt(px);
		blizShown += (want - blizShown) * 0.03;
		if (blizShown < 0.01) { blizCamX = null; return; }
		const now = performance.now() / 1000;
		const dt = Math.min(0.05, blizLast ? now - blizLast : 0.016);
		blizLast = now;
		const sc = vh / 840;
		// gusts and lulls: mostly thick, sometimes a white wall, now and then a short clearing
		// (the lulls are short and only thin it a little: you get a glimpse, never a clear view)
		const gust = 0.84 + 0.12 * Math.sin(now * 0.31) + 0.08 * Math.sin(now * 1.13 + 1.7) - 0.16 * Math.max(0, Math.sin(now * 0.071) - 0.8) * 5;
		const I = blizShown * Math.max(0.6, Math.min(1.05, gust));
		const sx = px - liveCam.x, sy = livePlayer.y + livePlayer.h * 0.5 - liveCam.y;
		// the whiteout: clear only close around you
		const r0 = 110 * sc, r1 = 430 * sc;
		const g = ctx.createRadialGradient(sx, sy, r0, sx, sy, r1);
		g.addColorStop(0, 'rgba(226,234,244,' + (0.18 * I).toFixed(3) + ')');
		g.addColorStop(0.5, 'rgba(226,234,244,' + (0.78 * I).toFixed(3) + ')');
		g.addColorStop(1, 'rgba(234,240,247,' + Math.min(0.97, 0.98 * I).toFixed(3) + ')');
		ctx.save();
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, vw, vh);
		// drifting ground-blizzard: the snow streams along the ground and buries everything below your feet
		const gy = sy + livePlayer.h * 0.5;
		const gg = ctx.createLinearGradient(0, gy - 40 * sc, 0, gy + 260 * sc);
		gg.addColorStop(0, 'rgba(236,242,248,0)');
		gg.addColorStop(0.3, 'rgba(236,242,248,' + (0.6 * I).toFixed(3) + ')');
		gg.addColorStop(1, 'rgba(240,244,250,' + Math.min(0.98, 0.98 * I).toFixed(3) + ')');
		ctx.fillStyle = gg;
		ctx.fillRect(0, gy - 40 * sc, vw, vh - gy + 40 * sc);
		// driving snow, three depths, blowing south (toward −x) and down; it streams past as the camera moves
		const target = Math.round(420 * Math.min(1, I + 0.2));
		while (FLAKES.length < target) FLAKES.push({ x: Math.random() * vw, y: Math.random() * vh, z: 0.25 + Math.random() * 0.75, s: Math.random() });
		if (FLAKES.length > target) FLAKES.length = target;
		const dcx = blizCamX == null ? 0 : liveCam.x - blizCamX, dcy = blizCamY == null ? 0 : liveCam.y - blizCamY;
		blizCamX = liveCam.x; blizCamY = liveCam.y;
		const wind = (900 + 700 * I) * sc;
		ctx.lineCap = 'round';
		// three depth bands, each stroked as one path (one draw call per band instead of one per flake)
		for (let band = 0; band < 3; band++) {
			const zLo = 0.25 + band * 0.25, zHi = zLo + 0.25, zm = zLo + 0.125;
			ctx.strokeStyle = 'rgba(255,255,255,' + ((0.25 + 0.6 * zm) * Math.min(1, I + 0.2)).toFixed(3) + ')';
			ctx.lineWidth = (1 + zm * 2.4) * sc;
			ctx.beginPath();
			for (const f of FLAKES) {
				if (f.z < zLo || f.z >= zHi + (band === 2 ? 0.01 : 0)) continue;
				const vx = -wind * (0.5 + f.z * 0.8), vy = (180 + 260 * f.z) * sc + Math.sin(now * 3 + f.s * 20) * 60 * sc;
				f.x += vx * dt - dcx * f.z;
				f.y += vy * dt - dcy * f.z;
				if (f.x < -40) f.x += vw + 80; else if (f.x > vw + 40) f.x -= vw + 80;
				if (f.y > vh + 20) f.y -= vh + 40; else if (f.y < -20) f.y += vh + 40;
				const len = (10 + 26 * f.z) * sc * (0.6 + I * 0.6);
				ctx.moveTo(f.x, f.y);
				ctx.lineTo(f.x - vx / wind * len, f.y - vy / wind * len * 0.8);
			}
			ctx.stroke();
		}
		ctx.restore();
	}

	/* smoke haze (kit.smog): drifting brown-grey smoke hanging in the air over the burn, thickest low down; a few slow
	   banks of it roll past. Strength from W.smogs, faded in and out like the blizzard. */
	let smogShown = 0;
	let smogSteam = 0;
	function drawSmog(ctx, vw, vh, inside) {
		const w = W();
		if (!livePlayer || !w || !w.smogs || !w.smogs.length) return;
		const px = livePlayer.x + livePlayer.w / 2;
		let want = 0, steamWant = smogSteam;
		if (!inside) for (const z of w.smogs) if (px >= z.x0 && px < z.x1) { const e = Math.min(1, (px - z.x0) / 1500, (z.x1 - px) / 1500); if (z.k * e > want) { want = z.k * e; steamWant = z.steam ? 1 : 0; } }
		smogShown += (want - smogShown) * 0.03;
		smogSteam += (steamWant - smogSteam) * 0.03;
		if (smogShown < 0.01) return;
		const t = performance.now() / 1000, k = smogShown;
		// smoke is brown-grey; steam (the thaw's hot springs) is white
		const s = smogSteam, mix = (a, b) => Math.round(a + (b - a) * s);
		const c0 = mix(96, 226) + ',' + mix(84, 232) + ',' + mix(76, 236), c1 = mix(110, 232) + ',' + mix(96, 238) + ',' + mix(84, 240), c2 = mix(120, 238) + ',' + mix(104, 242) + ',' + mix(90, 244), cb = mix(120, 240) + ',' + mix(106, 244) + ',' + mix(94, 246);
		ctx.save();
		const g = ctx.createLinearGradient(0, 0, 0, vh);
		g.addColorStop(0, 'rgba(' + c0 + ',' + (0.18 * k).toFixed(3) + ')');
		g.addColorStop(0.6, 'rgba(' + c1 + ',' + (0.32 * k).toFixed(3) + ')');
		g.addColorStop(1, 'rgba(' + c2 + ',' + (0.48 * k).toFixed(3) + ')');
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, vw, vh);
		// banks of smoke drifting across
		const camX = liveCam ? liveCam.x : 0;
		for (let i = 0; i < 4; i++) {
			const bx = ((i * 0.31 + t * 0.012 + camX * 0.00035) % 1.4 - 0.2) * vw, by = vh * (0.35 + 0.15 * i), r = vh * (0.35 + 0.1 * (i % 2));
			const bg = ctx.createRadialGradient(bx, by, r * 0.1, bx, by, r);
			bg.addColorStop(0, 'rgba(' + cb + ',' + (0.22 * k).toFixed(3) + ')');
			bg.addColorStop(1, 'rgba(' + cb + ',0)');
			ctx.fillStyle = bg;
			ctx.fillRect(bx - r, by - r, r * 2, r * 2);
		}
		ctx.restore();
	}

	function draw(ctx, canvas) {
		const vw = canvas.width, vh = canvas.height;
		const insideNow = !!(global.EmberfallCity && global.EmberfallCity.isInside && global.EmberfallCity.isInside());
		drawSmog(ctx, vw, vh, insideNow);
		drawBlizzard(ctx, vw, vh, insideNow);
		// frost creeping in at the edges as the meter fills
		if (cold > 0.35) {
			const k = Math.min(1, (cold - 0.35) / 0.65);
			ctx.save();
			const g = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * (0.55 - 0.2 * k), vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
			g.addColorStop(0, 'rgba(210,235,255,0)');
			g.addColorStop(1, 'rgba(220,240,255,' + (0.55 * k).toFixed(3) + ')');
			ctx.fillStyle = g;
			ctx.fillRect(0, 0, vw, vh);
			if (cold >= 1) {
				ctx.fillStyle = 'rgba(160,200,255,' + (0.06 + 0.04 * Math.sin(performance.now() / 160)).toFixed(3) + ')';
				ctx.fillRect(0, 0, vw, vh);
			}
			ctx.restore();
		}
		if (shown > 0.02) {
			const sc = Math.max(1, vh / 768);      // the canvas is drawn larger than it is shown
			const bw = 240 * sc, bh = 14 * sc, bx = vw / 2 - bw / 2, by = 62 * sc;      // under the area title
			ctx.save();
			ctx.globalAlpha = Math.min(1, shown);
			ctx.fillStyle = 'rgba(10,20,35,0.7)';
			ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
			const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
			g.addColorStop(0, '#bfe6ff');
			g.addColorStop(1, cold >= 1 ? '#6aa8ff' : '#e9f6ff');
			ctx.fillStyle = g;
			ctx.fillRect(bx, by, bw * cold, bh);
			ctx.strokeStyle = warmFlash > 0 ? 'rgba(255,170,70,0.95)' : cold >= 1 ? 'rgba(140,190,255,0.95)' : 'rgba(255,255,255,0.5)';
			ctx.lineWidth = 2;
			ctx.strokeRect(bx, by, bw, bh);
			ctx.font = 'bold ' + Math.round(13 * sc) + 'px sans-serif';
			ctx.textAlign = 'center';
			ctx.fillStyle = '#fff';
			ctx.shadowColor = 'rgba(0,0,0,0.8)';
			ctx.shadowBlur = 4;
			ctx.fillText(warmFlash > 0 ? '🔥 warming' : cold >= 1 ? '🥶 freezing' : '❄️ cold', vw / 2, by + bh + 18 * sc);
			ctx.restore();
		}
		// the heat: a shimmering orange edge as it rises, and its own bar (under the cold bar if both are up)
		if (heat > 0.4) {
			const k = Math.min(1, (heat - 0.4) / 0.6);
			ctx.save();
			const g = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * (0.55 - 0.2 * k), vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
			g.addColorStop(0, 'rgba(255,120,40,0)');
			g.addColorStop(1, 'rgba(255,110,30,' + (0.35 * k + (heat >= 1 ? 0.06 * Math.sin(performance.now() / 140) : 0)).toFixed(3) + ')');
			ctx.fillStyle = g;
			ctx.fillRect(0, 0, vw, vh);
			ctx.restore();
		}
		if (heatShown > 0.02) {
			const sc = Math.max(1, vh / 768);
			const bw = 240 * sc, bh = 14 * sc, bx = vw / 2 - bw / 2, by = (62 + (shown > 0.02 ? 40 : 0)) * sc;
			ctx.save();
			ctx.globalAlpha = Math.min(1, heatShown);
			ctx.fillStyle = 'rgba(35,15,10,0.7)';
			ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
			const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
			g.addColorStop(0, '#ffd36a');
			g.addColorStop(1, heat >= 1 ? '#ff4a1a' : '#ff8a2a');
			ctx.fillStyle = g;
			ctx.fillRect(bx, by, bw * heat, bh);
			ctx.strokeStyle = coolFlash > 0 ? 'rgba(140,210,255,0.95)' : heat >= 1 ? 'rgba(255,90,40,0.95)' : 'rgba(255,255,255,0.5)';
			ctx.lineWidth = 2;
			ctx.strokeRect(bx, by, bw, bh);
			ctx.font = 'bold ' + Math.round(13 * sc) + 'px sans-serif';
			ctx.textAlign = 'center';
			ctx.fillStyle = '#fff';
			ctx.shadowColor = 'rgba(0,0,0,0.8)';
			ctx.shadowBlur = 4;
			ctx.fillText(coolFlash > 0 ? '🧊 cooling' : heat >= 1 ? '🥵 overheating' : '🔥 hot', vw / 2, by + bh + 18 * sc);
			ctx.restore();
		}
		if (notice) {
			ctx.save();
			ctx.globalAlpha = Math.min(1, notice.t / 30);
			const sc = Math.max(1, vh / 768);
			ctx.font = 'bold ' + Math.round(16 * sc) + 'px sans-serif';
			ctx.textAlign = 'center';
			const tw = ctx.measureText(notice.text).width;
			const ny = 116 * sc;
			ctx.fillStyle = 'rgba(10,20,35,0.75)';
			ctx.fillRect(vw / 2 - tw / 2 - 14 * sc, ny, tw + 28 * sc, 32 * sc);
			ctx.fillStyle = '#eaf6ff';
			ctx.fillText(notice.text, vw / 2, ny + 22 * sc);
			ctx.restore();
		}
	}

	global.EmberfallCold = { update, draw, level: () => cold, heat: () => heat, blizzard: () => blizShown, reset() { cold = 0; heat = 0; } };
})(typeof window !== 'undefined' ? window : globalThis);
