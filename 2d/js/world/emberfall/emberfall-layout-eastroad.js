/* K6–L6 — The East Road (54000 – 76000; walking right = east). Cinder Ridge, row 6.
   Straight out of EmberFall's open East Gate (no transition) into the farm country east of the city: the K6
   crossroads by the gate, Eastfold village and its market, the orchards, a stream with the old king's footbridge,
   the Tollhouse, and the long fields toward L6. Gentle and green; the first smudge of smoke on the eastern sky.
   Runs straight on into the Burnside (L6–M6). */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, dress, lamp, district, grove, scatter, smoke, F } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 54000;
		const x = (u) => X + u;
		k.region('eastroad', X, 'The East Road', 'K6 — L6', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B, B - 100, { openStart: true, openEnd: true });
		G([
			[0, 0], [1400, 0], [2400, -40], [3600, -40],
			[4600, -90], [6400, -110], [7400, -60], [8800, -60],
			[9800, -120], [11600, -140], [12600, -100], [14200, -100],
			[15400, -160], [16800, -170], [18200, -120], [19200, -100], [22000, -100]
		]);
		E.rough(x(4400), x(9000), 14, 2001);
		E.rough(x(14400), x(19000), 18, 2002);
		E.material(x(0), x(22000), M.meadow);
		E.material(x(0), x(1200), M.cobble);      // the paving runs out of the gate
		E.material(x(1200), x(3800), M.dirt);
		E.zone(x(0), x(16000), 'farm', 0, 0);
		E.zone(x(16000), x(22000), 'farm', 0, 0);
		C.stream(k, X, 9300, 260, 90, { bridge: true });
		// Cinder Ridge behind the whole of row 6 (one chain for the row: the cone stands north of N6, x 120000)
		C.volcano(k, 120000, B - 900, { reach: 90000, span: 14000, big: 0.75, peak: -1500 });

		/* ------------------------------------------------------------ K6: outside the gate */
		district(x(300), 'Outside the East Gate');
		k.junction(x(640), [{ label: 'The Gate Lane', way: 'North', to: 'Kc_s', point: 1 }]);
		road('sign', x(1100), 230);
		road('cart', x(1500), 140);
		lamp(x(900));
		k.npc({ id: 'gate_sergeant_e', name: 'Sergeant Brenn', x: x(1700), minX: x(1500), maxX: x(2000), icon: '🛡️', sprite: 'generic-guard',
			getDialogue() {
				return k.talk('Sergeant Brenn', '🛡️', [
					'East Gate’s open again — first time in a year. The King wants the farms fed and the miners paid.',
					'East is Eastfold and the orchards. Past them the land goes grey: that’s the burn, from when Cinder Ridge last woke. Ashford took the worst of it.',
					'North at the crossroads is the Gate Lane up to Kettleford. Stay on the roads; the heat out by the ridge can cook you in your boots.'
				]);
			} });

		/* ------------------------------------------------------------ Eastfold */
		district(x(3600), 'Eastfold');
		house(x(3900), { w: 480, floors: 2, roof: 'thatch', wall: 'plaster', chimney: [0.3], shutters: '#5a6a3a', flowers: ['#f2f0e6', '#d9708f'], seed: 2011 },
			{ id: 'eastfold-inn', label: 'The Kettle and Plough', room: 'eastfold-inn', kind: 'inn' });
		smoke(x(3900) + 144, E.surf(x(4140)) - 520);
		house(x(4600), { w: 360, floors: 1, fh: 210, roof: 'red', wall: 'wood', frame: false, seed: 2012, sign: { side: 1, icon: 'wheat' } },
			{ id: 'eastfold-shop', label: 'Eastfold Market', room: 'eastfold-shop', kind: 'farm' });
		house(x(5300), { w: 420, floors: 2, roof: 'thatch', wall: 'plaster', chimney: [0.7], seed: 2013 }, { id: 'eastfold-house', label: 'A farmhouse', room: 'eastfold-house', kind: 'farm' });
		k.npc({ id: 'eastfold_trader', name: 'Wenna Holt', x: x(4780), room: 'eastfold-shop', floor: 0, minX: x(4680), maxX: x(4900), icon: '🧺', sprite: 'merchant', hubShop: 'eastfold',
			getDialogue() { return k.talk('Wenna Holt', '🧺', ['Cooling draughts, bread, bandages. Folk going east buy the first and come back for the rest.', 'If you’re for the ridge, take two draughts. Take three if you’re clever.']); } });
		k.npc({ id: 'eastfold_inn', name: 'Old Margit', x: x(4100), room: 'eastfold-inn', floor: 0, minX: x(4000), maxX: x(4250), icon: '🍲', sprite: 'inn-keeper',
			getDialogue() { return k.talk('Old Margit', '🍲', ['Sit. Eat. The stew’s been on since the gate opened and it’s not getting any younger.', 'My sister’s in Ashford, or what’s left of it. If you go that way, tell her the kettle’s on.']); } });
		fence(3500, 3800); fence(5800, 6600);
		for (const u of [6000, 6300]) road('hay', x(u), 120);
		lamp(x(4500)); lamp(x(5200));
		W.walkers.push({ x: x(4300), minX: x(3600), maxX: x(5800), speed: 0.35, sprite: 'merchant', name: 'Villager' });
		W.walkers.push({ x: x(5500), minX: x(5000), maxX: x(6300), speed: 0.3, sprite: 'forest-ranger', name: 'Farmhand' });

		/* ------------------------------------------------------------ the orchards */
		district(x(6600), 'The Orchards');
		grove(x(6600), x(9000), 190, ['apple0', 'apple1'], 280, 360, 2021);
		grove(x(6600), x(9000), 320, ['oak0', 'oak1'], 360, 440, 2022, { layer: 'back' });
		scatter(x(6600), x(9000), 150, ['bush-flower0', 'bush-flower1', 'flowers-white', 'flowers-gold'], 40, 90, 2023);
		k.loot('orchard-basket', x(8200), 'A basket of windfalls under the trees, and tucked under the apples a farmer’s wrapped lunch and a spare draught.', 'cool_draught', { extra: ['ember_rations'], where: 'the basket', icon: '🧺' });
		for (const u of [7200, 8600]) W.slimes.push({ x: x(u), w: 60, h: 46 });

		/* ------------------------------------------------------------ the King's footbridge */
		district(x(9100), 'The King’s Footbridge');
		k.lore(x(9000), 'the bridge stone', 'The King’s footbridge', ['A plank bridge on old stone piers. Carved on one: "THE KING’S PEACE ON THIS ROAD". Someone has chalked an arrow east under it, and the word "HOT".']);
		grove(x(9000), x(10000), 260, ['willow0'], 340, 400, 2031, { layer: 'back' });

		/* ------------------------------------------------------------ the Tollhouse */
		district(x(11200), 'The Tollhouse');
		house(x(11600), { w: 380, floors: 2, roof: 'slate', wall: 'stone', frame: false, archWin: true, seed: 2041 }, { id: 'tollhouse', label: 'The Tollhouse', room: 'tollhouse', kind: 'fort' });
		road('banner', x(11480), 280);
		k.lore(x(12100), 'the toll board', 'The toll board', ['TOLLS: cart 2 · horse 1 · walker nil. Underneath, newer: "Tolls lifted until the burn is cleared. — By order."']);
		k.loot('toll-chest', x(11800), 'The tollkeeper’s chest, unlocked and nearly empty: a few coins and a lump of black glass someone paid with.', 'obsidian_shard', { room: 'tollhouse', y: E.surf(x(11790)), where: 'the chest' });

		/* ------------------------------------------------------------ the long fields */
		district(x(13600), 'The Long Fields');
		grove(x(13600), x(19000), 520, ['oak2', 'birch0', 'oak3'], 340, 440, 2051, { layer: 'back' });
		scatter(x(13600), x(19600), 200, ['bush0', 'bush1', 'flowers-gold', 'bush-flower0'], 40, 100, 2052);
		for (const u of [14600, 16900]) road('hay', x(u), 120);
		k.lore(x(17600), 'the smoke', 'The eastern sky', ['Past the last field the sky goes faintly brown, and on a still day you can see a thread of smoke standing up from Cinder Ridge.']);
		W.walkers.push({ x: x(15200), minX: x(14200), maxX: x(17800), speed: 0.4, sprite: 'merchant', name: 'Carter' });
		for (const u of [15800, 18400]) W.slimes.push({ x: x(u), w: 60, h: 46 });

		/* ------------------------------------------------------------ L6 */
		district(x(19400), 'The L6 Waymark');
		k.junction(x(20000), [{ label: 'The Orchard Climb', way: 'North', to: 'Lc_s', point: 1 }]);
		bld('marker', x(20700), { w: 80, h: 140, seed: 2061, stones: [{ x: 40, w: 46, h: 120, lean: 0.02, glyph: 'ᛖ' }] }, { key: 'er-mark' });
		k.lore(x(20750), 'the waymark', 'The L6 waymark', ['East: "ASHFORD · THE BURN". North: "THE ORCHARD CLIMB · KETTLEFORD". West: "EMBERFALL".']);
		void dress; void F;
		function fence(a, b) { for (let u = a; u < b - 80; u += 205) road('fence', x(u + 100), 120, { sink: 4 }); }
	});
})(typeof window !== 'undefined' ? window : globalThis);
