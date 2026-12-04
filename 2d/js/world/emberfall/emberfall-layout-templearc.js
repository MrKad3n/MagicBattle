/* M4–N4 — The Temple Arc (1028000 – 1050000; walking right = east). Row 4.
   Straight on from the M4 crossroads along the crest of the western volcano arc, then down into the hollow between
   the two arcs: the old pilgrim steps, the ruined Ash Temple (a broken gate, a fallen colonnade, a roofless hall
   whose altar coal has never gone out, and its guardian), the temple's burial cairns, and the high ash at N4 under
   the second cone. Row 4's volcano chain is set here: one cone, at the Summit (N4–O4). */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, bush, road, plat, district, scatter, F } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 1028000;
		const x = (u) => X + u;
		k.region('templearc', X, 'The Temple Arc', 'M4 — N4', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 1900, B - 2200, { openStart: true, openEnd: true });
		G([
			[0, -1900], [1600, -1900], [2800, -1960], [4000, -2040],     // along the arc
			[5000, -2100], [5800, -2120],
			[6600, -2160], [7200, -2240], [7800, -2300],                 // the pilgrim steps
			[8200, -2320], [13400, -2330],                               // the temple terrace (levelled)
			[14200, -2300], [15400, -2260], [16600, -2240],              // the cairns
			[17800, -2220], [19000, -2200], [22000, -2200]
		]);
		E.rough(x(1600), x(6400), 22, 4201);
		E.rough(x(14000), x(19000), 20, 4202);
		E.material(x(0), x(22000), M.ash);
		E.material(x(6400), x(8200), M.rock);
		E.material(x(8200), x(13400), M.flag);
		E.material(x(13400), x(16800), M.basalt);
		E.rockBody(x(0), x(22000));
		E.zone(x(0), x(22000), 'ember', 0, 0);
		k.ash(x(0), x(22000), 0.75);
		k.heat(x(0), x(22000), 0.6, 1200);
		k.smog(x(14000), x(20000), 0.3);
		for (const u of [3200, 15800, 18400]) C.vent(k, X, u);
		// row 4's volcano: the cone of the Summit (N4–O4) rising ahead, seen from the whole row
		C.volcano(k, 1061000, B - 2000, { reach: 70000, span: 14000, big: 0.9, peak: 0 });
		global.EmberfallMountains.range(W, { xa: x(9000), ya: B - 4400, reach: 22000, px: 0.35, seed: 421, haze: 0.12, h0: 0.46, hs: 0.45, snow: false, tone: [70, 58, 56], hazeCol: '150,100,80',
			peaks: [[-8000, 400, 900, 900], [-5000, 520, 900, 900], [-2000, 600, 900, 800], [1000, 520, 1000, 900], [4000, 460, 900, 1000], [7000, 380, 1000, 1000]] });

		district(x(600), 'Along the Arc');
		scatter(x(-1200), x(6400), 320, ['rock3', 'rock4', 'boulder1'], 60, 150, 4211, { char: true });
		k.foe('imp', x(4200), { range: 240, hp: 320 });

		district(x(6400), 'The Pilgrim Steps');
		for (const u of [6800, 7300]) bld('marker', x(u), { w: 70, h: 120, seed: 4220 + u, stones: [{ x: 35, w: 36, h: 100, lean: 0.06, glyph: 'ᚲ' }] }, { key: 'ta-step' + u });
		k.lore(x(6700), 'the steps', 'The pilgrim steps', ['Steps cut into the arc, worn into dishes by feet. Every few steps a stone with the rune of the torch, its paint long gone.']);

		/* ------------------------------------------------------------ the Ash Temple */
		district(x(8200), 'The Ash Temple');
		const H = ['#2a1c16', 0.4];
		bld('ruinGate', x(8600), { moss: false, w: 420, h: 340, seed: 4231 }, { key: 'ta-gate', haze: H });
		for (const [u, h] of [[9300, 300], [9700, 230], [10100, 320], [10500, 180]]) bld('ruin', x(u), { moss: false, w: 90, h, seed: 4232 + u }, { key: 'ta-col' + u, haze: H });
		bld('ruin', x(11000), { moss: false, w: 1300, h: 300, seed: 4236, windows: [[0.2, 0.5, 60, 110], [0.5, 0.5, 60, 110], [0.8, 0.5, 60, 110]] }, { key: 'ta-hall', haze: H });
		bld('tower', x(12500), { moss: false, w: 220, h: 420, seed: 4237 }, { key: 'ta-tower', haze: H });
		const ty = Math.round(E.surf(x(12500))) - 300;
		plat(x(12520), ty, 180, 22, { thin: true, oneway: true });
		// the altar, its coal still burning
		k.campfire(x(11650), E.surf(x(11650)), 'warm');
		k.lore(x(9000), 'the gate', 'The Ash Temple', ['A gate of black stone with a torch carved over it, standing on its own; the walls it was part of lie in heaps either side. Whoever kept this place kept the mountain’s fire, and asked it for things.', 'They are long gone. Something still keeps the door.']);
		k.lore(x(10300), 'the colonnade', 'The fallen colonnade', ['Columns of fused ash, toppled one onto the next like dominoes. On each base, a name and a date — the same date, on every one.']);
		k.foe('emberMage', x(11300), { range: 240, hp: 1500, name: 'The Ash Warden' });
		k.foe('imp', x(10600), { range: 200, hp: 360 });
		k.foe('imp', x(12100), { range: 200, hp: 360 });
		k.foe('fireSprite', x(12560), { y: ty, range: 40, hp: 260 });
		k.lore(x(11800), 'the altar', 'The altar coal', ['On a block of stone in the roofless hall, a single coal, bright as the day it was laid. The stone around it is worn smooth by hands.'], { icon: '🕯️' });
		k.loot('temple-ember', x(11950), 'Behind the altar, in a niche sealed with wax, a second coal wrapped in silver wire — warm, alive, waiting.', 'temple_ember', { where: 'the niche', icon: '🕯️' });

		district(x(13600), 'The Cairns');
		for (const [u, h] of [[14000, 150], [14600, 120], [15200, 170]]) bld('marker', x(u), { w: 80, h, seed: 4240 + u, stones: [{ x: 40, w: 46, h: h - 20, lean: (u % 3 - 1) * 0.04, glyph: 'ᛉ' }] }, { key: 'ta-cairn' + u });
		k.lore(x(14650), 'the cairns', 'The temple cairns', ['Cairns of black stone in rows, each topped with a lump of glass. No names, only the torch.']);
		k.foe('cinderBeetle', x(16200), { range: 260, hp: 660 });

		district(x(17400), 'Under the Cone');
		scatter(x(17000), x(23000), 320, ['rock3', 'boulder1'], 60, 150, 4251, { char: true });
		k.lore(x(19300), 'the cone', 'The cone', ['Ahead the second volcano goes up in cliff over cliff of black rock to a smoking crater. The road along its foot ends here; the only way on east is up — and there is no path.']);
		k.junction(x(20100), [{ label: 'The Sulphur Climb (the Sulphur Camp · CinderWatch)', way: 'South', to: 'Nc_4', point: -1 }, { label: 'The Great Cone (no path)', way: 'North', to: 'Nc_3', point: 1 }]);
		void bush; void road; void F;
	});
})(typeof window !== 'undefined' ? window : globalThis);
