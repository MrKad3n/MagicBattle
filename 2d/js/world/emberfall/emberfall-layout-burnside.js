/* L6–M6 — The Burnside (76000 – 98000; walking right = east). Cinder Ridge, row 6.
   The road where the green runs out. Last farms, then a hedge of scorched trees — the burn line, where the
   eruption's fire stopped — then grey ash fields and charred woods, to Ashford at M6: a market town half
   destroyed, its survivors digging out. Runs straight on from the East Road and into the Ember Flats. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, bld, house, bush, road, lamp, district, grove, scatter, smoke, F } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 76000;
		const x = (u) => X + u;
		k.region('burnside', X, 'The Burnside', 'L6 — M6', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 100, B - 300, { openStart: true, openEnd: true });
		G([
			[0, -100], [2200, -100], [3400, -140], [5200, -150],
			[6400, -120], [8000, -180], [9600, -200], [11000, -170],
			[12400, -230], [14000, -260], [15400, -240],
			[16400, -300], [21380, -300], [22000, -300]
		]);
		E.rough(x(2400), x(15600), 16, 2101);
		E.material(x(0), x(22000), M.meadow);
		E.material(x(4600), x(8600), M.dry);       // scorched grass at the burn line
		E.material(x(8600), x(16200), M.ash);      // the burn
		for (const [a, b] of [[10200, 10900], [13000, 13700]]) E.material(x(a), x(b), M.dry);
		E.material(x(16200), x(22000), M.dirt);     // Ashford's streets, swept clear
		E.zone(x(0), x(4600), 'farm', 0, 0);
		E.zone(x(4600), x(22000), 'scorch', 0, 0);
		k.ash(x(5000), x(22000), 0.35);
		k.smog(x(6000), x(16000), 0.35);
		k.heat(x(9000), x(15800), 0.25, 1500);      // the ash still holds the heat, a little

		/* ------------------------------------------------------------ the last farms */
		district(x(600), 'The Last Farms');
		house(x(1200), { w: 440, floors: 2, roof: 'thatch', wall: 'plaster', chimney: [0.3], seed: 2111 }, { id: 'lastfarm', label: 'The last farm', room: 'lastfarm', kind: 'farm' });
		k.npc({ id: 'farmer_tobin', name: 'Tobin Rusk', x: x(2100), minX: x(1900), maxX: x(2600), icon: '🌾', sprite: 'forest-ranger',
			getDialogue() { return k.talk('Tobin Rusk', '🌾', ['My east field went up like a torch. You can see where it stopped — the trees there are black on one side and green on the other.', 'Ashford’s past the burn. They’re rebuilding. Stubborn as goats, the Ashforders.']); } });
		grove(x(600), x(4200), 340, ['oak0', 'apple0', 'birch0'], 320, 420, 2112, { layer: 'back' });
		scatter(x(600), x(4200), 180, ['bush0', 'bush1', 'flowers-white'], 40, 90, 2113);
		for (const u of [2900, 3300]) road('hay', x(u), 110);

		/* ------------------------------------------------------------ the burn line */
		district(x(4600), 'The Burn Line');
		grove(x(4600), x(6200), 260, ['oak1', 'oak2'], 340, 420, 2121, { layer: 'back' });
		C.charGrove(k, x(5600), x(8400), 200, 340, 460, 2122);
		k.lore(x(6000), 'the burn line', 'The burn line', [
			'A line runs through the wood as straight as a hedge: on this side green oaks, on that side black spars and grey ash. The fire came this far, and stopped.',
			'At the foot of one scorched trunk, a ring of stones and a sign in a child’s hand: "THE FIRE STOPPED HERE. GOOD FIRE."'
		]);
		k.foe('fireSprite', x(7800), { range: 240, hp: 140 });

		/* ------------------------------------------------------------ the ash fields */
		district(x(8600), 'The Ash Fields');
		C.charGrove(k, x(8600), x(16000), 300, 320, 480, 2131, { layer: 'back' });
		C.charGrove(k, x(9000), x(15800), 620, 300, 420, 2132);
		road('cart', x(11300), 130, { rot: 0.1, char: true });
		k.lore(x(11300), 'the burnt cart', 'A burnt cart', ['Iron rims and ash where the wood was. Whoever drove it got away — the harness is cut, not burnt.']);
		k.loot('ash-cache', x(12700), 'Something glints in the ash: a jar of resin set hard as stone by the heat, with an ember still glowing inside it.', 'char_amber', { where: 'the ash', icon: '🟠' });
		k.foe('cinderBeetle', x(10600), { range: 260, hp: 420 });
		k.foe('imp', x(14200), { range: 220, hp: 220 });

		/* ------------------------------------------------------------ Ashford */
		district(x(16200), 'Ashford');
		bld('ruin', x(16500), { moss: false, w: 520, h: 210, seed: 2141, windows: [[0.3, 0.55, 40, 60], [0.7, 0.55, 40, 60]] }, { key: 'af-ruin1', haze: ['#2a1c16', 0.45] });
		const hall = house(x(17300), { w: 560, floors: 2, roof: 'slate', wall: 'stone', frame: false, chimney: [0.2], archWin: true, seed: 2142, lanterns: true, sign: { side: 1, icon: 'key' } },
			{ id: 'ashford-hall', label: 'Ashford Hall', room: 'ashford-hall', kind: 'inn' });
		bld('ruin', x(18200), { moss: false, w: 420, h: 170, seed: 2143 }, { key: 'af-ruin2', haze: ['#2a1c16', 0.45] });
		house(x(18900), { w: 400, floors: 1, fh: 210, roof: 'red', wall: 'wood', frame: false, seed: 2144, sign: { side: -1, icon: 'anvil' } },
			{ id: 'ashford-salvage', label: 'Ashford Salvage', room: 'ashford-salvage', kind: 'barn' });
		smoke(x(17300) + 112, hall.y - 520);
		road('crates', x(18100), 100); road('sacks', x(18050), 70); road('wagon', x(19500), 160);
		lamp(x(17200)); lamp(x(18800));
		k.shade(x(16400), x(19800));      // the town's streets: awnings and walls, out of the heat
		k.npc({ id: 'ashford_salvager', name: 'Dunstan the Salvager', x: x(19100), room: 'ashford-salvage', floor: 0, minX: x(19000), maxX: x(19200), icon: '🔨', sprite: 'black-smith', hubShop: 'ashford',
			getDialogue() { return k.talk('Dunstan the Salvager', '🔨', ['Everything here came out of the ash. Cleaned, mostly. Cheap, definitely.']); } });
		const relics = ['bell', 'ledger', 'banner'];
		const found = () => relics.every(r => F.flag('ashford_' + r));
		k.taskNpc({ id: 'ilse', name: 'Ilse Margitsdaughter', x: x(17500), room: 'ashford-hall', floor: 0, minX: x(17400), maxX: x(17700), icon: '🕯️', sprite: 'eldery-sage', tall: 100 }, {
			id: 'ashford_relics',
			intro: [
				'You came through the burn? Then you’ve seen what it left us. This hall is the only roof in Ashford the fire didn’t take, so it’s the hall, the inn and the council all at once now.',
				'Three things matter to Ashford more than roofs: the old bell from the meeting house, the town ledger with every family’s name, and our banner. The fire scattered them.',
				'The bell fell somewhere in the ash west of town. The ledger was in the Tollhouse strongroom… no — someone said the miners took it east for safekeeping. And the banner blew north, up the Burn Line road. Find them and Ashford is still Ashford.'
			],
			waiting: ['The bell, the ledger, the banner. West in the ash, east with the miners, north up the Burn Line.'],
			need: found,
			done: ['You found them — all three. Listen: that’s the bell. We’ll hang it before the roof.', 'Take these. Ashford pays its debts, even when it has to dig them out of the ground first.'],
			after: ['Tell my sister in Eastfold the kettle can stay on. We’re staying.'],
			reward: ['cool_draught', 'char_amber', 'ember_honey']
		});
		k.lore(x(18500), 'the meeting house', 'The meeting house', ['Only the doorframe stands, and the bell-hook above it — empty.']);
		// the bell: in the ash west of town
		k.use(x(15200), 'a lump in the ash', (p, api) => { api.setFlag('ashford_bell'); api.say([{ name: 'The ash', icon: '🔔', text: 'You dig, and dig, and the ash gives up a bronze curve: Ashford’s bell, cracked but whole. You haul it out for the town.' }]); },
			{ verb: 'dig', when: () => !F.flag('ashford_bell') && F.flag('task_ashford_relics') });
		W.walkers.push({ x: x(17900), minX: x(16600), maxX: x(19600), speed: 0.3, sprite: 'merchant', name: 'Ashforder' });
		W.walkers.push({ x: x(18600), minX: x(17000), maxX: x(19800), speed: 0.25, sprite: 'black-smith', name: 'Builder' });

		/* ------------------------------------------------------------ M6 */
		k.junction(x(20000), [{ label: 'The Burn Line', way: 'North', to: 'Mc_s', point: 1 }]);
		k.lore(x(20650), 'the east road', 'East of Ashford', ['The road goes on east into the flats under the ridge, where the ground is black and the air shakes over it.']);
		void bush;
	});
})(typeof window !== 'undefined' ? window : globalThis);
