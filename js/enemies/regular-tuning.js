/*
 * REGULAR TUNING — two world-level rules for the creatures of the dungeons.
 *   HEALTH     every regular creature (not a boss or mini-boss) has twice the health. Applied the first frame an enemy is
 *              seen, whichever spawner made it (world, rooms, sandbox, spawn menu), then left alone.
 *   PROJECTILES  an enemy's projectiles vanish with it: when a creature dies, whatever it threw (and was still flying, hanging
 *              or lingering) fades out instead of hanging in the air until its timer runs out.
 */
(function(){
	'use strict';
	const K = { hpMul: 2, ownerRange: 520 };
	window.REGULAR_TUNING = K;

	const PROTECTED = { seraphel: 1, zenith: 1, elderTreant: 1, frostboundKnight: 1, magmaWarden: 1, stormRaptor: 1, infernalKitten: 1, voidArbiter: 1, fireDragon: 1,
		frostColossus: 1, earthColossus: 1, ironColossus: 1, fireColossus: 1, deepRootHorror: 1, babyDragon: 1 };
	function isRegular(en){
		if(!en || en._hpTuned) return false;
		if(en._svBoss) return false;      // a Survival boss-round unit already has its own health curve
		if(en.isNecroSummon || en.necroFriendly || en.isSandboxDummy || en._meleeDummy || en._pvpProxy || en.isMiniBoss || en.isKittenBoss) return false;
		const key = en.necroType || en.type;
		if(PROTECTED[key]) return false;
		const t = typeof ENEMY_TYPES !== 'undefined' ? ENEMY_TYPES[key] : null;
		if(!t || t.isBoss || t.isMiniBoss) return false;
		if(window.MiniBossKit && MiniBossKit.TYPES && MiniBossKit.TYPES[key]) return false;
		return true;
	}

	/* ---------- projectiles: who threw this? the nearest living creature to where it was born ---------- */
	function tagProjectiles(before){
		if(typeof enemyProjectiles === 'undefined' || typeof enemies === 'undefined') return;
		const owner = window.__projOwner;
		for(let i = before; i < enemyProjectiles.length; i++){
			const p = enemyProjectiles[i]; if(!p || p._ownerEn || p.necroFriendly) continue;
			let best = owner && !owner.dead ? owner : null;
			if(!best){
				let bd = K.ownerRange;
				for(const en of enemies){
					if(!en || en.dead || en.necroFriendly || en.isNecroSummon) continue;
					const d = Math.hypot((en.x + en.w / 2) - p.x, (en.y + en.h / 2) - p.y);
					if(d < bd){ bd = d; best = en; }
				}
			}
			if(best) p._ownerEn = best;
		}
	}
	function clearFor(en){
		if(typeof enemyProjectiles === 'undefined') return;
		for(let i = enemyProjectiles.length - 1; i >= 0; i--){
			const p = enemyProjectiles[i];
			if(!p || p._ownerEn !== en) continue;
			if(typeof spawnImpact === 'function' && !p._isLaser) { try { spawnImpact(p.x, p.y, p.color || '#ffffff'); } catch(e){} }
			enemyProjectiles.splice(i, 1);
		}
	}

	function tick(){
		if(typeof enemies === 'undefined') return;
		for(const en of enemies){
			if(!en) continue;
			if(!en._hpTuned && isRegular(en)){
				en._hpTuned = 1;
				en.hp = Math.round(en.hp * K.hpMul); en.maxHp = Math.round((en.maxHp || en.hp) * K.hpMul);
			} else if(!en._hpTuned) en._hpTuned = 1;
			if(en.dead && !en._projCleared){ en._projCleared = 1; clearFor(en); }
		}
	}

	function install(){
		if(typeof window.update !== 'function' || window.update._regTune) return;
		const up0 = window.update;
		const w = function(){ tick(); const r = up0.apply(this, arguments); tick(); return r; };
		w._regTune = true; window.update = w; try { update = w; } catch(e){}
		if(typeof window.spawnEnemyProj === 'function' && !window.spawnEnemyProj._regTune){
			const s0 = window.spawnEnemyProj;
			const ws = function(){
				const before = typeof enemyProjectiles !== 'undefined' ? enemyProjectiles.length : 0;
				const r = s0.apply(this, arguments);
				try { tagProjectiles(before); } catch(e){}
				return r;
			};
			ws._regTune = true; window.spawnEnemyProj = ws; try { spawnEnemyProj = ws; } catch(e){}
		}
	}
	if(document.readyState === 'complete') setTimeout(install, 0); else addEventListener('load', () => setTimeout(install, 0));
})();
