/*
 * ENEMY LEVEL — every enemy has a level, the same number Survival calls the wave.
 * -------------------------------------------------------------------------
 *   Level 10 is "today's numbers": an enemy at level 10 has exactly the health, damage, speed and cooldowns it was built with.
 *   Other levels move along Survival's own curves, relative to level 10:
 *     HEALTH     ×  minion(L) / minion(10)      minion(w) = 1 + 0.06(w-1) + 0.0002(w-1)²          (L1 ≈ ×0.64 · L50 ≈ ×2.8 · L100 ≈ ×5.7)
 *     DAMAGE     ×  dmg(L) / dmg(10)            dmg(w)    = 0.7 + 0.008(w-1) + 0.00001(w-1)²      (L1 ≈ ×0.91 · L50 ≈ ×1.4 · L100 ≈ ×2.1)
 *     SPEED      1 + 0.0015 (L-10), from ×0.85 to ×1.35 (the same pace Survival's bosses speed up at)
 *     COOLDOWNS  1 − 0.003 (L-10), from ×0.6 to ×1.25 (shorter at higher levels)
 *   Where the level comes from:
 *     Survival   the wave number (Survival already grows health and damage by wave itself, so only speed and cooldowns follow the level there)
 *     Dungeons   by depth: the first room is level 4, the last level 16 (bosses +2)
 *     Elsewhere  a fixed level for the zone (see ZONE)
 *     Sandbox    whatever the Spawn Menu's LEVEL setting says (default 10)
 *   An enemy shows "Lv N" by its name or on its boss bar.
 */
(function(){
	'use strict';
	const REF = 10;
	const minion = (w) => 1 + 0.06 * (w - 1) + 0.0002 * (w - 1) * (w - 1);
	const dmgc = (w) => 0.7 + 0.008 * (w - 1) + 0.00001 * (w - 1) * (w - 1);
	const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
	const L = {
		REF,
		hp: (lv) => minion(lv) / minion(REF),
		dmg: (lv) => dmgc(lv) / dmgc(REF),
		move: (lv) => clamp(1 + 0.0015 * (lv - REF), 0.85, 1.35),
		cd: (lv) => clamp(1 - 0.003 * (lv - REF), 0.6, 1.25),
	};
	window.EnemyLevel = L;
	if(typeof document !== 'undefined' && typeof IS_SURVIVAL === 'undefined' && typeof enemies === 'undefined'){ /* a page that only wants the maths (the inventory's bestiary) */ return; }

	const ZONE = { city: 5, openworld: 8, sylvaris: 8, observatory: 12, dragongraveyard: 14, stormislands: 14, blacksands: 18, arcaneruins: 16, raid: 20, chronoraid: 22, zenith: 25, challenger: 30, colosseum: 10, sandbox: 10 };
	function zoneLevel(){
		const flags = [['IS_CITY', 'city'], ['IS_OPENWORLD', 'openworld'], ['IS_SYLVARIS', 'sylvaris'], ['IS_OBSERVATORY', 'observatory'], ['IS_DRAGONGRAVEYARD', 'dragongraveyard'], ['IS_STORMISLANDS', 'stormislands'], ['IS_BLACKSANDS', 'blacksands'], ['IS_ARCANERUINS', 'arcaneruins'], ['IS_CHRONORAID', 'chronoraid'], ['IS_ZENITH', 'zenith'], ['IS_CHALLENGER', 'challenger'], ['IS_RAID', 'raid'], ['IS_COLOSSEUM', 'colosseum'], ['IS_SANDBOX', 'sandbox']];
		for(const [f, k] of flags){ try { if(window.eval('typeof ' + f + " !== 'undefined' && " + f)) return ZONE[k]; } catch(e){} }
		return null;
	}
	function dungeonLevel(en){
		let rooms = null; try { rooms = (typeof dungeon !== 'undefined' && dungeon && dungeon.rooms) || null; } catch(e){}
		if(!rooms || rooms.length < 2 || en.roomId == null) return REF;
		const idx = Math.max(0, Math.min(rooms.length - 1, +en.roomId || 0));
		return 4 + Math.round(12 * idx / (rooms.length - 1));
	}
	const isBossType = (en) => !!(en.typeDef && (en.typeDef.isBoss || en.typeDef.isMiniBoss || en.isMiniBoss));

	function levelFor(en){
		if(en._level > 0) return en._level;
		if(en._surv && en._wave > 0) return en._wave;
		let lv = zoneLevel();
		if(lv == null) lv = dungeonLevel(en) + (isBossType(en) ? 2 : 0);
		return lv;
	}
	/* give an enemy its level and apply what it changes (once) */
	L.assign = function(en, lv){
		if(!en || en._lvApplied) return;
		en._lvApplied = 1;
		lv = Math.max(1, Math.round(lv != null ? lv : levelFor(en)));
		en._level = lv;
		const surv = !!(en._surv || (typeof IS_SURVIVAL !== 'undefined' && IS_SURVIVAL));
		if(!surv){
			const k = L.hp(lv);
			if(k !== 1){ en.hp = Math.max(1, Math.round(en.hp * k)); en.maxHp = Math.max(1, Math.round((en.maxHp || en.hp) * k)); }
			en._lvlDmg = L.dmg(lv);
		} else en._lvlDmg = 1;      // Survival scales health and damage by wave already
		en._lvlMove = L.move(lv); en._lvlCd = L.cd(lv);
	};
	/* the damage multiplier of whoever is hitting you: the nearest live enemy */
	L.incoming = function(){
		if(typeof enemies === 'undefined' || typeof player === 'undefined') return 1;
		let best = null, bd = 700;
		const px = player.x + player.w / 2, py = player.y + player.h / 2;
		for(const en of enemies){
			if(!en || en.dead || en.necroFriendly || en.isNecroSummon || !en._lvlDmg) continue;
			const d = Math.hypot(en.x + en.w / 2 - px, en.y + en.h / 2 - py);
			if(d < bd){ bd = d; best = en; }
		}
		return best ? best._lvlDmg : 1;
	};

	function tick(){
		if(typeof enemies === 'undefined') return;
		for(const en of enemies){
			if(!en || en._lvApplied || en.isSandboxDummy || en._meleeDummy || en._pvpProxy) continue;
			if(en._hpTuned || true) L.assign(en);
		}
	}
	function install(){
		if(typeof window.update !== 'function' || window.update._lv) return;
		const up0 = window.update;
		const w = function(){ tick(); return up0.apply(this, arguments); };
		w._lv = true; window.update = w; try { update = w; } catch(e){}
	}
	if(document.readyState === 'complete') setTimeout(install, 0); else addEventListener('load', () => setTimeout(install, 0));
})();
