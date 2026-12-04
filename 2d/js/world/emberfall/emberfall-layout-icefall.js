/* K4–K3 — The Icefall Vale (644000 – 666000; walking right = north). Column K, rows 4 → 3. A DEAD END.
   Straight on from the Uplands Lane past the K4 crossroads, up a wooded side-valley into the foot of the Frostmere Range:
   pines, the shepherds' summer shielings (empty this year), a beck where the frost begins, a snowy choke of fallen boulders,
   and the Icefall — a waterfall frozen solid down a sheer cliff where the valley ends. No way on. Above the Icefall,
   on a ledge only magic reaches, something has been waiting. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, road, district, grove, scatter } = k;
		const C = global.EmberfallCinder;
		const MT = global.EmberfallMountains;
		C.items(k);
		const X = 644000;
		const x = (u) => X + u;
		k.region('icefall', X, 'The Icefall Vale', 'K4 — K3', { openStart: true });

		/* ------------------------------------------------------------ the land */
		const P = [
			[0, -1700], [1400, -1700], [2600, -1760], [3800, -1840],      // the vale mouth
			[5000, -1900], [6600, -1940], [7800, -1960],                  // the shielings
			[9000, -2040], [10200, -2100], [12400, -2140],                // the frozen beck
			[13600, -2220], [14800, -2300], [16000, -2340],               // the boulder choke
			[17200, -2400], [18400, -2440], [19400, -2460]                // the foot of the Icefall
		];
		let u = 19400, y = -2460;
		const faces = [];
		const climb = (rise, seed) => { const f = MT.face(u, y, y - rise, { seed }); P[P.length - 1][2] = 'l'; P.push(...f.pts.slice(1).map((q, i, a) => i < a.length - 1 ? [q[0], q[1], 'l'] : q)); faces.push({ u0: u, u1: f.end, lo: y, hi: y - rise }); u = f.end; y -= rise; };
		climb(900, 3501);                                  // the Icefall cliff
		const LEDGE0 = u, LEDGE_Y = y;
		P.push([u + 300, y - 10], [u + 560, y - 10]);
		u += 560; y -= 10;
		climb(Math.min(800, 1600), 3502);                  // the range itself
		const TOP = u;
		const G = C.G(k, X);
		G(P);
		k.ends(X, B - 1700, B + y, { openStart: true, openEnd: true });       // the region's closed end is the wall at the top
		if (TOP > 21380) E.ground([[x(TOP), B + y], [x(22000), B + y]]);
		E.rough(x(1400), x(8000), 18, 3511);
		E.rough(x(13000), x(19000), 26, 3512);
		E.material(x(0), x(9600), M.meadow);
		E.material(x(9600), x(12400), M.cold);
		E.material(x(12400), x(13800), M.frost);
		E.material(x(13800), x(16000), M.snow);
		E.material(x(16000), x(22000), M.deep);
		k.wind(x(14000), x(22000), 0.4);
		k.cold(x(13000), x(22000), 0.4, 2500);
		E.rockBody(x(16000), x(22000));
		k.slip(x(19200), x(22000));
		E.zone(x(0), x(3000), 'farm', 0, 0);
		E.zone(x(3000), x(9000), 'pine', 0, 0.1);
		E.zone(x(9000), x(13000), 'pine', 0.1, 0.5);
		E.zone(x(13000), x(22000), 'peak', 0.6, 0.95);
		W.plans = W.plans || {};
		W.plans.icefall = { X, faces, LEDGE0, LEDGE_Y, TOP };

		// the range closing in on three sides
		MT.range(W, { xa: x(18000), ya: B - 5600, reach: 30000, px: 0.42, seed: 3521, haze: 0.05, hs: 0.85,
			peaks: [[-9000, 560, 900, 900], [-5600, 720, 900, 800], [-2400, 860, 900, 700], [600, 1000, 800, 900], [3600, 820, 900, 900], [7000, 640, 1000, 1000]] });
		MT.range(W, { xa: x(18000), ya: B - 5600, reach: 34000, px: 0.2, seed: 3523, haze: 0.28, h0: 0.42, hs: 0.8, tone: [126, 140, 164],
			peaks: [[-8000, 560, 1600, 1400], [-4000, 760, 1500, 1300], [0, 900, 1300, 1600], [4000, 760, 1400, 1300], [8000, 600, 1500, 1500]] });
		MT.massif(W, E, { x0: x(17600), x1: x(22600), seed: 3525, peaks: [[x(LEDGE0 + 280), 700, 900, 700], [x(TOP + 200), 1200, 900, 1000]] });
		faces.forEach((f, i) => MT.crags(W, E, x(f.u0), x(f.u1), { seed: 3530 + i, side: 1 }));
		// the Icefall: a waterfall frozen down the whole cliff
		k.fall(x(faces[0].u0 + (faces[0].u1 - faces[0].u0) * 0.45), B + faces[0].hi - 30, B + faces[0].lo + 10, 150, { frozen: true });

		/* ------------------------------------------------------------ the vale mouth */
		district(x(600), 'The Vale Mouth');
		grove(x(-800), x(5200), 480, ['pine0', 'pine1', 'spruce1', 'spruce0'], 380, 520, 3541, { layer: 'back' });
		scatter(x(-800), x(5200), 260, ['boulder1', 'fern0', 'birch0'], 50, 120, 3542);
		k.lore(x(1600), 'the vale', 'The Icefall Vale', ['A side-valley runs straight into the range from the K4 uplands, narrowing as it goes. At its head, far off, something white and blue hangs down the cliff like a curtain.', 'The waymark at the crossroads has no arm for it. Nobody comes up here any more.']);
		k.foe('mossWraith', x(3600), { range: 260, hp: 460 });

		/* ------------------------------------------------------------ the shielings */
		district(x(5000), 'The Summer Shielings');
		for (const [u0, w] of [[5600, 260], [6900, 240]]) bld('shelter', x(u0), { w, h: 150, seed: 3550 + u0 }, { key: 'ic-shiel' + u0 });
		k.campfire(x(6300), E.surf(x(6300)), 'cold');
		for (let uu = 7400; uu < 8400; uu += 205) road('fence', x(uu), 110, { sink: 6 });
		k.lore(x(6200), 'the shielings', 'The summer shielings', ['Stone huts for the summer flocks, roofed with turf gone to seed. The doors are wedged shut with poles. A dead fire, a broken crook, a pail rusted to the ground.', 'Scratched on a lintel: "RANGE CLOSED. BACK WHEN IT’S SAFE."']);
		k.loot('ic-shieling', x(7100), 'Under a loose hearthstone, a shepherd’s winter stash: two Warming Draughts and a twist of dried meat.', 'frost_draught', { extra: ['frost_draught', 'ember_rations'], where: 'the hearthstone' });

		/* ------------------------------------------------------------ the cold beck */
		district(x(8600), 'The Cold Beck');
		C.stream(k, X, 10800, 600, 70, { flow: 0.8 });
		grove(x(8600), x(13000), 620, ['pine0', 'pine2', 'birch0'], 340, 480, 3561, { layer: 'back' });
		scatter(x(8600), x(13000), 240, ['fern1', 'boulder0', 'boulder1'], 50, 110, 3562);
		k.foe('thornWolf', x(9600), { range: 120, detect: 780, hp: 360 });
		k.foe('thornWolf', x(12600), { range: 300, hp: 1150 });

		/* ------------------------------------------------------------ the boulder choke */
		district(x(13400), 'The Boulder Choke');
		for (const [uu, hh] of [[13900, 170], [14600, 190], [15400, 150], [16200, 180]]) bush('boulder-snow0', x(uu), hh, { sink: 24 });
		scatter(x(13400), x(18800), 220, ['ice0', 'boulder-snow0', 'ice1'], 50, 120, 3571);
		k.lore(x(15000), 'the choke', 'The boulder choke', ['The valley is half blocked by rock the size of houses, come down off the cliffs in some old spring. You thread through them in single file.']);
		k.foe('glacierSentinel', x(17200), { range: 280, hp: 1500, name: 'The Vale Warden' });
		k.foe('frostMantis', x(15800), { range: 260, hp: 640 });

		/* ------------------------------------------------------------ the Icefall */
		district(x(18400), 'The Icefall');
		k.clearProps([x(faces[0].u0), x(faces[1].u0)], 300);
		k.lore(x(18900), 'the icefall', 'The Icefall', ['A waterfall frozen top to bottom, a hundred feet of blue ice ribbed like organ pipes, roaring silently. The cliff it hangs from is sheer and glassed with rime. The valley ends here.', 'Up at the lip, where the ice begins, there is a ledge. Something on it catches the light.']);
		k.loot('ic-ledge', x(LEDGE0 + 300), 'On the ledge at the head of the Icefall, frozen into the ice where the water last ran: a lump of blue rime with a light in it.', 'rime_heart', { y: B + LEDGE_Y, where: 'the ice', icon: '💠' });
		void road;
	});
})(typeof window !== 'undefined' ? window : globalThis);
