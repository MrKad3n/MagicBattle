/* J4–K4 — The Rangeside (962000 – 984000; walking right = east). Row 4.
   Straight on from the Highland Traverse past the J4 meadow: a high green shelf of farm pasture running east in sight of the
   Frostmere cliffs (they fill the sky to the north; there is no way up them here). Sheep pasture, a tarn,
   a rockslide fan of boulders, a hunters' bothy with a fire, and down to the K4 uplands. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, road, district, grove, scatter } = k;
		const C = global.EmberfallCinder;
		const MT = global.EmberfallMountains;
		C.items(k);
		const X = 962000;
		const x = (u) => X + u;
		k.region('rangeside', X, 'The Rangeside', 'J4 — K4', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 2000, B - 1700, { openStart: true, openEnd: true });
		G([
			[0, -2000], [1800, -2000], [3000, -2040], [4400, -2060],     // the high pasture
			[5600, -2020], [6200, -1980], [8600, -1980],                 // the tarn
			[9600, -2020], [10800, -2060], [12000, -2000],               // the rockslide fan
			[13200, -1940], [14000, -1900], [15600, -1880],              // the bothy
			[16800, -1820], [18000, -1760], [19200, -1720], [19600, -1700], [22000, -1700]
		]);
		E.rough(x(1800), x(5400), 20, 3901);
		E.rough(x(9400), x(13000), 26, 3902);
		E.rough(x(16000), x(19400), 18, 3903);
		E.material(x(0), x(22000), M.meadow);
		E.material(x(9400), x(12400), M.meadow);
		E.zone(x(0), x(22000), 'farm', 0, 0);
		C.stream(k, X, 7000, 900, 90, { flow: 0.1 });      // the tarn
		// the Frostmere cliffs right above you (north), and the far peaks behind them
		MT.range(W, { xa: x(11000), ya: B - 5600, reach: 34000, px: 0.2, seed: 393, haze: 0.28, h0: 0.42, hs: 0.75, tone: [126, 140, 164],
			peaks: [[-8000, 520, 1600, 1400], [-4000, 700, 1500, 1300], [0, 800, 1300, 1600], [4000, 700, 1400, 1300], [8000, 560, 1500, 1500]] });

		district(x(600), 'Under the Range');
		scatter(x(-1200), x(5400), 240, ['boulder1', 'fern1', 'birch0', 'fern0'], 50, 130, 3911);
		k.lore(x(1700), 'the cliffs', 'The Rangeside', ['The Frostmere cliffs stand up over the woods to the north, grey and blue and white-capped. Down here the grass is knee-deep.', 'The road keeps to the high pasture, east toward the uplands.']);
		k.foe('mossWraith', x(3800), { range: 260, hp: 420 });

		district(x(6000), 'The Long Tarn');
		k.lore(x(6100), 'the tarn', 'The Long Tarn', ['A tarn as clear as glass. Near the bottom, perfectly still, a fish the length of your arm watches you back.']);
		k.foe('banditSlinger', x(8400), { range: 120, detect: 780, hp: 340 });

		district(x(9400), 'The Rockslide Fan');
		for (const [u, h] of [[9800, 190], [10500, 230], [11200, 170], [11800, 200]]) bush('boulder1', x(u), h, { sink: 24 });
		scatter(x(9400), x(12400), 200, ['fern1', 'boulder0', 'boulder1'], 50, 120, 3921);
		k.loot('fan-pack', x(11500), 'A pack sticking out of the rockslide, its owner long gone: a Warming Draught and a pouch of beads.', 'frost_draught', { extra: ['ember_crystal'], where: 'the pack' });
		k.foe('thornWolf', x(10900), { range: 300, hp: 1100 });

		district(x(13200), 'The Hunters’ Bothy');
		bld('shelter', x(14400), { w: 300, h: 170, seed: 3931 }, { key: 'rs-bothy' });
		k.campfire(x(14200), E.surf(x(14200)), 'warm');
		k.warmth(x(14200), E.surf(x(14200)), 300);
		bush('log0', x(14800), 90);
		grove(x(13000), x(18000), 520, ['pine0', 'pine1', 'spruce1'], 380, 520, 3932, { layer: 'back' });
		k.npc({ id: 'rangeside_hunter', name: 'Old Kerrick', x: x(14500), minX: x(14300), maxX: x(14700), icon: '🏹', sprite: 'forest-ranger',
			getDialogue() { return k.talk('Old Kerrick', '🏹', ['Sit a while. Nobody passes the Rangeside without stopping at this fire.', 'East is the Steamwood. The ground’s warm there and the springs steam between the trees. Steamhollow’s down in it. Best baths this side of the range.']); } });

		district(x(16400), 'Down to the Uplands');
		scatter(x(16000), x(23000), 280, ['boulder1', 'fern0', 'fern1'], 50, 120, 3941);
		k.foe('thornWolf', x(18000), { range: 280, hp: 600 });
		k.junction(x(20100), [{ label: 'The Uplands Lane (Highfold · the Gate Lane)', way: 'South', to: 'Kc_4', point: -1 }, { label: 'The Icefall Vale', way: 'North', to: 'Kc_3', point: 1 }]);
		void road;
	});
})(typeof window !== 'undefined' ? window : globalThis);
