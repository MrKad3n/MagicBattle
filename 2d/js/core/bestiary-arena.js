/*
 * BESTIARY ARENA — the bestiary's live preview. The inventory page opens this game page in an iframe with
 * ?mode=sandbox&bestiary=1&bxType=<type>&bxTier=<0-3>&bxAtk=<index>; this file turns it into a small stage:
 * every HUD hidden, the training dummies gone, you standing still as an untouchable target, and the creature
 * spawned at the chosen tier performing the chosen attack — the real one (its cast function, kit, projectiles,
 * telegraphs and effects) — every couple of seconds. With no attack chosen it fights the way it always does.
 * The page talks to it with postMessage: { bx:'set', type, tier, atk } → it answers { bx:'ready' } and { bx:'cast', atk }.
 * (The page head stops this frame from saving, playing sound or touching storage.)
 */
(function(){
	'use strict';
	if(!window.__bxArena) return;
	const q = new URLSearchParams(location.search);
	const num = (v) => (v == null || v === '' || isNaN(+v)) ? null : +v;
	const A = { type: q.get('bxType') || 'imp', tier: num(q.get('bxTier')) || 0, atk: num(q.get('bxAtk')), en: null, cd: 40, home: 0, gap: 300, ready: false, respawn: 0, f: 0 };
	window.__bxA = A;      // (for inspection)
	const KIT_BUSY = ['fireKit', 'iceKit', 'earthKit', 'forgeKit', 'wildesKit', 'lateKit', 'rosterKit'];

	function css(){
		const s = document.createElement('style');
		s.textContent = 'html.bxArena body *{visibility:hidden!important;pointer-events:none!important;animation:none!important}'
			+ 'html.bxArena canvas#game{visibility:visible!important}'
			+ 'html.bxArena,html.bxArena body{background:#07060c!important;overflow:hidden!important;cursor:default!important}';
		document.head.appendChild(s);
	}
	const post = (m) => { try { parent.postMessage(m, '*'); } catch(e){} };

	/* ---------- which attack: the bestiary lists them in kit order ---------- */
	function spellFor(type, idx){
		const t = ENEMY_TYPES[type]; if(!t || !t.spells) return null;
		const names = [];
		for(const sp of t.spells){ if(sp && sp.name && names.indexOf(sp.name) < 0) names.push(sp.name); }
		const name = names[idx]; if(name == null) return null;
		return t.spells.find(s => s.name === name) || null;
	}
	function mbMove(type, idx){
		const K = window.MiniBossKit; if(!K || !K.TYPES || !K.TYPES[type] || !K._moves) return null;
		const list = K._moves[K.TYPES[type]] || [];
		return list[idx] ? list[idx].name : null;
	}

	/* ---------- the stage ---------- */
	function groundY(){ return (typeof SANDBOX_CONFIG !== 'undefined' && SANDBOX_CONFIG.groundY) || (player.y + player.h); }
	function clearStage(){
		try { if(typeof dummies !== 'undefined') dummies.length = 0; } catch(e){}
		try { if(typeof npcs !== 'undefined') npcs.length = 0; } catch(e){}
		for(const en of enemies.splice(0)) { try { en.dead = true; } catch(e){} }
		try { if(typeof enemyProjectiles !== 'undefined') enemyProjectiles.length = 0; } catch(e){}
	}
	function spawn(){
		clearStage();
		const T = ENEMY_TYPES[A.type];
		if(!T){ A.en = null; return; }
		if((T.isBoss || T.isMiniBoss) && window.sandboxBossRoom){ try { sandboxBossRoom(); } catch(e){} }      // their kits want the one big boss room
		const big = !!(T.isBoss || T.isMiniBoss) || (T.w || 0) > 120;
		A.gap = big ? 380 + Math.min(260, (T.w || 0) * 0.6) : 300;
		const en = makeWorldEnemy({ type: A.type, x: A.home + A.gap, y: groundY(), face: -1, flyH: 130 });
		if(!en){ A.en = null; return; }
		en._worldFoe = false; en._sbSpawn = true; en.state = 'alert'; en.alertTimer = 99999; en.bossGlobalCD = 0;
		en.x = A.home + A.gap - en.w / 2; en._safeX = en.x; en._safeY = en.y;
		if(A.tier && window.EliteVariants) { try { EliteVariants.apply(en, A.tier); } catch(e){} }
		if(A.atk != null) en.spellCooldowns = (en.spellCooldowns || []).map(() => 1e9);      // only the chosen attack, cast by us
		enemies.push(en);
		if(T.isBoss && window.sandboxBossStart && A.atk == null){ try { sandboxBossStart(en); } catch(e){} }
		A.en = en; A.cd = 45;
	}
	function busy(en){
		const mb = window.MiniBossKit && MiniBossKit.owns && MiniBossKit.owns(en);
		if(mb) return !!(en._mb && (en._mb.atk || en._mb.rec > 0 || en._mb.intro > 0));      // a mini-boss keeps its own state
		if(en.attackAnimTimer > 0 || en.charging || en.stunTimer > 0) return true;
		for(const k of KIT_BUSY) if(en[k]) return true;
		return false;
	}
	function cast(){
		const en = A.en; if(!en || en.dead) return;
		if(window.MiniBossKit && MiniBossKit.owns && MiniBossKit.owns(en)){
			const name = mbMove(A.type, A.atk);
			if(name){ try { MiniBossKit.debugAttack(en, name); } catch(e){ console.error(e); } }
			post({ bx: 'cast', atk: A.atk });
			return;
		}
		const sp = spellFor(A.type, A.atk); if(!sp) return;
		const fn = (typeof CAST_FNS !== 'undefined' && CAST_FNS[sp.castFn]) || window[sp.castFn];
		if(typeof fn !== 'function') return;
		en.state = 'alert'; en.facing = Math.sign((player.x + player.w / 2) - (en.x + en.w / 2)) || -1;
		try {
			if(window.EFX && EFX.cast) EFX.cast(en, fn, sp.castFn);
			else { en._castTick = typeof _simTick !== 'undefined' ? _simTick : 0; fn(en); }
		} catch(e){ console.error(e); }
		en.attackAnimTimer = Math.max(en.attackAnimTimer || 0, typeof ATTACK_ANIM_DURATION !== 'undefined' ? ATTACK_ANIM_DURATION : 30);
		post({ bx: 'cast', atk: A.atk });
	}

	/* ---------- each frame ---------- */
	function tick(){
		A.f++;
		// you: a still, untouchable target facing the creature
		try { for(const k in keys) keys[k] = false; } catch(e){}
		if(typeof maxHealth !== 'undefined') health = maxHealth;
		if(typeof maxMana !== 'undefined' && isFinite(maxMana)) mana = maxMana;
		if(Math.abs(player.x - A.home) > 220){ player.x = A.home; player.vx = 0; }
		if(A.en && enemies.indexOf(A.en) < 0){      // some kits swap the creature for a new object of their own: follow it
			const live = enemies.find(e => e && !e.dead && e.type === A.type);
			if(live) A.en = live;
		}
		const en = A.en;
		if(en) player.facing = (en.x + en.w / 2) >= (player.x + player.w / 2) ? 1 : -1;
		if(!en || en.dead || enemies.indexOf(en) < 0){
			if(++A.respawn > 50){ A.respawn = 0; spawn(); }
		} else {
			A.respawn = 0;
			if(en.hp < en.maxHp * 0.5) en.hp = en.maxHp;      // it never dies here
			const far = Math.abs((en.x + en.w / 2) - (A.home + A.gap)) > 700 || en.y > groundY() + 400;
			if(far && !busy(en)){ en.x = A.home + A.gap - en.w / 2; en.y = groundY() - en.h; en.vx = en.vy = 0; }
			if(A.atk != null){
				for(let i = 0; i < (en.spellCooldowns || []).length; i++) en.spellCooldowns[i] = 1e9;
				if(en._gcd != null) en._gcd = 999;
				if(en._mb && !en._mb.atk) en._mb.cd = Math.max(en._mb.cd || 0, A.cd + 30);      // a mini-boss waits for our cue instead of picking its own moves
				if(A.cd > 0) A.cd--;
				else if(!busy(en)){ cast(); A.cd = 140; }
			}
		}
		// frame both of you: you on the left third, the creature to the right, the floor near the bottom
		if(typeof camera !== 'undefined' && typeof canvas !== 'undefined'){
			const cx = en ? (player.x + en.x + en.w) / 2 : player.x;
			camera.x = cx - canvas.width / 2;
			camera.y = groundY() - canvas.height * 0.8;
		}
	}

	function setup(){
		if(A.ready) return;
		if(typeof player === 'undefined' || typeof enemies === 'undefined' || typeof makeWorldEnemy !== 'function' || typeof window.update !== 'function'){ setTimeout(setup, 200); return; }
		A.ready = true;
		css();
		const ls = document.getElementById('loadScr'); if(ls) ls.remove();
		A.home = (typeof SANDBOX_CONFIG !== 'undefined' && SANDBOX_CONFIG.arenaCenter) ? SANDBOX_CONFIG.arenaCenter - 160 : player.x;
		player.x = A.home; player.y = groundY() - player.h; player.vx = player.vy = 0;
		try { if(window.MeleeMode) MeleeMode.setSlot(null); } catch(e){}
		const up0 = window.update;
		const w = function(){ up0.apply(this, arguments); try { tick(); } catch(e){ console.error(e); } };
		window.update = w; try { update = w; } catch(e){}
		spawn();
		post({ bx: 'ready', type: A.type });
	}

	addEventListener('message', function(e){
		const m = e && e.data; if(!m || m.bx !== 'set') return;
		const changed = (m.type && m.type !== A.type) || (m.tier != null && +m.tier !== A.tier);
		if(m.type) A.type = m.type;
		if(m.tier != null) A.tier = +m.tier || 0;
		const atk = m.atk == null ? null : +m.atk;
		const atkChanged = atk !== A.atk;
		A.atk = atk;
		if(!A.ready) return;
		if(changed || (atkChanged && A.atk == null)) spawn();
		else if(A.en){
			if(A.atk != null) A.en.spellCooldowns = (A.en.spellCooldowns || []).map(() => 1e9);
			A.cd = 12;
		}
	});
	if(document.readyState === 'complete') setTimeout(setup, 300); else addEventListener('load', () => setTimeout(setup, 300));
})();
