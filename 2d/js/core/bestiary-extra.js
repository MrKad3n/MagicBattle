/* =============================================================
   BESTIARY — tiers, attacks and the new art (inventory page)
   -------------------------------------------------------------
   · Every creature with new sheets shows them (fire / frost / earth regulars, the four mini-bosses, Ignaroth).
   · TIER TABS: Base · ★ Alpha · ★★ Elder · ★★★ Tyrant. A tier unlocks the first time you see it on screen
     (pages/dungeon.html records sightings in magicBattle_bestiarySeen through js/core/bestiary-seen.js).
     A locked tier shows a dark silhouette. Each tab shows that tier's art, health and what it adds.
   · ATTACKS: every attack, what it does and how to beat it (js/core/bestiary-attacks.js); click one to watch it.
   · The close-range tactic a creature uses against spells (js/enemies/anti-ranged.js) is listed with its counters.
   ============================================================= */
(function(){
	'use strict';
	if(typeof BESTIARY_ENTRIES === 'undefined') return;
	const TIER_KEY = ['base', 'alpha', 'elder', 'tyrant'];
	const TIER_NAME = ['Base', '★ Alpha', '★★ Elder', '★★★ Tyrant'];
	const TIER_COL = ['#cfd6e6', '#ffd36b', '#ffa04a', '#ff5470'];
	const SEEN_KEY = 'magicBattle_bestiarySeen';
	const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

	const FIRE = ['imp', 'flameSerpent', 'emberMage', 'magmaGolem', 'fireSprite', 'cinderBeetle', 'furnaceLeech', 'ashRevenant', 'magmaHarvester'];
	const FROST = ['frostWraith', 'iceArcher', 'snowBeast', 'cryoMage', 'glacierSentinel', 'frostMantis', 'glacierEel', 'crystalScarab', 'snowboundMimic'];
	const EARTH = ['rockGolem', 'vineCrawler', 'caveSpider', 'crystalMage', 'mudElemental'];
	const MINI = { frostboundKnight: 'knight', magmaWarden: 'warden', stormRaptor: 'raptor', elderTreant: 'treant' };
	const FLIERS = { imp: 1, fireSprite: 1, furnaceLeech: 1, frostWraith: 1, stormRaptor: 1 };

	/* the sheet for a creature at a tier: { src, cols, rows, walkRow, idleRow, tinted } */
	function sheetFor(id, tier){
		const k = TIER_KEY[tier], sfx = tier ? '-' + k : '';
		const dir = FIRE.includes(id) ? 'fire' : FROST.includes(id) ? 'frost' : EARTH.includes(id) ? 'earth' : null;
		if(dir) return { src: 'images/newEnemies/' + dir + '/' + id + sfx + '.png', cols: 8, rows: 6, walkRow: 1, own: true };
		if(MINI[id]) return { src: 'images/minibosses/' + MINI[id] + '-' + k + '.png', cols: 8, rows: 8, walkRow: 1, own: true };
		if(id === 'fireDragon') return { src: 'images/bosses/inferno-' + k + '.png', cols: 8, rows: 7, walkRow: 1, own: true };
		const info = (typeof BESTIARY_SPRITE_INFO !== 'undefined' && BESTIARY_SPRITE_INFO[id]) || {};
		const file = info.file || ((typeof BESTIARY_FILE_OVERRIDE !== 'undefined' && BESTIARY_FILE_OVERRIDE[id]) || id.replace(/([A-Z])/g, '-$1').toLowerCase()) + '-sheet.png';
		return Object.assign({ src: info.src || ('images/enemies/' + file), cols: 6, rows: 4, walkRow: 1, own: false }, info, { tinted: tier > 0 });
	}
	// the bestiary's base art now uses the new sheets too
	for(const id of FIRE.concat(FROST, EARTH)) BESTIARY_SPRITE_INFO[id] = { src: sheetFor(id, 0).src, cols: 8, rows: 6, scale: 1.15 };
	for(const id in MINI) BESTIARY_SPRITE_INFO[id] = { src: sheetFor(id, 0).src, cols: 8, rows: 8, scale: 1.35 };
	BESTIARY_SPRITE_INFO.fireDragon = { src: sheetFor('fireDragon', 0).src, cols: 8, rows: 7, scale: 1.1 };
	if(!BESTIARY_ENTRIES.some(e => e.id === 'frostboundKnight')){
		const at = BESTIARY_ENTRIES.findIndex(e => e.id === 'frostColossus');
		BESTIARY_ENTRIES.splice(at >= 0 ? at : BESTIARY_ENTRIES.length, 0, { id: 'frostboundKnight', name: 'Frostbound Knight', icon: '🗡️', hp: 9000, zone: 'Ice Dungeon', boss: true });
	}
	for(const e of BESTIARY_ENTRIES) if(e.id === 'fireDragon') e.name = 'Ignaroth, the Inferno Dragon';

	/* what each tier adds */
	function tierInfo(id, tier){
		if(!tier) return { hp: 1, lines: ['The creature as you first meet it.'] };
		if(MINI[id]) return [null,
			{ hp: 1.6, lines: ['Faster; attacks chain in twos; bigger patterns.'] },
			{ hp: 2.4, lines: ['New attacks of its own, more mobility, shorter recovery.'] },
			{ hp: 3.4, lines: ['Every attack, ultimates, a second phase under 55% health, relentless.'] }][tier];
		if(id === 'seraphel') return [null,
			{ hp: 1.8, lines: ['Aims where you are heading; his Lunge comes back; crescents fan out.', 'Judgment Lattice: rows of light columns.'] },
			{ hp: 3.2, lines: ['Holds a cut while you dodge; heavies leave burning ground.', 'Halo Prison: a closing ring with one opening.'] },
			{ hp: 5, lines: ['Heavies cut again a beat later; Severance cuts the arena low and high.', 'Six wings, a crown of blades, a blade of white fire.'] }][tier];
		return [null,
			{ hp: 4, lines: ['Bigger, faster, harder-hitting; larger and quicker attacks; splits its shots.'] },
			{ hp: 7, lines: ['Repeats each attack a moment later (Echo); a jumpable shockwave Nova.'] },
			{ hp: 11, lines: ['Enrages under half health: faster again, Nova twice as often, a ring of shards.'] }][tier];
	}

	/* ---------------- sightings ---------------- */
	function loadSeen(){ try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch(e){ return {}; } }
	function seenTier(seen, kills, id, tier){ return !!((seen[id] && seen[id][tier]) || (tier === 0 && kills[id])); }
	window.bestiaryUnlockAll = function(){
		const ids = BESTIARY_ENTRIES.map(e => e.id);
		let kills = {}; try { kills = JSON.parse(localStorage.getItem('magicBattle_bestiary') || '{}') || {}; } catch(e){}
		const seen = loadSeen();
		for(const id of ids){ kills[id] = Math.max(kills[id] || 0, 1); seen[id] = { 0: 1, 1: 1, 2: 1, 3: 1 }; }
		localStorage.setItem('magicBattle_bestiary', JSON.stringify(kills));
		localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
		if(typeof renderBestiary === 'function') renderBestiary();
	};

	/* ---------------- the list: discovered by a kill or a sighting; tier pips ---------------- */
	window.renderBestiary = function(){
		const wrap = document.getElementById('bestiaryList'); if(!wrap) return;
		wrap.innerHTML = '';
		const kills = loadBestiary(), seen = loadSeen();
		const known = (id) => !!kills[id] || !!(seen[id] && Object.keys(seen[id]).length);
		const total = BESTIARY_ENTRIES.length, found = BESTIARY_ENTRIES.filter(e => known(e.id)).length;
		let tiersSeen = 0; for(const e of BESTIARY_ENTRIES) for(let t = 1; t <= 3; t++) if(seenTier(seen, kills, e.id, t)) tiersSeen++;
		const cnt = document.getElementById('bestiaryCount');
		if(cnt) cnt.innerHTML = `(${found} / ${total} discovered · ${tiersSeen} / ${total * 3} tiers seen) <button onclick="bestiaryUnlockAll()" title="Testing aid: unlock every entry and tier" style="margin-left:8px;font-size:10px;padding:1px 7px;border-radius:5px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:var(--muted);cursor:pointer">🧪 Unlock all</button>`;
		const zones = [], zoneMap = {};
		for(const e of BESTIARY_ENTRIES){ if(!zoneMap[e.zone]){ zoneMap[e.zone] = []; zones.push(e.zone); } zoneMap[e.zone].push(e); }
		let num = 0;
		for(const zone of zones){
			const head = document.createElement('div');
			head.style.cssText = 'font-size:13px;font-weight:bold;color:var(--accent2);padding:8px 0 4px 4px;border-bottom:1px solid rgba(255,255,255,0.06);margin-top:8px;';
			head.textContent = zone; wrap.appendChild(head);
			for(const entry of zoneMap[zone]){
				num++;
				const row = document.createElement('div'), on = known(entry.id);
				row.style.cssText = `padding:8px 12px;border-radius:8px;border:1px solid ${on ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)'};background:${on ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.2)'};display:flex;align-items:center;gap:10px`;
				if(on){
					row.className = 'bestiary-row-clickable';
					const pips = [1, 2, 3].map(t => `<span title="${TIER_NAME[t]}${seenTier(seen, kills, entry.id, t) ? '' : ' — not yet seen'}" style="color:${seenTier(seen, kills, entry.id, t) ? TIER_COL[t] : 'rgba(255,255,255,.15)'};font-size:12px">★</span>`).join('');
					const atk = (window.BESTIARY_ATTACKS && BESTIARY_ATTACKS[entry.id]) ? BESTIARY_ATTACKS[entry.id].length : 0;
					row.innerHTML = `<span style="font-size:11px;color:var(--muted);min-width:24px">#${num}</span><span style="font-size:18px">${entry.icon}</span>`
						+ `<div style="flex:1"><div style="font-size:13px;font-weight:bold;color:${entry.boss ? 'var(--rarity-legendary)' : '#fff'}">${esc(entry.name)}${entry.boss ? ' ⭐' : ''}</div>`
						+ `<div style="font-size:11px;color:var(--muted)">HP: ${entry.hp.toLocaleString()} · Defeated: ${kills[entry.id] || 0}x${atk ? ' · ' + atk + ' attacks' : ''}</div></div>`
						+ `<span style="letter-spacing:1px">${pips}</span>`
						+ `<span style="font-size:11px;color:var(--accent2);padding:3px 8px;border:1px solid rgba(108,92,231,0.3);border-radius:4px;background:rgba(108,92,231,0.08)">View ›</span>`;
					row.onclick = () => openBestiaryPopup(entry);
				} else {
					row.innerHTML = `<span style="font-size:11px;color:#444;min-width:24px">#${num}</span><span style="font-size:18px;filter:brightness(0.2)">❓</span><div style="flex:1"><div style="font-size:13px;font-weight:bold;color:#444">???</div><div style="font-size:11px;color:#333">Not yet discovered</div></div>`;
				}
				wrap.appendChild(row);
			}
		}
	};

	/* ---------------- the popup: tier tabs, the attack list, the preview ---------------- */
	const V = { entry: null, tier: 0, imgs: {}, atk: null, atkT: 0, seen: {}, kills: {} };
	function css(){
		if(document.getElementById('bxCss')) return;
		const s = document.createElement('style'); s.id = 'bxCss';
		s.textContent = `
#bestiaryPopupCard{width:min(96vw,1060px)!important;height:min(92vh,660px)!important}
#bpRight{display:flex;flex-direction:column;background:#07060c}
#bxStage{position:relative;flex:1 1 58%;min-height:200px;overflow:hidden}
#bxStage canvas{position:absolute;inset:0;width:100%;height:100%}
#bxLive{position:absolute;inset:0;width:100%;height:100%;border:0;z-index:1;background:#07060c;opacity:0;transition:opacity .25s}
#bxLive.on{opacity:1}
#bxLiveNote{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);z-index:3;font-size:12px;color:#cfd3ef;background:rgba(10,8,18,.8);border:1px solid rgba(255,255,255,.15);border-radius:999px;padding:5px 12px;pointer-events:none}
#bxLiveBadge{position:absolute;right:10px;top:42px;z-index:3;font-size:10.5px;font-weight:bold;letter-spacing:.5px;color:#ff6b6b;background:rgba(10,8,18,.8);border:1px solid rgba(255,107,107,.45);border-radius:999px;padding:3px 9px;pointer-events:none}
#bxLiveName{position:absolute;left:50%;top:44px;transform:translateX(-50%);z-index:3;font-size:13px;font-weight:bold;color:#fff;text-shadow:0 1px 3px #000;pointer-events:none;white-space:nowrap}
#bxTabs{position:absolute;top:8px;left:8px;right:8px;display:flex;gap:6px;z-index:2;flex-wrap:wrap}
.bx-tab{padding:4px 11px;border-radius:999px;font-size:11.5px;font-weight:bold;border:1px solid rgba(255,255,255,.18);background:rgba(10,8,18,.78);color:#cfd3ef;cursor:pointer;backdrop-filter:blur(3px)}
.bx-tab.on{background:rgba(255,255,255,.14)}
.bx-tab.locked{color:rgba(255,255,255,.3);cursor:default}
#bxTierInfo{position:absolute;left:10px;right:10px;bottom:8px;font-size:11.5px;color:#e8e2ff;background:rgba(10,8,18,.75);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:6px 9px;z-index:2;line-height:1.45;pointer-events:none}
#bxAttacks{flex:1 1 42%;overflow-y:auto;border-top:1px solid rgba(255,255,255,.08);padding:8px 10px;display:flex;flex-direction:column;gap:5px;background:#100e1b}
.bx-atk{display:flex;gap:9px;align-items:flex-start;padding:6px 9px;border-radius:8px;border:1px solid rgba(255,255,255,.07);background:rgba(255,255,255,.03);cursor:pointer;transition:background .12s,border-color .12s}
.bx-atk:hover{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.18)}
.bx-atk.on{border-color:#9fe6ff;background:rgba(159,230,255,.08)}
.bx-atk .ic{width:26px;height:26px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0}
.bx-atk b{font-size:12.5px;color:#fff}
.bx-atk .d{font-size:11.5px;color:#c4c8e6;line-height:1.4}
.bx-atk .c{font-size:11px;color:#9fe6ff;margin-top:2px}
.bx-tac{padding:7px 9px;border-radius:8px;border:1px dashed rgba(255,214,140,.35);background:rgba(255,214,140,.06);font-size:11.5px;color:#ffe6b0;line-height:1.45}`;
		document.head.appendChild(s);
	}
	const KIND = { melee: ['⚔️', '#ff8a6a'], move: ['💨', '#9fe6ff'], ambush: ['🕳️', '#c8a868'], guard: ['🛡️', '#9fb8ff'], trick: ['🎭', '#d8a8ff'], zone: ['☢️', '#ffd36b'], slam: ['💥', '#ffa04a'], ranged: ['🎯', '#7fe3a8'] };
	function loadImg(src){ if(!V.imgs[src]){ const im = new Image(); im._failed = false; im.onerror = () => { im._failed = true; }; im.src = src; V.imgs[src] = im; } return V.imgs[src]; }

	const open0 = window.openBestiaryPopup;
	window.openBestiaryPopup = function(entry){
		open0(entry);
		css();
		V.entry = entry; V.atk = null; V.seen = loadSeen(); V.kills = loadBestiary();
		V.tier = 0;
		const right = document.getElementById('bpRight'), canvas = document.getElementById('bpCanvas');
		let stage = document.getElementById('bxStage');
		if(!stage){
			stage = document.createElement('div'); stage.id = 'bxStage';
			right.insertBefore(stage, right.firstChild); stage.appendChild(canvas);
			stage.insertAdjacentHTML('beforeend', '<div id="bxTabs"></div><div id="bxTierInfo"></div>');
			const label = document.getElementById('bpZoneLabel'); if(label) stage.appendChild(label);
			const list = document.createElement('div'); list.id = 'bxAttacks'; right.appendChild(list);
		}
		renderTabs(); renderAttacks();
		// size the canvas to the stage once the layout settles
		setTimeout(() => { canvas.width = stage.offsetWidth || 480; canvas.height = stage.offsetHeight || 300; }, 0);
		for(let t = 0; t < 4; t++) loadImg(sheetFor(entry.id, t).src);
	};
	function renderTabs(){
		const e = V.entry, tabs = document.getElementById('bxTabs'); if(!tabs) return;
		tabs.innerHTML = '';
		for(let t = 0; t < 4; t++){
			const ok = seenTier(V.seen, V.kills, e.id, t) || t === 0;
			const b = document.createElement('button');
			b.className = 'bx-tab' + (V.tier === t ? ' on' : '') + (ok ? '' : ' locked');
			b.style.borderColor = ok ? TIER_COL[t] + '99' : '';
			if(V.tier === t && ok) b.style.boxShadow = '0 0 0 1px ' + TIER_COL[t] + ' inset';
			b.innerHTML = ok ? `<span style="color:${TIER_COL[t]}">${TIER_NAME[t]}</span>` : '🔒 ???';
			b.title = ok ? TIER_NAME[t] : 'Not yet seen — this tier unlocks the first time you see one';
			if(ok) b.onclick = () => { V.tier = t; renderTabs(); live(); };
			tabs.appendChild(b);
		}
		const info = document.getElementById('bxTierInfo');
		const ti = tierInfo(e.id, V.tier);
		const hp = Math.round(e.hp * (ti.hp || 1));
		const unlocked = seenTier(V.seen, V.kills, e.id, V.tier) || V.tier === 0;
		const lvLine = window.EnemyLevel && !e.boss ? '<br><span style="color:#ffb36b">Level scaling:</span> ' + [1, 10, 50, 100].map(l => 'Lv ' + l + ' ❤ ' + Math.round(hp * EnemyLevel.hp(l)).toLocaleString()).join(' · ') + ' <span style="opacity:.7">(Lv 10 = base; Survival: level = wave)</span>' : '';
		info.innerHTML = `<b style="color:${TIER_COL[V.tier]}">${TIER_NAME[V.tier]}</b> · ❤️ ${hp.toLocaleString()} HP${ti.hp !== 1 ? ' (×' + ti.hp + ')' : ''}` + lvLine + `<br>` + (unlocked ? ti.lines.map(esc).join('<br>') : 'Not yet seen.');
		const hpChip = document.getElementById('bpHPChip'); if(hpChip) hpChip.textContent = '❤️ ' + hp.toLocaleString() + ' HP';
	}
	function renderAttacks(){
		const list = document.getElementById('bxAttacks'); if(!list) return;
		const e = V.entry, atks = (window.BESTIARY_ATTACKS && BESTIARY_ATTACKS[e.id]) || [];
		list.innerHTML = '<div class="bp-section-lbl" style="margin:0 0 2px">⚔️ Attacks <span style="color:var(--muted);text-transform:none;font-weight:normal">— click one to watch it live</span></div>';
		const tac = window.AntiRanged ? null : null;
		const tacKind = TACTIC_OF[e.id];
		if(tacKind){
			const T = TACTIC_TEXT[tacKind];
			list.insertAdjacentHTML('beforeend', `<div class="bx-tac"><b>vs. spells — ${T[0]}:</b> ${esc(T[1])}<br><span style="color:#9fe6ff">Beat it with: ${esc(T[2])}</span></div>`);
		}
		if(!atks.length){ list.insertAdjacentHTML('beforeend', '<div style="font-size:12px;color:#777;font-style:italic">No attacks recorded.</div>'); return; }
		atks.forEach((a, i) => {
			const k = KIND[a.k] || KIND.melee;
			const row = document.createElement('div'); row.className = 'bx-atk' + (V.atk === i ? ' on' : '');
			row.innerHTML = `<span class="ic" style="background:${k[1]}22;border:1px solid ${k[1]}66">${k[0]}</span><div style="flex:1"><b>${esc(a.n)}</b><div class="d">${esc(a.d)}</div><div class="c">↳ ${esc(a.c)}</div></div>`;
			row.onclick = () => { V.atk = i; V.atkT = 0; renderAttacks(); live(true); };
			list.appendChild(row);
		});
	}
	// the close-range tactics (mirrors js/enemies/anti-ranged.js, which is not loaded on this page)
	const TACTIC_OF = { glacierSentinel: 'wall', rockGolem: 'wall', magmaGolem: 'wall', ironSentinel: 'wall', tombGuardian: 'wall', barkbackBeetle: 'wall',
		cinderBeetle: 'shield', crystalScarab: 'shield', glowBeetle: 'shield', slagBrute: 'shield', abyssalGuardian: 'shield',
		flameSerpent: 'burrow', vineCrawler: 'burrow', darkVineCrawler: 'burrow', desertSerpent: 'burrow', depthSerpent: 'burrow', glacierEel: 'burrow', rootParasite: 'burrow', mudElemental: 'burrow',
		thornWolf: 'dodge', darkThornWolf: 'dodge', flameSalamander: 'dodge', jungleChameleon: 'dodge', snowboundMimic: 'dodge',
		caveSpider: 'leap', snowBeast: 'leap', magmaImp: 'leap', magmaHarvester: 'leap', ashRevenant: 'deflect', mummyWarrior: 'deflect', frostMantis: 'deflect' };
	const TACTIC_TEXT = {
		wall: ['Wall', 'Raises a barrier in front of itself and pushes forward behind it; the barrier eats your spells until it breaks.', 'piercing or over-compressed spells, spells dropping from above, area blasts and zones, or a blade (melee tears walls down 3× faster)'],
		shield: ['Shield', 'Turns to face you behind a guard: spells hitting its front do a fifth of their damage.', 'hits from behind or above, area blasts, piercing spells, or a melee heavy (breaks the guard and stuns it)'],
		burrow: ['Burrow', 'Dives underground and tunnels at you (a mound shows where), then erupts under you.', 'area blasts and zones (×1.5 underground), stepping off the mound\'s line, and punishing it as it surfaces'],
		dodge: ['Dodge', 'Sidesteps a spell it sees coming with a quick lunge toward you.', 'homing spells, area blasts, zones, casting up close, or melee'],
		leap: ['Leap', 'Jumps over a spell in an arc toward you.', 'hitting it in the air (+50% while airborne), area blasts, or melee as it lands'],
		deflect: ['Deflect', 'Bats your spells aside.', 'strong spells (too much energy to swat), piercing spells, hits from behind, or melee'],
	};

	/* ---------------- the live arena: the real game in a frame, the creature doing the real attack ---------------- */
	const L = { frame: null, ready: false, note: null };
	function live(start){
		const stage = document.getElementById('bxStage'); if(!stage || !V.entry) return;
		const msg = { bx: 'set', type: V.entry.id, tier: V.tier, atk: V.atk };
		if(!L.frame){
			if(!start) return;      // the arena opens on the first attack you pick
			L.ready = false;
			const f = document.createElement('iframe');
			f.id = 'bxLive'; f.title = 'Live preview';
			f.setAttribute('tabindex', '-1');
			f.src = 'pages/dungeon.html?mode=sandbox&bestiary=1&bxType=' + encodeURIComponent(V.entry.id) + '&bxTier=' + V.tier + '&bxAtk=' + (V.atk == null ? '' : V.atk);
			stage.appendChild(f); L.frame = f;
			stage.insertAdjacentHTML('beforeend', '<div id="bxLiveNote">Loading the live arena…</div>');
			L.note = document.getElementById('bxLiveNote');
		} else if(L.ready){
			try { L.frame.contentWindow.postMessage(msg, '*'); } catch(e){}
		}
		const atks = (window.BESTIARY_ATTACKS && BESTIARY_ATTACKS[V.entry.id]) || [];
		let nm = document.getElementById('bxLiveName');
		if(!nm){ stage.insertAdjacentHTML('beforeend', '<div id="bxLiveName"></div><div id="bxLiveBadge">● LIVE</div>'); nm = document.getElementById('bxLiveName'); }
		nm.textContent = V.atk != null && atks[V.atk] ? atks[V.atk].n : '';
		document.getElementById('bxLiveBadge').style.display = L.ready ? '' : 'none';
	}
	addEventListener('message', function(e){
		const m = e && e.data; if(!m || !L.frame || e.source !== L.frame.contentWindow) return;
		if(m.bx === 'ready'){
			L.ready = true; L.frame.classList.add('on');
			if(L.note){ L.note.remove(); L.note = null; }
			const b = document.getElementById('bxLiveBadge'); if(b) b.style.display = '';
			try { L.frame.contentWindow.postMessage({ bx: 'set', type: V.entry.id, tier: V.tier, atk: V.atk }, '*'); } catch(err){}
		}
	});
	function closeLive(){
		if(L.frame){ try { L.frame.src = 'about:blank'; } catch(e){} L.frame.remove(); }
		L.frame = null; L.ready = false;
		for(const id of ['bxLiveNote', 'bxLiveName', 'bxLiveBadge']){ const el = document.getElementById(id); if(el) el.remove(); }
	}
	const close0 = window.closeBestiaryPopup;
	if(typeof close0 === 'function') window.closeBestiaryPopup = function(){ closeLive(); return close0.apply(this, arguments); };

	/* ---------------- the preview ---------------- */
	window._drawBestiaryCanvas = function(entry, info){
		const canvas = document.getElementById('bpCanvas'); if(!canvas) return;
		const stage = document.getElementById('bxStage');
		if(stage && (canvas.width !== stage.offsetWidth || canvas.height !== stage.offsetHeight) && stage.offsetWidth > 0){ canvas.width = stage.offsetWidth; canvas.height = stage.offsetHeight; }
		const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
		const theme = BESTIARY_ZONE_THEMES[entry.zone] || BESTIARY_ZONE_THEMES['???'];
		const floorY = H - 42;
		const g = ctx.createLinearGradient(0, 0, 0, floorY); g.addColorStop(0, theme.sky1); g.addColorStop(1, theme.sky2);
		ctx.fillStyle = g; ctx.fillRect(0, 0, W, floorY);
		if(typeof _drawZoneDecor === 'function') _drawZoneDecor(ctx, W, H, floorY, theme, _bafFrame);
		ctx.fillStyle = theme.floor; ctx.fillRect(0, floorY, W, H - floorY); ctx.fillStyle = theme.edge; ctx.fillRect(0, floorY, W, 3);
		_bafFrame++;
		const tier = V.tier, sh = sheetFor(entry.id, tier), base = sheetFor(entry.id, 0);
		let img = loadImg(sh.src), S = sh;
		if(img._failed || !img.naturalWidth){ img = loadImg(base.src); S = base; }
		const locked = !(seenTier(V.seen, V.kills, entry.id, tier) || tier === 0);
		if(!img.naturalWidth){
			if(img._failed){ ctx.font = Math.min(W, H) * 0.28 + 'px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(entry.icon, W / 2, floorY); }
			return;
		}
		const cols = S.cols || 6, rows = S.rows || 4, fW = img.naturalWidth / cols, fH = img.naturalHeight / rows;
		const sizeK = tier ? 1 + 0.08 * tier : 1;
		const targetH = (entry.boss ? H * 0.62 : H * 0.5) * sizeK;
		const sc = targetH / fH * ((S.scale || 1) / (S.own ? 1.15 : 1));
		const dW = fW * sc, dH = fH * sc;
		const fly = FLIERS[entry.id];
		const atks = (window.BESTIARY_ATTACKS && BESTIARY_ATTACKS[entry.id]) || [];
		let row = S.walkRow != null ? S.walkRow : 1, col, x, dir = 1;
		const n = S.own ? cols : Math.max(1, (S.walkFrames || cols) - (S.startCol || 0));
		if(V.atk != null && atks[V.atk]){
			// play the attack: stand in the middle, run its row once (twice for short loops), then walk again
			V.atkT++;
			row = Math.min(rows - 1, atks[V.atk].r != null ? atks[V.atk].r : 2);
			const f = Math.floor(V.atkT / 7);
			col = Math.min(n - 1, f % n);
			x = W * 0.5 - dW * 0.5; dir = 1;
			if(f >= n * 2 && !L.frame){ V.atk = null; renderAttacks(); }
		} else {
			if(_bafFrame % 8 === 0) _bafAnimF++;
			col = (S.startCol || 0) + (_bafAnimF % n);
			const speed = entry.boss ? 0.9 : 1.3;
			_bafPx += speed * _bafDir;
			if(_bafPx > W - dW - 20) _bafDir = -1;
			if(_bafPx < 20) _bafDir = 1;
			x = _bafPx; dir = _bafDir;
		}
		const y = fly ? floorY - dH - 20 + Math.sin(_bafFrame * 0.05) * 6 : floorY - dH + 2;
		// a tier glows in its colour (and sheets without tier art are tinted toward it)
		if(tier && !locked){
			ctx.save(); ctx.globalCompositeOperation = 'lighter';
			const gg = ctx.createRadialGradient(x + dW / 2, y + dH * 0.55, 6, x + dW / 2, y + dH * 0.55, Math.max(dW, dH) * 0.6);
			gg.addColorStop(0, TIER_COL[tier] + '55'); gg.addColorStop(1, TIER_COL[tier] + '00');
			ctx.fillStyle = gg; ctx.fillRect(x - dW * 0.2, y - dH * 0.1, dW * 1.4, dH * 1.2); ctx.restore();
		}
		ctx.save();
		if(locked) ctx.filter = 'brightness(0) opacity(0.85)';
		else if(sh.tinted || (S === base && tier)) ctx.filter = ['', 'sepia(0.35) saturate(1.5) brightness(1.1)', 'sepia(0.5) saturate(1.3) hue-rotate(-15deg) brightness(0.95)', 'saturate(1.6) contrast(1.15) hue-rotate(-30deg) brightness(0.8)'][tier];
		if(dir === -1){ ctx.translate(x + dW, y); ctx.scale(-1, 1); ctx.drawImage(img, col * fW, row * fH, fW, fH, 0, 0, dW, dH); }
		else ctx.drawImage(img, col * fW, row * fH, fW, fH, x, y, dW, dH);
		ctx.restore();
		ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x + dW * 0.5, floorY + 4, dW * 0.36, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
		if(locked){ ctx.save(); ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText('??? — not yet seen', W / 2, H * 0.22); ctx.restore(); }
		if(V.atk != null && atks[V.atk]){ ctx.save(); ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(atks[V.atk].n, W / 2, 62); ctx.fillStyle = '#fff'; ctx.fillText(atks[V.atk].n, W / 2, 62); ctx.restore(); }
	};
})();
