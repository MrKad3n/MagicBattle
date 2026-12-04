/* K6–K5 — The Gate Lane (600000 – 622000; walking right = north). Cinder Ridge, column K.
   From the K6 crossroads outside EmberFall's East Gate north up a hedged lane through the hill farms — the
   Brookend hamlet, the Long Hedge, the dairy at Whitecross — to the K5 crossroads above Kettleford. The gentlest
   road in the block. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, house, road, lamp, district, grove, scatter, smoke } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 600000;
		const x = (u) => X + u;
		k.region('gatelane', X, 'The Gate Lane', 'K6 — K5', { openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B, B - 600, { openEnd: true });
		G([
			[620, 0], [2000, -20], [3400, -80], [5000, -140], [6600, -200],
			[8200, -260], [9800, -300], [11400, -360], [13000, -400],
			[14600, -450], [16200, -500], [17800, -560], [19200, -600], [21380, -600]
		]);
		E.rough(x(1800), x(18800), 16, 2901);
		E.material(x(0), x(22000), M.meadow);
		E.material(x(600), x(2400), M.dirt);
		E.zone(x(0), x(22000), 'farm', 0, 0);
		C.volcano(k, x(22000), B - 900, { reach: 48000, span: 12000, big: 0.45, peak: 14000 });
		C.stream(k, X, 4400, 220, 70, { bridge: true });

		district(x(600), 'The K6 Crossroads');
		k.junction(x(640), [{ label: 'The East Road (EmberFall · Eastfold)', way: 'East & West', to: 'K6_row', point: -1 }]);
		grove(x(600), x(21000), 330, ['oak0', 'oak1', 'birch0', 'birch1', 'apple0'], 320, 440, 2911, { layer: 'back' });
		scatter(x(600), x(21000), 140, ['bush0', 'bush1', 'bush-flower0', 'flowers-white', 'flowers-pink', 'flowers-gold'], 40, 100, 2912);

		district(x(5600), 'Brookend');
		house(x(6000), { w: 400, floors: 2, roof: 'thatch', wall: 'plaster', chimney: [0.3], seed: 2921 }, { id: 'brookend1', label: 'A cottage', room: 'brookend1', kind: 'farm' });
		house(x(6700), { w: 440, floors: 1, fh: 210, roof: 'thatch', wall: 'wood', frame: false, door: 0.5, doorW: 140, doorH: 170, archDoor: false, gable: true, win: [0], seed: 2922 }, { id: 'brookend-barn', label: 'Brookend barn', room: 'brookend-barn', kind: 'barn' });
		smoke(x(6000) + 120, E.surf(x(6200)) - 480);
		k.npc({ id: 'brookend_girl', name: 'Pip', x: x(7300), minX: x(7100), maxX: x(7700), icon: '🧒', sprite: 'merchant',
			getDialogue() { return k.talk('Pip', '🧒', ['Are you going to the mountain? Gran says if you shout at it, it shouts back.', 'Don’t shout at it.']); } });

		district(x(9000), 'The Long Hedge');
		for (let u = 9000; u < 12400; u += 205) road('fence', x(u + 100), 120, { sink: 4 });
		k.loot('hedge-nest', x(11000), 'Something is stuffed into the hedge: a traveller’s bundle, soaked and dried — a draught and some bread.', 'cool_draught', { extra: ['ember_rations'], where: 'the hedge' });
		for (const u of [10200, 13600]) W.slimes.push({ x: x(u), w: 60, h: 46 });

		district(x(13600), 'Whitecross Dairy');
		house(x(14200), { w: 480, floors: 2, roof: 'red', wall: 'plaster', chimney: [0.7], shutters: '#3a5a7a', seed: 2931 }, { id: 'whitecross', label: 'Whitecross Dairy', room: 'whitecross', kind: 'farm' });
		road('cart', x(15000), 140);
		lamp(x(14100));
		W.walkers.push({ x: x(14800), minX: x(13800), maxX: x(16200), speed: 0.3, sprite: 'forest-ranger', name: 'Dairyman' });

		district(x(18800), 'Above Kettleford');
		k.junction(x(20100), [{ label: 'The K5 Crossroads (Shrine Road · Kettleford)', way: 'East & West', to: 'K5_row', point: 1 }]);
		road('sign', x(20700), 230);
	});
})(typeof window !== 'undefined' ? window : globalThis);
