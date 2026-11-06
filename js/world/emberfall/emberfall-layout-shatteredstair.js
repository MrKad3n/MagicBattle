/* J4–J3 — The Shattered Stair (100000 – 122000; walking right = north).
   From the high snowfield at J4, the old royal road climbs toward the Frostmere Range on a stair the Crown cut into
   the mountain's flank a long time ago: flights of worn steps, landings with broken statues, a frozen tarn, a toppled
   watch-tower, and at J3 the last watch-post under the cliffs of the Rimefang Col. The road runs straight on north
   (no transition) into the Col. Harder country than the Hollowpine: no trees, more wind, more things that hunt. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, plat, district, scatter, F } = k;
		const X = 100000;
		const x = (u) => X + u;
		k.region('shatteredstair', X, 'The Shattered Stair', 'J4 — J3', { openStart: true, openEnd: true });

		/* ------------------------------------------------------------ the land */
		const G = (pts) => E.ground(pts.map(([u, y, m]) => m ? [x(u), B + y, m] : [x(u), B + y]));
		k.ends(X, B - 2000, B - 2900, { openStart: true, openEnd: true });
		G([
			[620, -2000], [2200, -2020],
			// the first flight
			[2400, -2040], [3000, -2160], [3800, -2170],
			// the landing of the statues
			[5200, -2180],
			// the second flight
			[5400, -2200], [6200, -2360], [7000, -2370],
			// the frozen tarn in its bowl
			[7400, -2330], [7700, -2300], [9300, -2300], [9600, -2340], [10000, -2380],
			// the broken flight (a gap in the stair where it slid away)
			[10600, -2440], [11000, -2470], [12400, -2480],
			// the fallen tower
			[13000, -2560], [14600, -2600],
			// the last flight
			[15000, -2640], [16000, -2780], [16800, -2800],
			// the ice shelf and J3: the last watch-post
			[17600, -2840], [18400, -2880], [19000, -2900], [21380, -2900]
		]);
		E.rough(x(620), x(2200), 18, 1201);
		E.rough(x(10600), x(12400), 24, 1202);
		E.rough(x(16800), x(19000), 26, 1203);
		E.material(x(0), x(22000), M.snow);
		for (const [a, b] of [[2400, 3000], [5400, 6200], [15000, 16000]]) E.material(x(a), x(b), M.flag);
		E.material(x(7600), x(9400), M.ice);
		E.rockBody(x(10400), x(12600));
		E.zone(x(0), x(9000), 'alpine', 1, 1);
		E.zone(x(9000), x(22000), 'alpine', 1, 1);
		k.wind(x(3800), x(5300), 0.5);
		k.wind(x(10400), x(14600), 0.6);
		k.wind(x(16800), x(21300), 0.55);

		/* ------------------------------------------------------------ J4: the foot of the stair */
		district(x(600), 'The Stairfoot');
		bld('ruinGate', x(1800), { w: 380, h: 300, seed: 1211, snow: true }, { key: 'ss-gate' });
		k.lore(x(1990), 'the stair gate', 'The King’s Stair', [
			'Two pillars, one still crowned with a stone lion worn smooth. The lintel reads, under the ice: "BY THIS STAIR THE KING WENT UP TO THE MOUNTAIN, AND CAME DOWN."',
			'Below, smaller: "THE SEVENTH KING WENT UP." Nothing about coming down.'
		]);
		scatter(x(-700), x(2300), 220, ['boulder-snow0', 'ice0', 'boulder-snow0'], 50, 110, 1212);

		/* ------------------------------------------------------------ the first flight and the landing of the statues */
		k.stairs(x(2400), x(3000));
		district(x(3800), 'The Landing of Kings');
		for (const [u, s] of [[4000, 1221], [4500, 1222], [5000, 1223]]) {
			bld('marker', x(u), { w: 90, h: 200, seed: s, snow: true, stones: [{ x: 45, w: 54, h: 170, lean: (s % 3 - 1) * 0.06 }] }, { key: 'ss-statue' + s });
		}
		k.lore(x(4550), 'the headless kings', 'The landing of kings', [
			'Seven plinths, three statues, none with a head. Under each, a name and a reign. The seventh plinth is empty, and the name on it has been chiselled away.'
		]);
		k.foe('iceArcher', x(4500), { range: 80, detect: 760 });
		k.foe('frostWraith', x(5100), { range: 220 });

		/* ------------------------------------------------------------ the second flight and the frozen tarn */
		k.stairs(x(5400), x(6200));
		district(x(7400), 'Kingsmirror Tarn');
		// a tarn frozen solid: a sheet of clear ice filling the bowl
		bush('ice1', x(7800), 190, { layer: 'back' });
		bush('ice0', x(9100), 140);
		k.lore(x(8400), 'the tarn', 'Kingsmirror Tarn', [
			'The ice is clear as glass. Far down, something pale lies on the bottom — a statue’s head, looking up.',
			'You crouch to look closer, and for a moment the reflection in the ice is not yours: a woman in a grey cloak, a bundle on her back, climbing. Then it is only you.'
		], { icon: '🧊' });
		k.foe('crystalScarab', x(8800), { range: 300 });
		k.loot('tarn-cache', x(9450), 'At the far shore, under a lip of ice, a sealed tin: someone’s spare kit, left for whoever comes after.', 'frost_draught', { extra: ['ember_potion_hp'], where: 'the tin' });

		/* ------------------------------------------------------------ the broken flight */
		district(x(10400), 'The Broken Flight');
		bld('ruin', x(10800), { w: 520, h: 150, seed: 1231, snow: true }, { key: 'ss-wall1' });
		for (const u of [11300, 11700, 12100]) bush(x(u), 120 + (u % 7) * 10);
		k.foe('snowBeast', x(11600), { range: 300 });
		k.lore(x(11050), 'where the stair slid away', 'The broken flight', ['Here the whole flight of steps has slid off the mountain in one piece and lies in the snow below like a fallen ladder. The road goes on over the rubble.']);

		/* ------------------------------------------------------------ the fallen tower */
		district(x(12800), 'The Fallen Tower');
		bld('tower', x(13400), { w: 220, h: 300, roof: 'crenel', seed: 1241, windows: false, snow: true }, { key: 'ss-tower', y: E.surf(x(13510)) + 30 });
		const ty = Math.round(E.surf(x(13510)) + 30 - 300);
		plat(x(13390), ty - 6, 240, 30, { thin: true });
		for (const [u, h] of [[13280, 110], [13200, 220]]) k.ledge(x(u), Math.round(E.surf(x(u))) - h, 90, 'stone');
		k.ledge(x(13330), ty + 70, 70, 'stone');
		k.loot('tower-top', x(13510), 'On the tower’s broken top, under a fallen merlon: a watchman’s horn and a ring of keys to doors that no longer exist.', 'ember_ruby', { y: ty, where: 'the fallen merlon' });
		k.foe('iceArcher', x(13520), { y: ty, range: 30, detect: 760 });
		k.foe('glacierSentinel', x(14200), { range: 200 });
		scatter(x(12800), x(14800), 260, ['boulder-snow0', 'ice0'], 50, 130, 1242);

		/* ------------------------------------------------------------ the last flight, the ice shelf */
		k.stairs(x(15000), x(16000));
		district(x(16800), 'The Ice Shelf');
		for (const [u, h] of [[17100, 200], [18000, 230]]) { bush('ice1', x(u), h, { layer: 'back' }); bush('ice0', x(u + 150), 120); }
		k.foe('frostWraith', x(17400), { range: 240 });
		k.foe('iceArcher', x(18200), { range: 100, detect: 760 });

		/* ------------------------------------------------------------ J3: the last watch-post */
		district(x(18800), 'The Last Watch-Post');
		const post = house(x(19100), { w: 380, floors: 1, fh: 180, roof: 'slate', wall: 'stone', frame: false, archWin: true, chimney: [0.7], lit: 1, seed: 1251, snowRoof: true },
			{ id: 'ss-post', label: 'the last watch-post', room: 'ss-post', kind: 'fort' });
		k.junction(x(20000), [{ label: 'The Range Foot', way: 'West', to: 'J3_foot', point: -1 }], { snowy: true });
		k.campfire(x(19700), E.surf(x(19700)));
		k.npc({ id: 'sergeant_ulla', name: 'Sergeant Ulla', x: x(19250), room: 'ss-post', floor: 0, minX: x(19180), maxX: x(19400), icon: '🛡️', sprite: 'generic-guard', tall: 100,
			getDialogue() {
				const L = (a) => k.talk('Sergeant Ulla', '🛡️', a);
				if (F.flag('frostmere_crossed')) return L(['You came back over the Col. Hadrik will want that in a report. I will want it in a song.', 'Mind the cold going down as well as up. It doesn’t care which way you’re facing.']);
				return L([
					'Last post of the King’s road. Beyond that door the Rimefang Col — the cliff the old kings cut their stair into, before the mountain shrugged it off.',
					'There’s no stair now. Faces of rock, one over the next, and wind that will pull you off any ledge you’re lucky enough to reach. The west Wall over by Hollowpine is easier, they say. Easier.',
					'You’ll need a spell to throw yourself upward, and you’ll need to keep warm. At the top it’s cold enough to stop a heart. Fire magic, a Warming Draught. Both, if you’re wise.'
				]);
			} });
		k.loot('post-stores', x(19350), 'The watch-post’s stores: two Warming Draughts in a padded box, marked "FOR THE COL — DON’T BE A HERO".', 'frost_draught', { room: 'ss-post', y: post.y, extra: ['frost_draught'], where: 'the stores' });
		k.lore(x(20600), 'the cliffs', 'The Rimefang Col', ['North, the mountain goes straight up: shelf on shelf of grey rock under blue ice, and above it all a notch in the ridge like a missing tooth. The wind comes through it howling.']);
		for (const u of [20900, 21200]) bush('ice1', x(u), 180, { layer: 'back' });
		void W; void road;
	});
})(typeof window !== 'undefined' ? window : globalThis);
