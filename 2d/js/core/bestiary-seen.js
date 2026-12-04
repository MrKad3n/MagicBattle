/* Bestiary sightings (dungeon page): a creature you see on screen unlocks its tier's tab in the bestiary.
   magicBattle_bestiarySeen = { type: { 0: 1, 1: 1, 2: 1, 3: 1 } }   (0 base, 1 Alpha, 2 Elder, 3 Tyrant)
   Checked twice a second; written only when something new is seen. */
(function(){
	'use strict';
	const KEY = 'magicBattle_bestiarySeen';
	let seen = null, frame = 0;
	function load(){ try { seen = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch(e){ seen = {}; } }
	function tierOf(en){
		if(en._sfTier) return en._sfTier;
		if(en._elite && en._elite.tier) return en._elite.tier;
		if(en._mb && en._mb.tier) return en._mb.tier;
		return 0;
	}
	function check(){
		if(typeof enemies === 'undefined' || typeof camera === 'undefined' || typeof canvas === 'undefined') return;
		if(!seen) load();
		let changed = false;
		const vw = canvas.width || window.innerWidth || 1280, vh = canvas.height || window.innerHeight || 720;
		const x0 = camera.x - 40, x1 = camera.x + vw + 40, y0 = camera.y - 40, y1 = camera.y + vh + 40;
		for(const en of enemies){
			if(!en || en.dead || en.isNecroSummon || en.necroFriendly || en.isDormant || en._arHidden) continue;
			if(en.x + en.w < x0 || en.x > x1 || en.y + en.h < y0 || en.y > y1) continue;
			const id = en.type, t = tierOf(en);
			const rec = seen[id] || (seen[id] = {});
			if(!rec[t]){ rec[t] = 1; changed = true; }
		}
		if(changed){ try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch(e){} }
	}
	function install(){
		if(typeof window.update !== 'function' || window.update._seen) return;
		const up0 = window.update;
		const w = function(){ up0.apply(this, arguments); if(++frame % 30 === 0){ try { check(); } catch(e){} } };
		w._seen = true; window.update = w; try { update = w; } catch(e){}
	}
	if(document.readyState === 'complete') setTimeout(install, 0); else addEventListener('load', () => setTimeout(install, 0));
})();
