/* The King's North Road (J6–J5): 144000 – 166000, reached from the crossroads by the city gate (press L).
   At J5 it runs straight on, with no transition, into the Northwatch Pass (166000 – 188000).
   Rolling farmland → Northwatch hill and tower → the Old Bridge over the deep gorge (broken in the middle) →
   the abandoned farmstead on the high meadow → pine forest and the royal hunter's camp → the climb through
   high meadows to the shrine at J5. */
(function (global) {
	'use strict';
	global.EmberfallLayoutNorth = function (K) {
		const { E, W, B, M, bld, house, tree, bush, road, dress, plat, stairsArt, retaining, water, lamp, fence, district, smoke, grove, scatter } = K;
		const talk = W.talk;
		const npc = W.npc;

		E.ground([
			[144000, B - 2600], [144500, B - 2600], [144800, B - 100, 'l'], [145600, B - 100], [146200, B - 200], [147500, B - 200],
			[148500, B - 300], [149800, B - 640], [150500, B - 640], [151300, B - 480], [151900, B - 480, 'l'], [152100, B + 300, 'l'],
			[152180, B + 420], [153480, B + 420, 'l'], [153520, B + 230], [153640, B + 230, 'l'], [153680, B + 40], [153800, B + 40, 'l'],
			[153840, B - 150], [153960, B - 150, 'l'], [154000, B - 340], [154090, B - 340, 'l'], [154120, B - 480], [154600, B - 480], [155200, B - 560],
			[156600, B - 560], [157400, B - 440], [158200, B - 500], [159000, B - 500], [160400, B - 700], [161600, B - 820],
			[162800, B - 960], [164300, B - 1100], [166000, B - 1100]
		]);
		E.rough(145600, 151300, 28, 81);
		E.rough(154600, 164200, 30, 82);
		E.material(144000, 166000, M.meadow);
		E.material(151300, 151900, M.dry);
		E.material(151900, 154120, M.rock);
		E.material(152180, 153520, M.sand);
		E.material(153800, 156600, M.dry);
		E.material(156600, 160400, M.meadow);
		E.material(160400, 162800, M.meadow);
		E.material(162800, 166000, M.meadow);
		E.rockBody(144000, 144800);
		E.rockBody(151860, 154140);

		district(144500, 'King’s North Road');
		road('banner', 144950, 300);
		road('banner', 145250, 300);
		road('sign', 145120, 230);
		W.joints.push({ x: 144900, w: 260, to: 20300, label: 'Ember Road Crossroads' });
		grove(144820, 145100, 120, ['pine0', 'pine1'], 380, 460, 91, { layer: 'back' });

		district(145700, 'North Field');
		house(146300, { w: 460, floors: 2, roof: 'thatch', wall: 'plaster', chimney: [0.3], shutters: '#5a4a2a', seed: 81 },
			{ id: 'north-field', label: 'North Field Farmhouse', room: 'north-field', kind: 'farm' });
		smoke(146300 + 138, B - 200 - 330 - 230);
		house(146880, { w: 400, floors: 1, fh: 200, roof: 'thatch', wall: 'wood', frame: false, door: 0.5, doorW: 130, doorH: 160, archDoor: false, gable: true, win: [0], seed: 82 },
			{ id: 'north-field-barn', label: 'North Field Barn', room: 'north-field-barn', kind: 'barn' });
		fence(145650, 146250);
		fence(147350, 148200);
		for (const x of [145800, 146000, 147500, 147750]) road('hay', x, 110 + (x % 3) * 10);
		grove(147400, 148600, 260, ['oak0', 'oak2', 'birch0'], 360, 440, 92, { layer: 'back' });
		scatter(145400, 148500, 160, ['bush0', 'bush1', 'flowers-white', 'flowers-gold'], 50, 100, 93);

		district(148600, 'Northwatch');
		bld('tower', 149950, { w: 240, h: 640, roof: 'crenel', banner: '#4a5870', seed: 83, door: true }, { key: 'northwatch', y: B - 640, id: 'northwatch', label: 'Northwatch Tower', room: 'northwatch', kind: 'watch', door: { x: 120 - 34, w: 68 } });
		road('crates', 150300, 110);
		road('tent', 150500, 180);
		lamp(149880);
		bush('boulder1', 149500, 190, { layer: 'back' });
		grove(150600, 151300, 220, ['pine1', 'pine2'], 360, 460, 94, { layer: 'back' });

		district(151400, 'The Old Bridge');
		// gorge and river far below; the old trestle bridge has lost its middle span
		water(152140, 153560, B + 330, B + 420, { flow: 2.4, cold: true });
		plat(151860, B - 480, 900, 30, { thin: true, art: 'planks', oneway: true });
		plat(152900, B - 480, 1230, 30, { thin: true, art: 'planks', oneway: true });
		W.structs.push({ kind: 'trestle', x0: 151860, x1: 152760, deck: B - 480, bottom: B + 420 });
		W.structs.push({ kind: 'trestle', x0: 152900, x1: 154120, deck: B - 480, bottom: B + 420 });
		// the east wall of the gorge breaks into rock steps you can jump up
		bush('rock3', 152400, 110);
		bush('reeds1', 152300, 100, { layer: 'front' });
		W.loots.push({ id: 'bridge-cache', x: 151700, w: 140, text: 'Tucked in the dry stones of the abutment: a traveler’s stash.', item: 'ember_stone' });
		W.loots.push({ id: 'gorge-cache', x: 153100, w: 140, y: B + 420, text: 'Caught between two rocks in the river: a waterlogged satchel with something still dry inside.', item: 'ember_sapphire' });

		district(154500, 'Abandoned Farmstead');
		house(155300, { w: 460, floors: 2, roof: 'thatch', wall: 'plaster', chimney: [0.3], lit: 0, seed: 84, tint: 'rgba(40,30,20,0.25)' },
			{ id: 'abandoned-farm', label: 'Abandoned Farmstead', room: 'abandoned-farm', kind: 'farm' });
		house(155880, { w: 380, floors: 1, fh: 190, roof: 'thatch', wall: 'wood', frame: false, door: 0.5, doorW: 120, doorH: 150, archDoor: false, gable: true, win: [0], lit: 0, seed: 85, tint: 'rgba(30,20,10,0.3)' },
			{ id: 'abandoned-barn', label: 'Abandoned Barn', room: 'abandoned-barn', kind: 'barn' });
		road('hay', 156380, 100);
		road('wheel', 154900, 90, { sink: 30 });
		W.loots.push({ id: 'farmstead-note', x: 155170, w: 110, text: 'A letter pinned to the fence by the house: "Something is taking the sheep. We are not waiting for the third night."', item: 'ember_rations' });
		grove(154600, 155200, 260, ['oak-autumn', 'birch2'], 360, 440, 95, { layer: 'back' });

		district(156700, 'Pinewood');
		grove(156650, 160300, 120, ['pine0', 'pine1', 'pine2', 'pine0'], 420, 620, 96, { layer: 'back' });
		grove(156800, 160200, 330, ['pine1', 'pine2'], 460, 600, 97, { layer: 'mid' });
		scatter(156700, 160300, 170, ['fern0', 'fern1', 'rock1', 'bush2'], 50, 100, 98);
		district(158100, 'Hunter’s Camp');
		road('tent', 158450, 210);
		road('wagon', 158800, 190);
		road('crates', 158250, 110);

		district(160400, 'The High Approach');
		grove(160400, 164200, 180, ['pine0', 'pine1', 'pine2'], 380, 560, 99, { layer: 'back' });
		scatter(160400, 165600, 260, ['rock3', 'rock1'], 60, 140, 100);
		road('shrine', 165050, 280, { sink: 10 });
		road('sign', 164600, 210);

		const P = (def) => W.npcs.push(npc(def));
		P({ id: 'north_commander', name: 'Northwatch Commander', x: 150200, minX: 150000, maxX: 150440, icon: '🛡️', sprite: 'captain-guard',
			dialogue: {
				FIRST_MEETING: talk('Northwatch Commander', '🛡️', [
					'This tower watches the King’s North Road. Frostmere is beyond the passes. The things that come down from there do not always use the road.',
					'If you scout, look for tracks that stop in the middle of a field. That is never the wind.'
				]),
				BASIC_DIALOGUE: talk('Northwatch Commander', '🛡️', ['Report what you see. Do not decorate it.'])
			} });
		P({ id: 'pilgrim', name: 'Pilgrim', x: 165150, minX: 164900, maxX: 165450, icon: '🕯️', sprite: 'eldery-sage',
			dialogue: {
				FIRST_MEETING: talk('Pilgrim', '🕯️', ['Three roads left this shrine once. Two grew shut. The one that remains still climbs toward the mountains.']),
				BASIC_DIALOGUE: talk('Pilgrim', '🕯️', ['The north does not hurry. Neither should you.'])
			} });
		P({ id: 'royal_hunter', name: 'Royal Hunter', x: 158600, minX: 158300, maxX: 158950, icon: '🏹', sprite: 'forest-ranger',
			dialogue: {
				FIRST_MEETING: talk('Royal Hunter', '🏹', ['Wolves work the tree line. Slimes keep to the wet grass. I pay attention to both, and to anything that is neither.', 'Someone fell into the gorge last spring. If you ever do the same, the east wall breaks into rock steps you can climb.']),
				BASIC_DIALOGUE: talk('Royal Hunter', '🏹', ['Bring me news of a pack and I will remember your name.'])
			} });
		for (const x of [145900, 147900, 148900, 151100, 154800, 157000, 159200, 161400, 163400, 164900]) W.slimes.push({ x, w: 60, h: 46 });
		W.walkers.push({ x: 146600, minX: 145800, maxX: 147800, speed: 0.35, sprite: 'merchant', name: 'Farmhand' });
		W.walkers.push({ x: 150100, minX: 149700, maxX: 150500, speed: 0.4, sprite: 'generic-guard', name: 'Sentry' });
	};
})(typeof window !== 'undefined' ? window : globalThis);
