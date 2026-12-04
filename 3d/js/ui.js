// HUD and the sandbox panels: health / energy, the 10-slot hotbar (shared with the 2D save), the boss bar,
// the spawn menu (enemies, boss, versions, counts, passive / training HP, clear) and the controls sheet.
import { G, ME, rand, TAU } from './core.js';
import { TYPES, TIERS, spawn, clearEnemies, STATUES, spawnStatue } from './enemies.js';

const $ = (id) => document.getElementById(id);
const TECH_COL = { thermal: '#ff8a3d', kinetic: '#ffe08a', light: '#fff6c8', gravity: '#b08cff', spatial: '#7fd6ff', antimagic: '#8a8f99', infinity: '#ffffff', construction: '#d9b08a' };

export class UI {
	constructor(){
		this.sel = 0; this.boss = null; this.toastT = 0;
		this.buildHelp(); this.buildSpawn();
		$('btnSpawn').onclick = () => this.toggle('spawn');
		$('btnHelp').onclick = () => this.toggle('help');
		$('btnForge').onclick = () => G.magic.openForge(this.sel);
		$('btnRespawn').onclick = () => G.player.respawn();
		for(const id of ['spawn', 'help', 'topRight', 'hotbar']) ['mousedown', 'mouseup', 'wheel', 'contextmenu'].forEach(ev => $(id).addEventListener(ev, e => e.stopPropagation()));
	}
	toggle(id){ const el = $(id), other = $(id === 'spawn' ? 'help' : 'spawn'); other.classList.add('hidden'); el.classList.toggle('hidden'); }
	closePanels(){ $('spawn').classList.add('hidden'); $('help').classList.add('hidden'); }
	toast(msg){ const t = $('toast'); t.textContent = msg; t.classList.add('show'); this.toastT = 1.8; }
	showDead(on){ $('dead').classList.toggle('hidden', !on); }
	setBoss(b){ this.boss = b; $('bossBar').classList.toggle('hidden', !b); if(b) $('bossName').textContent = b.name + (b.tier.tint ? '  ' + b.tier.name : ''); }

	/* ---------------------------------------------------------------- hotbar */
	slotInfo(s){
		if(!s) return { name: 'Empty', kind: '', col: null };
		if(ME.isWeaponSlot(s)){ const w = window.MELEE_WEAPONS.weapons[s.weaponId]; return { name: w ? w.name : s.weaponId, kind: '⚔', col: w ? w.fxColor : '#fff' }; }
		let col = '#9fe6ff';
		for(const id in s.nodes){ const n = s.nodes[id]; if(n.type === 'technique' && n.params && TECH_COL[n.params.technique]){ col = TECH_COL[n.params.technique]; if(n.params.technique === 'thermal' && n.params.power < 0) col = '#9fd8ff'; } }
		return { name: s.name || 'Spell', kind: '✦', col };
	}
	renderHotbar(){
		const hb = $('hotbar'); hb.innerHTML = ''; this.slotEls = [];
		G.magic.slots.forEach((s, i) => {
			const inf = this.slotInfo(s), el = document.createElement('div');
			el.className = 'slot' + (i === this.sel ? ' sel' : '') + (s ? '' : ' empty');
			el.innerHTML = '<div class="cd"></div><div class="key">' + (i === 9 ? '0' : i + 1) + '</div><div class="kind">' + inf.kind + '</div>' + (inf.col ? '<div class="dot" style="color:' + inf.col + '"></div>' : '') + '<div class="name"></div>';
			el.querySelector('.name').textContent = inf.name;
			el.title = inf.name + (s && !ME.isWeaponSlot(s) ? ' — click to select, F to edit in the Rune Forge' : '');
			el.onclick = () => this.select(i);
			el.ondblclick = () => G.magic.openForge(i);
			hb.appendChild(el); this.slotEls.push(el);
		});
	}
	select(i){
		this.sel = i;
		const s = G.magic.slots[i];
		if(s && ME.isWeaponSlot(s) && G.player.weaponId !== s.weaponId) G.player.setWeapon(s.weaponId);
		if(this.slotEls) this.slotEls.forEach((el, k) => el.classList.toggle('sel', k === i));
	}
	selected(){ return G.magic.slots[this.sel]; }

	/* ---------------------------------------------------------------- panels */
	buildHelp(){
		const rows = [
			['W A S D', 'Move'], ['Space', 'Jump'], ['Shift', 'Dash (you cannot be hit; a late dash is a perfect dodge)'],
			['1 – 9, 0', 'Pick a slot (spell or weapon)'], ['Left click', 'Cast the picked spell at the cursor · or attack with the picked weapon'], ['Your keybinds', 'Slot keybinds set in the 2D game\u2019s Settings cast here too'],
			['J', 'Weapon attack — tap ×3 for the combo, keep holding for the heavy'], ['E', 'Launcher (in the air: rising attack)'], ['C', 'Low sweep (in the air: plunge)'],
			['R', 'Weapon special'], ['Q', 'Guard — the first instant is a parry'], ['Dash + J', 'Dash attack'],
			['T', 'Trigger key (for “wait until” runes)'], ['O', 'End all your spells'],
			['F', 'Rune Forge: edit the picked slot (the rune tree)'], ['Tab', 'Spawn menu'], ['H', 'This sheet'],
			['← →  ↑ ↓', 'Turn and tilt the camera'], ['Right drag', 'Turn the camera'], ['Wheel', 'Zoom'],
			['Aim up', 'Tilt the camera down low and point at the sky: the spell flies into the air (gold ring). Pointing at a flying foe aims at it.']
		];
		$('help').innerHTML = '<h3>Controls</h3><table>' + rows.map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</table>'
			+ '<p style="color:#b9a898;margin:10px 0 0">Spells are the same rune trees as the 2D game and are saved to the same slots. They fly along the ground plane and rise to meet flying foes.</p>';
	}
	buildSpawn(){
		const el = $('spawn'), o = G.opts;
		const btn = (label, cls, fn) => { const b = document.createElement('button'); b.textContent = label; if(cls) b.className = cls; b.onclick = () => fn(b); return b; };
		const row = (label) => { const r = document.createElement('div'); r.className = 'row'; const l = document.createElement('div'); l.className = 'lbl'; l.textContent = label; r.appendChild(l); el.appendChild(r); return r; };
		el.innerHTML = '<h3>Sandbox — Fire Dungeon</h3>';
		const group = (r, items, get, set) => { const bs = items.map(([label, val]) => btn(label, get() === val ? 'on' : '', () => { set(val); bs.forEach((b, i) => b.classList.toggle('on', items[i][1] === val)); })); bs.forEach(b => r.appendChild(b)); };

		const rb = row('Boss');
		rb.appendChild(btn('🐉 Ignaroth, the Inferno Dragon', 'boss', () => this.spawnMany('fireDragon', 1)));
		const re = row('Enemies');
		for(const id of ['imp', 'flameSerpent', 'emberMage', 'magmaGolem', 'fireSprite', 'dummy']) re.appendChild(btn(TYPES[id].name, '', () => this.spawnMany(id, id === 'dummy' ? 1 : o.count)));
		re.appendChild(btn('Fire pack', '', () => { ['imp', 'imp', 'flameSerpent', 'emberMage', 'fireSprite', 'magmaGolem'].forEach(id => this.spawnMany(id, 1)); }));
		// every other enemy in the game: a model on a stand (no 3D behaviour yet)
		const ro = row('All other enemies — models only, they stand idle');
		const pick = document.createElement('select');
		const groups = [['Enemies', r => !r.boss && !r.mini], ['Mini-bosses', r => r.mini], ['Bosses', r => r.boss]];
		for(const [label, f] of groups){ const og = document.createElement('optgroup'); og.label = label; for(const r of STATUES.filter(f).sort((a, b) => a.name.localeCompare(b.name))){ const op = document.createElement('option'); op.value = r.id; op.textContent = r.name; og.appendChild(op); } pick.appendChild(og); }
		ro.appendChild(pick);
		ro.appendChild(btn('Place', '', () => { const P = G.player, a = P.yaw + rand(-0.5, 0.5); spawnStatue(pick.value, P.pos.x + Math.sin(a) * 7, P.pos.z + Math.cos(a) * 7, { tier: o.tier, hpMode: o.hpMode }); pick.blur(); }));
		ro.appendChild(btn('Place all', '', () => { const P = G.player, n = STATUES.length; STATUES.forEach((r, i) => { const a = i / n * TAU, d = 16 + (i % 3) * 7; spawnStatue(r.id, P.pos.x + Math.sin(a) * d, P.pos.z + Math.cos(a) * d, { tier: o.tier, hpMode: o.hpMode }); }); }));
		group(row('Version'), TIERS.map((t, i) => [t.name, i]), () => o.tier, v => { o.tier = v; });
		group(row('Count'), [['1', 1], ['3', 3], ['5', 5]], () => o.count, v => { o.count = v; });
		group(row('Health'), [['Normal', 1], ['×10', 10], ['∞ Training', 1e9]], () => o.hpMode, v => { o.hpMode = v; });
		const rt = row('Options');
		const tog = (label, key) => rt.appendChild(btn(label, o[key] ? 'on' : '', (b) => { o[key] = !o[key]; b.classList.toggle('on', o[key]); }));
		tog('Passive enemies', 'passive'); tog('Infinite energy', 'infiniteMana'); tog('Cannot be hurt', 'god');
		const rw = row('Weapon (for the picked weapon slot, or slot 1)');
		const sel = document.createElement('select');
		for(const id of window.MELEE_WEAPONS.order){ const op = document.createElement('option'); op.value = id; op.textContent = window.MELEE_WEAPONS.weapons[id].name; sel.appendChild(op); }
		sel.onchange = () => { const cur = this.selected(); const i = cur && ME.isWeaponSlot(cur) ? this.sel : G.magic.slots.findIndex(s => s && ME.isWeaponSlot(s)); const w = window.MELEE_WEAPONS.weapons[sel.value]; if(i >= 0){ G.magic.saveSlot(i, ME.makeWeaponSlot(sel.value, w.name)); this.renderHotbar(); } G.player.setWeapon(sel.value); sel.blur(); };
		rw.appendChild(sel); this.weaponSel = sel;
		const rc = row('');
		rc.appendChild(btn('Clear enemies', 'danger', () => clearEnemies()));
		rc.appendChild(btn('Heal me', '', () => { const P = G.player; if(P.dead) P.respawn(); P.hp = P.maxHp; }));
		rc.appendChild(btn('Reset 3D spell slots', '', () => { if(confirm('Replace the 3D sandbox slots with the default technique spells? (Slots loaded from your 2D save are not touched unless you edit them.)')){ localStorage.removeItem('magicBattle_3dSlots'); location.reload(); } }));
	}
	spawnMany(id, n){
		const P = G.player, o = G.opts, boss = !!TYPES[id].boss;
		if(boss && G.enemies.some(e => e.def.boss && !e.dead)){ this.toast('Ignaroth is already here'); return; }
		for(let i = 0; i < n; i++){
			const a = P.yaw + rand(-0.9, 0.9), d = boss ? 20 : rand(8, 13);
			const e = spawn(id, P.pos.x + Math.sin(a) * d, P.pos.z + Math.cos(a) * d, { tier: o.tier, passive: o.passive, hpMode: id === 'dummy' ? 1e9 : o.hpMode });
			if(e && e.def.boss) this.toast(e.name);
		}
	}

	update(dt){
		const P = G.player;
		$('hpFill').style.width = (100 * P.hp / P.maxHp) + '%'; $('hpText').textContent = Math.ceil(P.hp) + ' / ' + P.maxHp;
		$('manaFill').style.width = (100 * P.mana / P.maxMana) + '%'; $('manaText').textContent = G.opts.infiniteMana ? '∞ energy' : Math.floor(P.mana) + ' / ' + P.maxMana;
		if(this.boss){ $('bossFill').style.width = (100 * Math.max(0, this.boss.hp) / this.boss.maxHp) + '%'; $('bossFill').style.filter = this.boss.vulnerable > 0 ? 'brightness(1.8)' : ''; }
		if(this.toastT > 0){ this.toastT -= dt; if(this.toastT <= 0) $('toast').classList.remove('show'); }
		if(this.slotEls){ const m = G.magic; for(let i = 0; i < 10; i++){ const k = m.cd[i] > 0 ? m.cd[i] / m.cdMax[i] : 0; this.slotEls[i].firstChild.style.height = (k * 100) + '%'; } }
	}
}
