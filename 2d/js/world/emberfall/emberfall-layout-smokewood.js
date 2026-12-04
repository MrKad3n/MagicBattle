/* L5–M5 — The Smokewood (532000 – 554000; walking right = east). Cinder Ridge, row 5.
   An old forest on the edge of the burn, where smoke from the ridge hangs between the trees all year. The
   charcoal-burners' clearing with its smouldering kilns, then the wood goes black — the north end of the burn
   line — and the road climbs toward the volcano's west flank at M5. Runs straight on from Kettleford and into
   the Cinder Flank. */
(function (global) {
	'use strict';
	(global.EmberfallFrontierSegs = global.EmberfallFrontierSegs || []).push(function (k) {
		const { E, W, B, M, house, bush, road, lamp, district, grove, scatter, smoke } = k;
		const C = global.EmberfallCinder;
		C.items(k);
		const X = 532000;
		const x = (u) => X + u;
		k.region('smokewood', X, 'The Smokewood', 'L5 — M5', { openStart: true, openEnd: true });
		const G = C.G(k, X);
		k.ends(X, B - 500, B - 900, { openStart: true, openEnd: true });
		G([
			[0, -500], [2600, -520], [4200, -560], [5600, -580],
			[6400, -560], [8800, -560],      // the burners' clearing
			[10000, -620], [11800, -680], [13400, -700],
			[14800, -760], [16400, -820], [17800, -860], [19000, -900], [22000, -900]
		]);
		E.rough(x(600), x(6200), 18, 2601);
		E.rough(x(9400), x(18800), 22, 2602);
		E.material(x(0), x(22000), M.dry);
		E.material(x(6200), x(9000), M.dirt);
		E.material(x(11000), x(22000), M.ash);
		E.zone(x(0), x(3000), 'farm', 0, 0);
		E.zone(x(3000), x(11000), 'scorch', 0, 0);
		E.zone(x(11000), x(22000), 'ember', 0, 0);
		k.ash(x(0), x(22000), 0.45);
		k.smog(x(0), x(22000), 0.8);
		k.heat(x(12000), x(22000), 0.35, 2000);

		/* ------------------------------------------------------------ the smoky wood */
		district(x(600), 'The Smokewood');
		grove(x(600), x(11000), 200, ['oak1', 'oak2', 'oak3', 'birch1'], 380, 520, 2611, { layer: 'back' });
		grove(x(900), x(10600), 460, ['oak0', 'oak-big'], 420, 560, 2612);
		scatter(x(600), x(11000), 220, ['fern0', 'bush2', 'bush3', 'stump0'], 50, 110, 2613);
		k.lore(x(2800), 'the smoke', 'The Smokewood', ['The smoke never quite clears in here. It lies in the hollows in grey sheets and turns the sunlight brown. The trees have learned to live with it. The birds have not.']);
		k.foe('fireSprite', x(4600), { range: 220, hp: 140 });

		/* ------------------------------------------------------------ the charcoal-burners */
		district(x(6200), 'The Burners’ Clearing');
		for (const u of [6700, 7500, 8300]) {
			// a charcoal kiln: a dome of turf and earth, smouldering
			k.W.structs.push({ x0: x(u) - 120, x1: x(u) + 120, draw(ctx, cam, t) {
				const sx = x(u) - cam.x, sy = E.surf(x(u)) - cam.y;
				if (sx < -200 || sx > ctx.canvas.width + 200) return;
				ctx.save();
				const g = ctx.createRadialGradient(sx, sy - 40, 10, sx, sy, 110);
				g.addColorStop(0, '#5a4a38'); g.addColorStop(1, '#2e241c');
				ctx.fillStyle = g;
				ctx.beginPath(); ctx.ellipse(sx, sy + 2, 100, 78, 0, Math.PI, 0); ctx.fill();
				ctx.fillStyle = 'rgba(255,120,40,' + (0.55 + 0.25 * Math.sin(t * 2 + u)).toFixed(3) + ')';
				ctx.fillRect(sx - 10, sy - 18, 20, 16);
				ctx.restore();
			} });
			smoke(x(u), E.surf(x(u)) - 76, { rate: 1.2 });
		}
		house(x(9000), { w: 360, floors: 1, fh: 200, roof: 'thatch', wall: 'logs', chimney: [0.6], seed: 2621 }, { id: 'burners-hut', label: 'The burners’ hut', room: 'burners-hut', kind: 'lodge' });
		road('sacks', x(8800), 70); road('crates', x(8700), 90);
		lamp(x(9000));
		k.npc({ id: 'burner_wat', name: 'Wat the Burner', x: x(7900), minX: x(7600), maxX: x(8300), icon: '🪵', sprite: 'black-smith',
			getDialogue() { return k.talk('Wat the Burner', '🪵', ['Charcoal for EmberFall’s forges. You stack the wood, turf it over, light it and wait three days without letting it flare. The mountain does the same with whole forests, in an afternoon.', 'Past the clearing the wood’s dead. Burned standing. Watch your feet — some of it’s still warm underneath.']); } });
		k.loot('burners-store', x(9100), 'The burners’ store: sacks of good charcoal, and a jar of resin gone hard and amber in the heat of the kilns.', 'char_amber', { room: 'burners-hut', y: E.surf(x(9180)), where: 'the store' });

		/* ------------------------------------------------------------ the dead wood */
		district(x(10800), 'The Dead Wood');
		C.charGrove(k, x(10800), x(19000), 220, 360, 500, 2631, { layer: 'back' });
		C.charGrove(k, x(11200), x(18600), 480, 340, 460, 2632);
		k.lore(x(12600), 'the dead wood', 'The dead wood', ['The trees here burned standing and never fell: black pillars in grey ash, so many that the wood still looks like a wood. The ground crunches.']);
		k.foe('imp', x(13800), { range: 240, hp: 220 });
		k.foe('cinderBeetle', x(16600), { range: 220, hp: 420 });
		C.vent(k, X, 17400, { heat: 1 });

		/* ------------------------------------------------------------ M5 */
		district(x(19000), 'The M5 Cairn');
		k.junction(x(20000), [{ label: 'The Burn Line', way: 'South', to: 'Mc_n', point: -1 }, { label: 'The West Arc Road', way: 'North', to: 'Mc_up', point: 1 }]);
		k.lore(x(20700), 'the cairn', 'The M5 cairn', ['A cairn of black stones. East, the road starts up the mountain’s flank. South, a track runs down through the burn toward Ashford.']);
		void bush; void W;
	});
})(typeof window !== 'undefined' ? window : globalThis);
