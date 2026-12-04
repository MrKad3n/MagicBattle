/* N5–O5 — The Glass Road (576000 – 598000; walking right = east). Cinder Ridge, row 5.
   East from CinderWatch, down off the ridge across the fields of volcanic glass — obsidian that breaks under your
   feet and throws the light back — past the head of the great flow (a lava channel to bridge), the glass-gatherers'
   shelter, and down to O5, where the road ends on a shoulder looking east at the Volcano Observatory on its spur
   (a landmark: it is entered from the world map). Runs straight on from the Cinder Flank. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, road, plat, district, scatter } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 576000;
		const x = (u) => X + u;
		k.region('glassroad', X, 'The Glass Road', 'N5 — O5', { openStart: true });
		const G = C.G(k, X);
		k.ends(X, B - 1800, B - 1200, { openStart: true });
		G([
			[0, -1800], [1600, -1800], [2800, -1740], [4400, -1700],
			[5600, -1600], [7200, -1560],      // the glass fields
			[7800, -1540], [10900, -1500],     // the head of the great flow (dug out below)
			[11400, -1440], [13000, -1400], [14400, -1360],
			[15800, -1300], [17400, -1260], [18800, -1220], [19600, -1200], [21380, -1200]
		]);
		E.rough(x(1800), x(7400), 18, 2801);
		E.rough(x(11200), x(18600), 20, 2802);
		E.material(x(0), x(22000), M.basalt);
		E.material(x(14000), x(22000), M.ash);
		E.rockBody(x(0), x(22000));
		E.zone(x(0), x(22000), 'ember', 0, 0);
		k.ash(x(0), x(22000), 0.75);
		k.heat(x(0), x(14000), 0.6, 1200);
		/* THE FLOW CROSSING: the great flow comes out of the mountain behind and runs toward you in three channels split by
		   two basalt islands. Plank bridges cross each; the middle one has burnt through (jump the gap). Spouts burst up
		   through the bridges on a timer — they bubble and glow first. */
		const LV = B - 1440;      // the lava's surface
		const chans = [[7800, B - 1540, 8700, B - 1530, B - 1290], [9050, B - 1528, 9950, B - 1522, B - 1260], [10300, B - 1516, 10900, B - 1500, B - 1310]];
		chans.forEach(([a, ya, b, yb, bed], i) => C.bowl(E, x(a), ya, x(b), yb, bed, 31 + i * 7));
		// the islands: humped black rock between the channels
		E.ground([[x(8700), B - 1530], [x(8800), B - 1556], [x(8960), B - 1550], [x(9050), B - 1528]]);
		E.ground([[x(9950), B - 1522], [x(10060), B - 1548], [x(10220), B - 1544], [x(10300), B - 1516]]);
		E.material(x(7400), x(11300), M.basalt);
		E.rockBody(x(7400), x(11300));
		k.lava(x(7800), x(10900), LV, { flow: 22 });
		k.heat(x(7300), x(11400), 1.3, 300);
		const bridge = (a, b, deck) => {
			plat(x(a), deck, b - a, 24, { thin: true, oneway: true, art: 'planks' });
			W.structs.push({ kind: 'trestle', x0: x(a), x1: x(b), deck, bottom: LV + 60 });
		};
		bridge(7720, 8780, B - 1548);
		bridge(8980, 9400, B - 1552);      // burnt through from here…
		bridge(9640, 10020, B - 1552);     // …to here: a 240 px gap over the middle channel
		bridge(10240, 10980, B - 1544);
		const FF = global.EmberfallFire;
		if (FF && FF.spout) {
			FF.spout(W, { x: x(8250), y: LV, p: 4.2, o: 0, h: 300, w: 74 });
			FF.spout(W, { x: x(9520), y: LV, p: 3.6, o: 1.7, h: 340, w: 80 });
			FF.spout(W, { x: x(10600), y: LV, p: 5.0, o: 3.1, h: 280, w: 70 });
		}
		// the flow coming out of the mountain behind: a glowing river narrowing up the slope to where it breaks out
		W.backStructs = W.backStructs || [];
		W.backStructs.push({ x0: x(7000), x1: x(11800), draw(ctx, cam, t, vw, vh) {
			const cx = x(9400) - cam.x, by = LV - cam.y + 6;
			if (cx < -1400 || cx > vw + 1400) return;
			const hx = cx + 180, hy = by - 260;      // where it breaks out, up the slope behind
			ctx.save();
			const g = ctx.createLinearGradient(0, hy, 0, by);
			g.addColorStop(0, 'rgba(255,170,60,0.0)'); g.addColorStop(0.2, 'rgba(230,110,30,0.4)'); g.addColorStop(1, 'rgba(240,90,20,0.75)');
			ctx.fillStyle = g;
			ctx.beginPath();
			ctx.moveTo(cx - 520, by); ctx.bezierCurveTo(cx - 260, by - 30, hx - 90, hy + 120, hx - 10, hy);
			ctx.lineTo(hx + 10, hy); ctx.bezierCurveTo(hx + 80, hy + 120, cx + 300, by - 30, cx + 560, by);
			ctx.closePath(); ctx.fill();
			// crust and bright current sliding down toward you
			ctx.strokeStyle = 'rgba(40,12,6,0.55)'; ctx.lineWidth = 3;
			for (let i = 0; i < 7; i++) {
				const u = ((t * 0.08 + i / 7) % 1), yy = hy + (by - hy) * u * u, half = 10 + u * u * 480;
				const off = Math.sin(i * 2.3) * half * 0.4;
				ctx.beginPath(); ctx.moveTo(hx + (cx - hx) * u + off - 8 - u * 50, yy); ctx.lineTo(hx + (cx - hx) * u + off + 8 + u * 50, yy + 2); ctx.stroke();
			}
			ctx.globalCompositeOperation = 'lighter';
			const hg = ctx.createRadialGradient(hx, hy, 4, hx, hy, 90);
			hg.addColorStop(0, 'rgba(255,200,90,0.6)'); hg.addColorStop(1, 'rgba(255,90,20,0)');
			ctx.fillStyle = hg; ctx.fillRect(hx - 90, hy - 90, 180, 180);
			ctx.restore();
			if (FF && FF.plume) FF.plume(ctx, hx, hy, 0.3, t, 0.5);
		} });
		C.vent(k, X, 12600);
		// the glass: shards everywhere, catching the light (a cheap sparkle over the basalt)
		W.structs.push({ x0: x(2600), x1: x(7600), draw(ctx, cam, t) {
			const a = Math.max(x(2600), cam.x - 20), b = Math.min(x(7600), cam.x + ctx.canvas.width + 20);
			if (b <= a) return;
			ctx.save();
			for (let wx = Math.floor(a / 37) * 37; wx < b; wx += 37) {
				const h = Math.sin(wx * 12.9898) * 43758.5453; const r = h - Math.floor(h);
				const sy = E.surf(wx) - cam.y;
				ctx.fillStyle = 'rgba(20,16,24,0.9)';
				ctx.beginPath(); ctx.moveTo(wx - cam.x - 6, sy); ctx.lineTo(wx - cam.x - 1, sy - 8 - r * 14); ctx.lineTo(wx - cam.x + 5, sy); ctx.fill();
				const tw = Math.max(0, Math.sin(t * 2 + r * 40));
				if (tw > 0.9) { ctx.fillStyle = 'rgba(255,230,200,' + ((tw - 0.9) * 8).toFixed(3) + ')'; ctx.fillRect(wx - cam.x - 2, sy - 6 - r * 10, 3, 3); }
			}
			ctx.restore();
		} });
		// the Volcano Observatory on its spur, far to the east
		W.farStructs = W.farStructs || [];
		W.farStructs.push({ order: 0.3, x0: x(8000), x1: x(30000), draw(ctx, cam, t, vw, vh) {
			const camCX = cam.x + vw / 2;
			const sc = vh / 840, ox = vw / 2 + (x(26000) - camCX) * 0.25;
			if (ox < -200 || ox > vw + 200) return;
			const base = vh * 0.5;
			ctx.save();
			ctx.fillStyle = 'rgb(84,66,60)';
			ctx.beginPath(); ctx.moveTo(ox - 140 * sc, base + 40 * sc); ctx.lineTo(ox - 40 * sc, base - 60 * sc); ctx.lineTo(ox + 50 * sc, base - 70 * sc); ctx.lineTo(ox + 150 * sc, base + 40 * sc); ctx.fill();
			ctx.fillStyle = 'rgb(70,58,56)';
			ctx.fillRect(ox - 12 * sc, base - 150 * sc, 26 * sc, 84 * sc);
			ctx.beginPath(); ctx.arc(ox + 1 * sc, base - 150 * sc, 20 * sc, Math.PI, 0); ctx.fill();
			ctx.fillStyle = 'rgba(255,200,120,' + (0.7 + 0.3 * Math.sin(t * 1.3)).toFixed(3) + ')';
			ctx.fillRect(ox - 4 * sc, base - 130 * sc, 8 * sc, 10 * sc);
			ctx.restore();
		} });
		W.farStructs.sort((a, b) => a.order - b.order);

		/* ------------------------------------------------------------ down from CinderWatch */
		district(x(600), 'East of CinderWatch');
		k.lore(x(1500), 'the walls', 'CinderWatch, behind you', ['Look back and the fortress fills the ridge, smoke pouring off its walls like breath on a cold morning.']);
		scatter(x(800), x(2600), 260, ['rock3', 'boulder1'], 60, 140, 2811, { char: true });

		/* ------------------------------------------------------------ the glass fields */
		district(x(2600), 'The Glass Fields');
		k.lore(x(4200), 'the glass', 'The Glass Fields', ['The ground is black glass, broken into a million blades. It crunches and tinkles underfoot. Where the light hits it, it burns red.']);
		k.loot('glass-heart', x(6400), 'A boulder of obsidian split clean in two, and in its heart a knot of glass banded red and gold.', 'vent_glass', { where: 'the split boulder', icon: '🔥' });
		k.foe('fireSprite', x(5200), { range: 240, hp: 140 });

		/* ------------------------------------------------------------ the head of the great flow */
		district(x(7300), 'The Flow Crossing');
		k.lore(x(7450), 'the flow', 'The head of the great flow', ['Here the great flow breaks out of the mountain’s side and begins its long crawl south toward N6, split around two islands of black rock.', 'The gatherers keep plank bridges over it. Every so often the river spits — watch for the boiling and the glow, then go.']);
		bld('marker', x(7550), { w: 90, h: 150, seed: 2841, stones: [{ x: 45, w: 44, h: 130, lean: -0.04, glyph: 'ᚦ' }] }, { key: 'gr-cairn' });
		k.loot('flow-island', x(10140), 'Wedged in a crack on the far island, a gatherer’s tin left behind in a hurry: a cooling draught and a lump of glass still warm.', 'cool_draught', { extra: ['vent_glass'], where: 'the tin' });
		k.foe('fireSprite', x(8880), { range: 120, hp: 160 });
		k.foe('fireSprite', x(10110), { range: 100, hp: 160 });
		scatter(x(6900), x(7700), 220, ['rock3', 'boulder1'], 50, 120, 2842, { char: true });
		scatter(x(10950), x(11500), 220, ['rock3', 'rock4'], 50, 110, 2843, { char: true });

		/* ------------------------------------------------------------ the glass-gatherers */
		district(x(11200), 'The Gatherers’ Shelter');
		bld('shelter', x(11800), { w: 320, h: 170, seed: 2821 }, { key: 'gr-shelter' });
		k.shade(x(11700), x(12200));
		road('sacks', x(12250), 70); road('crates', x(12350), 90);
		k.npc({ id: 'glass_gatherer', name: 'Mirren', x: x(12000), minX: x(11900), maxX: x(12300), icon: '🖤', sprite: 'forest-ranger',
			getDialogue() { return k.talk('Mirren', '🖤', ['I gather glass for the cutters at the Glasspit. Sharp work. I’ve kept all my fingers so far, which is more than my brother.', 'See the tower out east, on the spur? The Observatory. The professor up there knows more about this mountain than the mountain does.']); } });
		k.foe('imp', x(14200), { range: 260, hp: 220 });

		/* ------------------------------------------------------------ O5 */
		district(x(16000), 'The O5 Shoulder');
		scatter(x(16000), x(21300), 300, ['rock3', 'rock4', 'boulder1'], 60, 150, 2831, { char: true });
		k.junction(x(20100), [{ label: 'The Obsidian Run', way: 'South', to: 'Oc_n', point: -1 }, { label: 'The Shoulder Road', way: 'North', to: 'Oc_up', point: 1 }]);
		k.lore(x(20900), 'the view east', 'The Volcano Observatory', ['East across a gulf of smoke, a stone tower stands on its own spur of rock with one window lit. The road ends here; the Observatory is reached another way.']);
		void bush;
	});
})(typeof window !== 'undefined' ? window : globalThis);
