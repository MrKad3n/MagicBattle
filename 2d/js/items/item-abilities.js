/* =====================================================================
   ITEM ABILITIES — passive and proc abilities that roll on weapons.
   Spec: docs/item-rework.md §3 (abilities), §11 phase 2.

   tier 'unique'    — sometimes on rare items, always one on epic items
   tier 'signature' — one on every legendary item

   Weapon specials (E) are abilities of kind 'active' too; they need the
   melee toolkit, so they live in js/combat/weapon-arts.js.

   Hook context:
     modifyDamage(ctx, inst) → multiplier. ctx: { en, spell (null for melee), hpPct, manaPct }
     onMeleeHit(ev, inst)    ev: { en, damage, spell: null }
     onKill({ en }, inst)
   ===================================================================== */
(function (global) {
	'use strict';

	const I = global.Items;
	if (!I) return;

	const now = () => (global.performance ? performance.now() : Date.now());
	const enemyHpPct = (en) => {
		if (!en) return 1;
		const max = en.maxHp || en.maxHealth || en.hpMax || 0;
		return max > 0 ? Math.max(0, (en.hp || 0) / max) : 1;
	};
	const say = (text, color) => { if (typeof I.host.say === 'function') I.host.say(text, color); };
	const runtime = new Map();      // per-item runtime counters (never saved)
	const rt = (inst) => { let r = runtime.get(inst.uid); if (!r) runtime.set(inst.uid, r = { stacks: 0, t: 0, hits: 0 }); return r; };

	/* ---------- weapon specials (E) ----------
	   kind 'active', one per weapon item. Cooldowns in seconds, before Strength tiers and gear.
	   Strength tiers 10 / 25 / 50 / 100 add to each one. weapon-arts.js gives each its action. */
	const SPECIALS = [
		['arc_of_dawn',     'Arc of Dawn',      'sword',      8,  'A crescent of light flies out · a fan of three · the cuts explode · WORLDSPLITTER.'],
		['thousand_cuts',   'Thousand Cuts',    'daggers',    6,  'Every cut marks; the marks burst · phantoms strike nearby foes · PHANTOM MASSACRE.'],
		['skypiercer',      'Skypiercer',       'spear',      4,  'On landing, a lance of light thrusts ahead · a shockwave · raining lances · HEAVEN LANCE.'],
		['earthsunder',     'Earthsunder',      'greatsword', 12, 'Fissures run both ways (stronger the longer you charged) · pillars · more fissures · TITAN\'S VERDICT.'],
		['meteor_grip',     'Meteor Grip',      'gauntlets',  8,  'A shockwave from the slam · a second · marching quakes · STARFALL.'],
		['quake',           'Quake',            'hammer',     14, 'A ring of force that stuns · aftershocks · fissures · CATACLYSM.'],
		['reapers_harvest', 'Reaper\'s Harvest', 'scythe',    8,  'Foes are pulled in and reaped (heals you) · reaps twice · a spectral sweep · SOUL HARVEST.'],
		['cyclone',         'Cyclone',          'glaive',     10, 'A cutting whirlwind drifts ahead, pulling foes in · lasts longer · two · TEMPEST.'],
		['lightning_lash',  'Lightning Lash',   'whip',       6,  'Lightning jumps foe to foe · more jumps · more · STORM LASH.'],
		['chain_prison',    'Chain Prison',     'chain',      6,  'Chains bind foes around you and burn · longer · dragged in and burst · INFERNAL CHAINS.'],
		['pillar_strike',   'Pillar Strike',    'staff',      4,  'On landing, a shockwave and a barrier that eats bolts · longer · a pillar of force · AXIS MUNDI.'],
		['lightstep',       'Lightstep',        'sword',      6,  'Dash through foes along your aim, leaving a light anchor; B warps back to it · DAWNBREAK at Strength 100.'],
		['ember_rend',      'Ember Rend',       'sword',      7,  'Three burning cuts hang in the air ahead and burst after 0.6 s · more cuts with Strength.'],
		['meteor_leap',     'Meteor Leap',      'gauntlets',  9,  'Leap to the cursor and land as a meteor; the shockwave grows with Strength.'],
		['riftstep',        'Riftstep',         'daggers',    7,  'Dash a short way forward, leaving a rift where you started that bursts after 0.6 s · a wider rift · a second rift where you land · RIFTFALL at Strength 100.'],
		['faultline',       'Faultline',        'greatsword', 10, 'Release the stored fracture as a wave along the ground (more energy: faster, taller, harder) · a second wave behind you · pillars and a follow-up wave · WORLDSEAM at Strength 100.'],
		['collapse',        'Collapse',         'chain',      9,  'Mark a spot at your cursor; after 0.7 s it pulls nearby foes in and bursts · wider · the pulled foes are stunned · a second pull · EVENT HORIZON at Strength 100.'],
		['aftershock',      'Aftershock',       'gauntlets',  8,  'A slam shockwave, then a second, weaker one 0.5 s later · wider · a third · the quakes march forward · GROUNDBREAKER at Strength 100.']
	];
	for (const [id, name, family, cooldown, desc] of SPECIALS) {
		I.defineAbility({ id, kind: 'active', tier: 'special', name, desc, params: { family, cooldown }, hooks: {} });
	}

	/* ---------- item actives (E) for magic items, shields and lanterns ----------
	   ctx from the game: { player, spirit, maxHealth, facing }. Return false to say "not used" (no cooldown). */
	I.defineAbility({ id: 'choir_call', kind: 'active', name: 'Call', params: { cooldown: 1 },
		desc: 'Call the choir. (Summons arrive in a later update.)',
		hooks: {
			// the summon framework (phase 4) fills this in; until then the staff only answers
			onActivate: () => { say('The choir is silent — summoning arrives in a later update.', '#c9e8ff'); }
		} });

	I.defineAbility({ id: 'kindle', kind: 'active', name: 'Kindle', params: { cooldown: 8 },
		desc: 'Your next spell from this item is 50% larger.',
		hooks: {
			onActivate: (ctx, inst) => { rt(inst).kindled = true; say('Kindled — next spell 50% larger', '#ffae5a'); },
			projMods: (ctx, inst) => { const r = rt(inst); if (r.kindled) { r.kindled = false; ctx.size *= 1.5; } }
		} });

	I.defineAbility({ id: 'lantern_recall', kind: 'active', name: 'Recall', params: { cooldown: 2 },
		desc: 'Plant the lantern. Press again within 6 s to return to it and heal 10%.',
		hooks: {
			onActivate: (ctx, inst) => {
				const r = rt(inst), p = ctx.player;
				if (!p) return false;
				if (r.lantern && now() - r.lantern.t < 6000) {
					p.x = r.lantern.x - p.w / 2; p.y = r.lantern.y - p.h / 2; p.vx = 0; p.vy = 0;
					if (typeof I.host.heal === 'function' && ctx.maxHealth) I.host.heal(ctx.maxHealth * 0.1);
					r.lantern = null;
					say('Recalled', '#ffe9a8');
					return true;
				}
				r.lantern = { x: p.x + p.w / 2, y: p.y + p.h / 2, t: now() };
				I.lanternMark = r.lantern;
				say('Lantern planted (6 s)', '#ffe9a8');
				// planting is free: the cooldown starts only when you come back
				return false;
			},
			tick: (ctx, inst) => { const r = rt(inst); if (r.lantern && now() - r.lantern.t >= 6000) { r.lantern = null; I.lanternMark = null; } }
		} });

	I.defineAbility({ id: 'bastion_block', kind: 'active', name: 'Block', params: { cooldown: 0 },
		desc: 'Hold to block 70% of damage from the front. Block just as a projectile arrives to reflect it.',
		hooks: {
			onActivate: (ctx, inst) => {
				const r = rt(inst);
				r.blocking = true; r.blockT = now();
				if (typeof I.host.perfectBlock === 'function') I.host.perfectBlock();      // the first moment of a block reflects projectiles
			},
			onRelease: (ctx, inst) => { rt(inst).blocking = false; },
			modifyIncoming: (ctx, inst) => {
				const r = rt(inst);
				if (global.MeleeMode && global.MeleeMode.guarding) return 1;      // the right-click block already took its share
				if (!r.blocking || typeof I.host.frontal !== 'function') return 1;
				return I.host.frontal() ? 0.3 : 1;
			}
		} });

	/* ---------- passives of the example items ---------- */
	I.defineAbility({ id: 'echoes', kind: 'proc', name: 'Echoes', desc: 'Every fifth spell from this loadout is cast again for free at 60% size.',
		hooks: { projMods: (ctx, inst) => { const r = rt(inst); r.casts = (r.casts || 0) + 1; if (r.casts % 5 === 0) { ctx.duplicate = Math.max(ctx.duplicate, 0.6); say('Echo', '#c9a8ff'); } } } });

	I.defineAbility({ id: 'splinter', kind: 'passive', name: 'Splinter', desc: 'Spells fly as three pieces at 45% size.',
		hooks: { projMods: (ctx) => { ctx.size *= 0.45; ctx.copies += 2; } } });

	I.defineAbility({ id: 'ember_hood', kind: 'passive', name: 'Emberglass', desc: 'Thermal spells are 10% larger.',
		hooks: { projMods: (ctx) => {
			const R = global.ItemRunes;
			if (R && R.isRuneSpell(ctx.spell) && R.runeTraits(ctx.spell).techs.thermal) ctx.size *= 1.1;
		} } });

	I.defineAbility({ id: 'stridewind', kind: 'passive', name: 'Stridewind', desc: 'Dashing through an enemy refunds half the dash cooldown.',
		hooks: { tick: (ctx, inst) => {
			const M = global.MeleeMode, p = ctx.player, r = rt(inst);
			if (!M || !M.dash || !p) return;
			if (!(M.dash.t > 0)) { r.dashRefunded = false; return; }
			if (r.dashRefunded || typeof I.host.enemies !== 'function') return;
			for (const en of I.host.enemies()) {
				if (!en || en.dead || en.hp <= 0) continue;
				if (p.x < en.x + en.w && p.x + p.w > en.x && p.y < en.y + en.h && p.y + p.h > en.y) {
					M.dash.cd = Math.round((M.dash.cd || 0) * 0.5); r.dashRefunded = true; say('Stride!', '#b7f0e4'); break;
				}
			}
		} } });

	I.defineAbility({ id: 'skyhook', kind: 'passive', name: 'Skyhook', desc: 'Jump again in the air; the second jump pushes a Kinetic burst down.',
		hooks: { onDoubleJump: (ctx) => { if (typeof I.host.burstBelow === 'function') I.host.burstBelow(); } } });

	I.defineAbility({ id: 'stillwater', kind: 'passive', name: 'Stillwater', desc: '+40% mana regen after standing still for 1 second.',
		hooks: {
			tick: (ctx, inst) => {
				const p = ctx.player, r = rt(inst);
				if (!p) return;
				const moving = Math.abs(p.vx || 0) > 0.3 || Math.abs(p.vy || 0) > 0.3;
				r.stillFrames = moving ? 0 : (r.stillFrames || 0) + 1;
			},
			modifyManaRegen: (ctx, inst) => ((rt(inst).stillFrames || 0) >= 60 ? 1.4 : 1)
		} });

	I.defineAbility({ id: 'hourglass', kind: 'proc', name: 'Hourglass', desc: 'Once every 90 s, a lethal hit leaves you at 1 health and slows time for 1.5 s.',
		hooks: { onLethal: (ctx, inst) => {
			const r = rt(inst);
			if (ctx.saved || (r.lastSave && now() - r.lastSave < 90000)) return;
			r.lastSave = now(); ctx.saved = true;
			if (typeof I.host.slowTime === 'function') I.host.slowTime(90);
			say('The Hourglass turns', '#ffe9a8');
		} } });

	/* ---------- Riftfang, The Borrowed Second, Stormglass Orb, The Counterweight, Afterimage Greaves, Grimoire of Reversal ---------- */

	// Riftfang: every sixth melee hit tears a small rift where the foe stands. Rift damage is an Art blow (ev.art), which does not count.
	I.defineAbility({ id: 'riftfang', kind: 'proc', name: 'Rift Fangs', desc: 'Every sixth melee hit tears a small rift that damages nearby foes.',
		hooks: { onMeleeHit: (ev, inst) => {
			if (!ev || ev.art || !ev.en) return;
			const r = rt(inst);
			r.hits = (r.hits || 0) + 1;
			if (r.hits % 6) return;
			const W = global.WeaponArts;
			if (W && typeof W.rift === 'function') W.rift(ev.en.x + (ev.en.w || 0) / 2, ev.en.y + (ev.en.h || 0) / 2, { small: true });
		} } });

	// The Borrowed Second: a hit that leaves you under 25% health slows time for 0.8 s, then 30 s before it can again. It never prevents damage.
	I.defineAbility({ id: 'borrowed_second', kind: 'proc', name: 'The Borrowed Second', desc: 'Once every 30 seconds, taking damage while below 25% health slows time for 0.8 seconds.',
		hooks: {
			tick: (ctx, inst) => { const r = rt(inst); if (r.bsCd > 0) r.bsCd--; },
			onDamaged: (ev, inst) => {
				const r = rt(inst);
				if (r.bsCd > 0 || !ev || !(ev.damage > 0) || (ev.hpPct != null ? ev.hpPct : 1) >= 0.25) return;
				r.bsCd = 30 * 60;
				if (typeof I.host.slowTime === 'function') I.host.slowTime(48);
				say('The second slows', '#bfe3ff');
			}
		} });

	// Stormglass Orb: Kinetic and Light spells (the lightning kind) are 15% larger; Overcharge adds one smaller projectile to the next spell.
	I.defineAbility({ id: 'stormglass', kind: 'passive', name: 'Stormglass', desc: 'Kinetic and Light spells (lightning) are 15% larger.',
		hooks: { projMods: (ctx) => {
			const R = global.ItemRunes;
			if (R && R.isRuneSpell(ctx.spell)) { const T = R.runeTraits(ctx.spell).techs; if (T.kinetic || T.light) ctx.size *= 1.15; }
		} } });
	I.defineAbility({ id: 'overcharge', kind: 'active', name: 'Overcharge', params: { cooldown: 8 },
		desc: 'Your next spell from this item creates one additional, smaller projectile.',
		hooks: {
			onActivate: (ctx, inst) => { rt(inst).charged = true; say('Overcharged', '#9fd8ff'); },
			projMods: (ctx, inst) => { const r = rt(inst); if (r.charged) { r.charged = false; ctx.duplicate = Math.max(ctx.duplicate, 0.7); } }
		} });

	// The Counterweight: a held block like the Bastion Shield's (no reflect), and a block that lands takes 1 s off the main weapon's special.
	I.defineAbility({ id: 'brace', kind: 'active', name: 'Brace', params: { cooldown: 0 },
		desc: 'Hold to take 60% less damage from the front. Blocking a frontal hit takes 1 second off your main weapon\'s special cooldown.',
		hooks: {
			onActivate: (ctx, inst) => { rt(inst).blocking = true; },
			onRelease: (ctx, inst) => { rt(inst).blocking = false; },
			modifyIncoming: (ctx, inst) => (!(global.MeleeMode && global.MeleeMode.guarding) && rt(inst).blocking && typeof I.host.frontal === "function" && I.host.frontal()) ? 0.4 : 1,
			onDamaged: (ev, inst) => {
				if (!(rt(inst).blocking || (global.MeleeMode && global.MeleeMode.guarding)) || !ev || !(ev.damage > 0) || typeof I.host.frontal !== 'function' || !I.host.frontal()) return;
				const eq = I.equipmentNow && I.equipmentNow(), main = eq && eq.main, M = global.MeleeMode;
				if (main && M && M.specialCd && M.specialCd[main.uid] > 0) { M.specialCd[main.uid] = Math.max(0, M.specialCd[main.uid] - 60); say('Counterweight -1s', '#cfd8e8'); }
			}
		} });

	// Afterimage Greaves: a dash opens a 1.5 s window; the next melee hit in it deals 20% more and closes it.
	I.defineAbility({ id: 'afterimage', kind: 'passive', name: 'Afterimage', desc: 'After you dash, your next melee hit within 1.5 seconds deals 20% more damage.',
		hooks: {
			tick: (ctx, inst) => {
				const M = global.MeleeMode, r = rt(inst);
				if (!M || !M.dash) return;
				if (M.dash.t > 0) r.dashing = true;
				else if (r.dashing) { r.dashing = false; r.window = 90; }
				else if (r.window > 0) r.window--;
			},
			modifyDamage: (ctx, inst) => (!ctx.spell && rt(inst).window > 0) ? 1.2 : 1,
			onMeleeHit: (ev, inst) => { const r = rt(inst); if (r.window > 0) r.window = 0; }
		} });

	// Grimoire of Reversal: every fifth spell is followed by a full-size echo that deals 40% of its damage. Echoes are cast straight into
	// the world (not through projMods), so they never count toward the fifth and never echo.
	I.defineAbility({ id: 'reversal', kind: 'proc', name: 'Reversal', desc: 'Every fifth spell is followed by an echo of itself that deals 40% of its damage. Echoes never echo.',
		hooks: { projMods: (ctx, inst) => {
			const r = rt(inst);
			r.casts = (r.casts || 0) + 1;
			if (r.casts % 5 === 0) { ctx.duplicate = Math.max(ctx.duplicate, 1); ctx.echoDamage = Math.min(ctx.echoDamage == null ? 1 : ctx.echoDamage, 0.4); say('Reversal', '#9fe3d6'); }
		} } });

	/* ---------- Faultline, Ring of the Last Cut, Graviton Chain, Eventide Wand, Crown of Convergence, Wisp Lantern,
	   Cloak of the Unseen, The Unbroken Seal, Seismic Fists ---------- */
	I.runtimeOf = rt;
	const foesNow = () => (typeof I.host.enemies === 'function' ? I.host.enemies() : []).filter(en => en && !en.dead && !(en.hp <= 0));
	/* a gentle shove of every nearby foe toward a point, one frame of it; heavy foes (high poise) ignore it */
	function pullToward(x, y, range, force) {
		const M = global.MeleeMode;
		for (const en of foesNow()) {
			const ex = en.x + (en.w || 0) / 2, ey = en.y + (en.h || 0) / 2, d = Math.hypot(ex - x, ey - y);
			if (d > range || d < 14) continue;
			if (M && M.poiseOf && M.poiseOf(en) >= 12) continue;
			en._kbVx = Math.sign(x - ex) * force; en._kbVy = Math.max(-2, Math.min(1, (y - ey) / 30)); en._kbTimer = Math.max(en._kbTimer || 0, 4);
		}
	}
	const toolkit = () => (global.WeaponArts && global.WeaponArts.toolkit) || null;

	// Faultline: every heavy attack that lands adds 20% fracture (to 100%); E releases it as a ground wave (weapon-arts.js)
	I.defineAbility({ id: 'fracture', kind: 'proc', name: 'Fracture', desc: 'Heavy attacks build fracture energy (20% a swing, up to 100%). E releases it in a wave along the ground that hits harder the more is stored.',
		hooks: { onMeleeHit: (ev, inst) => {
			if (!ev || ev.art || ev.type !== 'heavy') return;
			const r = rt(inst);
			if (ev.attackId != null && ev.attackId === r.lastHeavy) return;      // one swing, one charge, however many foes it hit
			r.lastHeavy = ev.attackId;
			r.energy = Math.min(100, (r.energy || 0) + 20);
			say('Fracture ' + r.energy + '%', '#ffb067');
		} } });

	// Ring of the Last Cut: +15% melee damage against foes below 20% health
	I.defineAbility({ id: 'last_cut', kind: 'passive', name: 'The Last Cut', desc: 'Deal 15% more melee damage to enemies below 20% health.',
		hooks: { modifyDamage: (ctx) => (!ctx.spell && ctx.en && enemyHpPct(ctx.en) < 0.2) ? 1.15 : 1 } });

	// Eventide Wand: Spatial spells that hit draw nearby foes a little toward the impact; E: the next spell flies slower and hits 35% harder
	I.defineAbility({ id: 'eventide', kind: 'passive', name: 'Eventide', desc: 'Spatial spells pull nearby enemies slightly toward their impact point.',
		hooks: { onSpellHit: (ev) => {
			const R = global.ItemRunes;
			if (!ev || !ev.en || !ev.spell || !R || !R.isRuneSpell(ev.spell) || !R.runeTraits(ev.spell).techs.spatial) return;
			pullToward(ev.en.x + (ev.en.w || 0) / 2, ev.en.y + (ev.en.h || 0) / 2, 170, 2.5);
		} } });
	I.defineAbility({ id: 'dusk_charge', kind: 'active', name: 'Dusk Charge', params: { cooldown: 9 },
		desc: 'Your next spell from this item travels more slowly but deals 35% more damage.',
		hooks: {
			onActivate: (ctx, inst) => { rt(inst).dusk = true; say('Dusk charge: slower, +35% damage', '#c9b8ff'); },
			projMods: (ctx, inst) => { const r = rt(inst); if (r.dusk) { r.dusk = false; ctx.speed *= 0.6; ctx.power *= 1.35; } }
		} });

	// Crown of Convergence: its grant lives in Items.effectiveProfile (item-core.js), because it needs the magic item in hand
	I.defineAbility({ id: 'convergence', kind: 'passive', name: 'Convergence', desc: 'Grants +1 technique point to one technique the magic item in your hand explicitly permits (your strongest of them).', hooks: {} });

	// Wisp Lantern: E plants a lure ahead of you; after 0.8 s it draws nearby foes toward it for 1 s. The cooldown starts when it ends.
	I.defineAbility({ id: 'lure', kind: 'active', name: 'Lure', params: { cooldown: 10 },
		desc: 'Place a wisp marker ahead of you. After a brief delay it draws nearby enemies toward it. The cooldown begins when the pull ends.',
		hooks: {
			onActivate: (ctx, inst) => {
				const r = rt(inst), p = ctx.player;
				if (!p) return false;
				if (r.lure) { say('The wisp is still out', '#bff5df'); return false; }
				r.lure = { x: p.x + p.w / 2 + (ctx.facing || 1) * 170, y: p.y + p.h / 2, t: 0 };
				const T = toolkit();
				if (T) { T.add({ kind: 'glow', x: r.lure.x, y: r.lure.y, r: 70, life: 48, col: '#7dffd0' }); T.add({ kind: 'ring', x: r.lure.x, y: r.lure.y, r: 200, life: 48, col: '#bff5df', w: 4 }); }
				say('Wisp placed', '#bff5df');
				return false;      // planting is free: the cooldown starts when the pull has paid off
			},
			tick: (ctx, inst) => {
				const r = rt(inst), L = r.lure;
				if (!L) return;
				L.t++;
				if (L.t >= 48 && L.t < 108) {
					pullToward(L.x, L.y, 300, 5);
					const T = toolkit();
					if (T && L.t % 12 === 0) T.add({ kind: 'pull', x: L.x, y: L.y, r: 300, life: 14 });
				} else if (L.t >= 108) {
					r.lure = null;
					I.activeCd[inst.uid] = Math.round(10 * 60 * (1 - Math.min(0.35, 0.005 * ((ctx.spirit) || 0))));
				}
			}
		} });

	// Cloak of the Unseen: taking damage grants +20% movement speed for 1.5 s, then 10 s before it can again
	I.defineAbility({ id: 'unseen', kind: 'proc', name: 'Unseen', desc: 'Taking damage grants 20% additional movement speed for 1.5 seconds, with a 10-second cooldown.',
		hooks: {
			tick: (ctx, inst) => { const r = rt(inst); if (r.buff > 0) r.buff--; if (r.cd > 0) r.cd--; },
			onDamaged: (ev, inst) => {
				const r = rt(inst);
				if (!ev || !(ev.damage > 0) || r.cd > 0) return;
				r.buff = 90; r.cd = 600;
				say('Unseen', '#cfd8ff');
			},
			modifyMoveSpeed: (ctx, inst) => (rt(inst).buff > 0 ? 1.2 : 1)
		} });

	// The Unbroken Seal: surviving a hit that leaves you under 15% health restores 8% of your maximum, once per 60 s
	I.defineAbility({ id: 'unbroken_seal', kind: 'proc', name: 'The Unbroken Seal', desc: 'Once per 60 seconds, surviving a hit that leaves you below 15% health restores 8% of your maximum health.',
		hooks: {
			tick: (ctx, inst) => { const r = rt(inst); if (r.sealCd > 0) r.sealCd--; },
			onDamaged: (ev, inst) => {
				const r = rt(inst);
				if (r.sealCd > 0 || !ev || !(ev.damage > 0) || !(ev.hpPct > 0) || ev.hpPct >= 0.15) return;
				if (typeof I.host.heal !== 'function' || !ev.maxHp) return;
				r.sealCd = 60 * 60;
				I.host.heal(ev.maxHp * 0.08);
				say('The Seal holds', '#ffe9a8');
			}
		} });

	/* ---------- unique ---------- */
	I.defineAbility({ id: 'executioner', tier: 'unique', kind: 'passive', name: 'Executioner',
		desc: '+40% melee damage against foes below 30% health.',
		hooks: { modifyDamage: (ctx) => (!ctx.spell && enemyHpPct(ctx.en) < 0.3) ? 1.4 : 1 } });

	I.defineAbility({ id: 'berserker', tier: 'unique', kind: 'passive', name: 'Berserker',
		desc: '+25% melee damage while you are below half health.',
		hooks: { modifyDamage: (ctx) => (!ctx.spell && (ctx.hpPct != null ? ctx.hpPct : 1) < 0.5) ? 1.25 : 1 } });

	I.defineAbility({ id: 'first_strike', tier: 'unique', kind: 'passive', name: 'First Strike',
		desc: '+60% melee damage against foes at full health.',
		hooks: { modifyDamage: (ctx) => (!ctx.spell && ctx.en && enemyHpPct(ctx.en) >= 0.999) ? 1.6 : 1 } });

	I.defineAbility({ id: 'vampiric', tier: 'unique', kind: 'proc', name: 'Vampiric',
		desc: 'Melee hits heal you for 4% of the damage they deal.',
		hooks: { onMeleeHit: (ev) => { if (ev && ev.damage > 0 && typeof I.host.heal === 'function') I.host.heal(ev.damage * 0.04); } } });

	I.defineAbility({ id: 'momentum', tier: 'unique', kind: 'proc', name: 'Momentum',
		desc: 'Each melee hit within 2 s of the last adds +3% melee damage, up to +30%.',
		hooks: {
			onMeleeHit: (ev, inst) => { const r = rt(inst); r.stacks = (now() - r.t < 2000) ? Math.min(10, r.stacks + 1) : 1; r.t = now(); },
			modifyDamage: (ctx, inst) => { if (ctx.spell) return 1; const r = rt(inst); return (now() - r.t < 2000) ? 1 + 0.03 * r.stacks : 1; }
		} });

	/* ---------- signature (legendary) ---------- */
	I.defineAbility({ id: 'sunder', tier: 'signature', kind: 'proc', name: 'Sunder',
		desc: 'Every fourth melee hit strikes for +80% damage.',
		hooks: {
			modifyDamage: (ctx, inst) => {
				if (ctx.spell) return 1;
				const r = rt(inst);
				r.hits = (r.hits + 1) % 4;
				if (r.hits === 0) { say('Sunder!', '#ffb067'); return 1.8; }
				return 1;
			}
		} });

	I.defineAbility({ id: 'reaper_mark', tier: 'signature', kind: 'proc', name: 'Reaper\'s Mark',
		desc: 'A kill takes 30% off your weapon special\'s cooldown.',
		hooks: {
			onKill: () => {
				const M = global.MeleeMode;
				if (!M || !M.specialCd || !M.specialKey) return;
				const k = M.specialKey();
				if (M.specialCd[k] > 0) M.specialCd[k] = Math.round(M.specialCd[k] * 0.7);
			}
		} });
})(typeof window !== 'undefined' ? window : globalThis);
