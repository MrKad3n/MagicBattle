/* =============================================================
   SPELL LIBRARY  (window.SpellLibrary) — inventory page
   -------------------------------------------------------------
   One global library of every rune spell you own; loadouts are just slots you drag library spells into.

   Data (inside the save, so it syncs to the cloud with everything else):
     STATE.library = { v, spells: [entry], tags: [{ name, color }], view }
     entry         = { id, def, tags: [names], color, fav, created, updated, history: [{ t, def }] }
   Slots keep a full copy of the spell (the game reads slots, never the library) plus `libId`, the entry it is
   LINKED to: editing a library spell rewrites every slot that links to it, in every loadout.

   Nothing is ever lost:
     · on load every spell in every slot / loadout is adopted into the library (identical spells are merged)
     · a slot copy that drifted from its entry becomes an entry of its own, never overwritten
     · every edit keeps the previous version (Versions → restore); deleting a spell or a loadout can be undone
     · a scroll / imported code / a spell rebuilt in the forge from scratch becomes a NEW entry, not a replacement

   Codes:  MR1: one spell (the Rune Forge's code)  ·  MRB1: a bundle of spells  ·  MRL1: a whole loadout
   ============================================================= */
(function(root){
	'use strict';
	const ME = () => root.MagicEngine;
	const ST = () => (typeof STATE !== 'undefined' ? STATE : null);
	const clone = (o) => JSON.parse(JSON.stringify(o));
	const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
	const now = () => Date.now();
	const SLOTS = 5, ULT = -1, HISTORY = 8;      // the innate loadout has 5 slots (docs/item-rework.md §2)
	const isMagic = (d) => !!(d && ME() && ME().isMagicSpell(d));
	const LABELS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa', '#f783ac', '#ced4da'];
	const TECH_NAMES = { thermal: 'Thermal', kinetic: 'Kinetic', light: 'Light', gravity: 'Gravity', spatial: 'Spatial', antimagic: 'Anti-Magic', infinity: 'Infinity', construction: 'Construction', transmutation: 'Transmutation' };

	/* ================================================================ data */
	function lib(){
		const S = ST(); if(!S) return null;
		if(!S.library || !Array.isArray(S.library.spells)) S.library = { v: 1, spells: [], tags: [], view: { sort: 'recent' } };
		if(!Array.isArray(S.library.tags)) S.library.tags = [];
		if(!S.library.view) S.library.view = { sort: 'recent' };
		return S.library;
	}
	const byId = (id) => { const L = lib(); return L ? L.spells.find(e => e.id === id) || null : null; };
	const newId = () => 'ls_' + now().toString(36) + Math.random().toString(36).slice(2, 7);
	function bare(def){ const d = clone(def); delete d.libId; delete d.isUltimate; return d; }
	/* two spells are the same spell when they match with every rune's defaults filled in and keys in order
	   (the engine fills defaults into slot spells as it checks them, which must not make them "different") */
	function canon(v){
		if(Array.isArray(v)) return v.map(canon);
		if(v && typeof v === 'object'){ const o = {}; for(const k of Object.keys(v).sort()) o[k] = canon(v[k]); return o; }
		return v;
	}
	function keyOf(def){
		const d = bare(def), M = ME();
		if(d.nodes) for(const id in d.nodes){ const n = d.nodes[id]; if(n && n.type && M.Runes[n.type]){ try { n.params = Object.assign(M.paramDefaults(n.type), n.params || {}); } catch(e){} } }
		delete d.phases; delete d.v;
		return JSON.stringify(canon(d));
	}
	/* every slot array in the save: the working slots, the transformation slots, each loadout */
	function slotArrays(){
		const S = ST(), out = [];
		if(!S) return out;
		if(Array.isArray(S.spells)) out.push({ arr: S.spells, where: 'cur' });
		if(Array.isArray(S.transformSpells)) out.push({ arr: S.transformSpells, where: 'trans' });
		(S.loadouts || []).forEach((ld, i) => { if(ld && Array.isArray(ld.spells)) out.push({ arr: ld.spells, where: i }); });
		return out;
	}
	function slotCopy(entry, slot){ const d = clone(entry.def); d.libId = entry.id; if(slot === ULT) d.isUltimate = true; else delete d.isUltimate; return d; }
	function addEntry(def, extra){
		const L = lib(); const e = Object.assign({ id: newId(), def: bare(def), tags: [], color: null, fav: false, created: now(), updated: now(), history: [] }, extra || {});
		L.spells.push(e); return e;
	}
	/* the library entry for a spell: its own (when it still matches), an identical one, or a new one */
	function link(def, adopt){
		const key = keyOf(def);
		const own = def.libId && byId(def.libId);
		if(own && keyOf(own.def) === key) return own;
		const same = lib().spells.find(e => keyOf(e.def) === key);
		if(same) return same;
		if(own){
			// a slot copy that drifted from its entry: the first one seen during adoption becomes the entry's new
			// version (the old one is kept in Versions); any other different copy becomes a variant of its own
			if(adopt && !adopt.has(own.id)){ adopt.add(own.id); updateEntry(own, def, true); return own; }
			const d = bare(def); if(!/\(variant\)$/.test(d.name || '')) d.name = String(d.name || 'Spell').slice(0, 22) + ' (variant)';
			return addEntry(d, { tags: own.tags.slice(), color: own.color });
		}
		return addEntry(def);
	}
	/* write an entry's current spell into every slot linked to it */
	function syncLinked(id){
		const e = byId(id); if(!e) return;
		for(const { arr } of slotArrays()) for(let i = 0; i < arr.length; i++){ const sp = arr[i]; if(sp && sp.libId === id && isMagic(sp)) arr[i] = slotCopy(e, i); }
	}
	function uses(id){
		const S = ST(); let n = 0; const names = [];
		(S.loadouts || []).forEach(ld => { if(ld && Array.isArray(ld.spells) && ld.spells.some(sp => sp && sp.libId === id)){ n++; names.push(ld.name); } });
		return { n, names };
	}
	function updateEntry(e, def, noSync){
		const d = bare(def);
		if(keyOf(e.def) === keyOf(d)){ e.def = d; return false; }
		e.history = e.history || [];
		e.history.unshift({ t: e.updated || now(), def: e.def });
		if(e.history.length > HISTORY) e.history.length = HISTORY;
		e.def = d; e.updated = now();
		if(!noSync) syncLinked(e.id);
		return true;
	}
	/* make sure there is a loadout to equip and every spell anywhere is in the library (and linked) */
	function ensure(){
		const S = ST(); if(!S || !ME()) return false;
		lib();
		if(!Array.isArray(S.spells)) S.spells = [];
		while(S.spells.length < SLOTS) S.spells.push(null);
		if(!Array.isArray(S.loadouts)) S.loadouts = [];
		for(const ld of S.loadouts){ if(!ld) continue; if(!Array.isArray(ld.spells)) ld.spells = []; while(ld.spells.length < SLOTS) ld.spells.push(null); ld.spells.length = SLOTS; if(!ld.type) ld.type = 'standard'; if(!ld.name) ld.name = 'Loadout'; }
		const extras = () => (typeof snapshotLoadoutExtras === 'function' ? snapshotLoadoutExtras() : {});
		if(!S.loadouts.some(l => l && l.type !== 'transformation')){
			S.loadouts.unshift(Object.assign({ name: 'Loadout 1', type: 'standard', spells: clone(S.spells.slice(0, SLOTS)) }, extras()));
			S.activeLoadoutIdx = 0;
		} else if(!(S.activeLoadoutIdx >= 0 && S.activeLoadoutIdx < S.loadouts.length)){
			// slots that were never saved to a loadout are kept as one of their own
			const cur = JSON.stringify(S.spells.slice(0, SLOTS));
			let i = S.loadouts.findIndex(l => JSON.stringify(l.spells) === cur);
			if(i < 0 && S.spells.some(Boolean)){ S.loadouts.push(Object.assign({ name: 'Current spells', type: 'standard', spells: clone(S.spells.slice(0, SLOTS)) }, extras())); i = S.loadouts.length - 1; }
			S.activeLoadoutIdx = i >= 0 ? i : S.loadouts.findIndex(l => l.type !== 'transformation');
		}
		// adopt: every spell in every slot belongs to the library
		const adopt = new Set();
		for(const { arr } of slotArrays()) for(let i = 0; i < arr.length; i++){
			const sp = arr[i]; if(!isMagic(sp)) continue;
			const e = link(sp, adopt);
			if(sp.libId !== e.id) arr[i] = slotCopy(e, i);
			else adopt.add(e.id);
		}
		return true;
	}

	/* ---------------- hooks the inventory page calls ---------------- */
	/* a slot is about to store `def` (from the forge on the main page, a scroll …): it links to the library */
	function onSlotStore(slot, def){
		if(!isMagic(def)) return def;
		ensure();
		const own = def.libId && byId(def.libId);
		let e;
		if(own){ updateEntry(own, def); e = own; }
		else e = link(def);
		return slotCopy(e, slot);
	}
	function afterSlotStore(def){ if(def && def.libId) syncLinked(def.libId); }

	/* ================================================================ codes */
	const b64 = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
	const unb64 = (s) => JSON.parse(decodeURIComponent(escape(atob(s))));
	function readDef(d){
		const M = ME();
		if(!M.isMagicSpell(d)) return null;
		if(Object.keys(d.nodes).length > M.CONFIG.maxRunes) return null;
		if(M.structureErrors(d).length) return null;
		return M.normalize(bare(d));
	}
	function cleanSlot(sp){
		if(!sp) return null;
		if(isMagic(sp)) return { spell: bare(sp) };
		if(ME().isWeaponSlot(sp)){ const w = clone(sp); delete w.item; return { weapon: w }; }
		return null;
	}
	function codeOfSpell(e){ return ME().encode(bare(e.def)); }
	function codeOfBundle(list){ return 'MRB1:' + b64({ v: 1, spells: list.map(e => ({ def: bare(e.def), tags: e.tags || [], color: e.color || null })) }); }
	function codeOfLoadout(ld){ return 'MRL1:' + b64({ v: 1, name: ld.name, type: ld.type || 'standard', slots: ld.spells.map(cleanSlot) }); }
	/* read any code; returns { spells: [{def,tags,color}], loadout: {name,type,slots} | null } or null */
	function readCode(code){
		code = String(code || '').trim();
		try {
			if(code.startsWith('MR1:')){ const d = ME().decode(code); return d ? { spells: [{ def: d }], loadout: null } : null; }
			if(code.startsWith('MRB1:')){
				const o = unb64(code.slice(5)); const spells = [];
				for(const s of (o.spells || [])){ const d = readDef(s.def); if(d) spells.push({ def: d, tags: Array.isArray(s.tags) ? s.tags.map(String).slice(0, 8) : [], color: s.color || null }); }
				return spells.length ? { spells, loadout: null } : null;
			}
			if(code.startsWith('MRL1:')){
				const o = unb64(code.slice(5)); const spells = [], slots = [];
				for(let i = 0; i < SLOTS; i++){
					const s = (o.slots || [])[i];
					if(s && s.spell){ const d = readDef(s.spell); if(d){ spells.push({ def: d }); slots.push({ spell: d }); continue; } }
					if(s && s.weapon && ME().isWeaponSlot(s.weapon)){ slots.push({ weapon: s.weapon }); continue; }
					slots.push(null);
				}
				return { spells, loadout: { name: String(o.name || 'Imported loadout').slice(0, 32), type: o.type === 'transformation' ? 'transformation' : 'standard', slots } };
			}
		} catch(e){}
		return null;
	}

	/* ================================================================ the view */
	const V = { open: false, ld: 0, q: '', sort: 'recent', fav: false, tag: null, tech: null, sel: null, el: null, undo: null };
	function persist(){ if(typeof saveState === 'function') saveState(); if(typeof renderSpellSlots === 'function') renderSpellSlots(); if(typeof notifyGameSpellsChanged === 'function') notifyGameSpellsChanged(); }
	function profile(){ return typeof magicProfileFor === 'function' ? magicProfileFor() : ME().deriveProfile({}); }
	function report(def){ try { return ME().validate(def, profile()); } catch(e){ return null; } }
	function techsOf(def){
		const out = [];
		for(const id in def.nodes){ const n = def.nodes[id]; if(n && n.type === 'technique' && n.params && n.params.technique){ const k = n.params.technique; const neg = Number(n.params.power) < 0; if(!out.some(o => o.id === k)) out.push({ id: k, neg }); } }
		return out;
	}
	function techColor(t){ const T = ME().Techniques && ME().Techniques.get && ME().Techniques.get(t.id); return T ? (t.neg ? (T.reversedColor || T.color) : T.color) : '#9fe6ff'; }
	function mainColor(def){ const t = techsOf(def)[0]; return t ? techColor(t) : '#9fe6ff'; }
	function catColor(type){ const R = ME().Runes[type]; const c = R && ME().CATEGORY_MAP[R.category]; return (c && c.color) || '#9fe6ff'; }

	/* a spell's sigil: its rune tree drawn as a radial constellation, coloured by what each rune does */
	function drawSigil(cv, def, opt){
		opt = opt || {};
		const dpr = Math.min(2, root.devicePixelRatio || 1), W = cv.clientWidth || cv.width, H = cv.clientHeight || cv.height;
		cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
		const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
		if(!isMagic(def)) return;
		const nodes = def.nodes, rootId = def.rootId, kids = {};
		for(const id in nodes){ const p = nodes[id].parent; if(p != null && nodes[p]) (kids[p] = kids[p] || []).push(id); }
		const pos = {}, depthOf = {}; let maxD = 0, leaves = 0;
		const count = (id, d) => { depthOf[id] = d; maxD = Math.max(maxD, d); const k = kids[id] || []; if(!k.length){ leaves++; return 1; } let n = 0; for(const c of k) n += count(c, d + 1); return n; };
		if(!nodes[rootId]) return;
		count(rootId, 0);
		const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - (opt.mini ? 5 : 13), col = mainColor(def);
		// the field: a glow in the spell's colour and faint orbits
		const bg = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.65); bg.addColorStop(0, ME().hexA(col, opt.mini ? 0.3 : 0.24)); bg.addColorStop(1, ME().hexA(col, 0));
		g.fillStyle = bg; g.fillRect(0, 0, W, H);
		g.strokeStyle = ME().hexA(col, 0.14); g.lineWidth = 1;
		// deep spells spread their rings out from the centre (a square-root falloff) so long chains do not pile up
		const ringR = (d) => maxD ? R * Math.pow(d / maxD, maxD > 6 ? 0.55 : 1) : 0;
		for(let d = 1; d <= maxD; d++){ if(maxD > 10 && d % Math.ceil(maxD / 8)) continue; g.beginPath(); g.arc(cx, cy, ringR(d), 0, Math.PI * 2); g.stroke(); }
		let leafI = 0; const seed = (def.name || '').length * 0.37;
		const place = (id, a0, a1) => {
			const d = depthOf[id], k = kids[id] || [];
			// a chain (one child after another) curls a little as it goes out, like a spiral arm
			const a = (a0 + a1) / 2 + (k.length <= 1 ? d * 0.11 : 0);
			const r = ringR(d);
			pos[id] = { x: cx + Math.cos(a + seed) * r, y: cy + Math.sin(a + seed) * r };
			if(!k.length){ leafI++; return; }
			const tot = k.reduce((t, c) => t + leafCount(c), 0); let s = a0;
			for(const c of k){ const w = (a1 - a0) * leafCount(c) / tot; place(c, s, s + w); s += w; }
		};
		const lc = {}; const leafCount = (id) => lc[id] != null ? lc[id] : (lc[id] = (kids[id] || []).length ? kids[id].reduce((t, c) => t + leafCount(c), 0) : 1);
		place(rootId, -Math.PI / 2, Math.PI * 1.5);
		// links: soft curves bending toward the centre
		for(const id in pos){
			const p = nodes[id].parent; if(p == null || !pos[p]) continue;
			const a = pos[p], b = pos[id], c = catColor(nodes[id].type);
			const mx = (a.x + b.x) / 2 + (cx - (a.x + b.x) / 2) * 0.25, my = (a.y + b.y) / 2 + (cy - (a.y + b.y) / 2) * 0.25;
			const gr = g.createLinearGradient(a.x, a.y, b.x, b.y); gr.addColorStop(0, ME().hexA(catColor(nodes[p].type), 0.55)); gr.addColorStop(1, ME().hexA(c, 0.85));
			g.strokeStyle = gr; g.lineWidth = opt.mini ? 1 : 1.6; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(mx, my, b.x, b.y); g.stroke();
		}
		// runes: a dark seed ringed in its category colour, its glyph inside (technique runes take their technique's colour)
		const nCount = Object.keys(pos).length;
		const nr = opt.mini ? Math.max(1.6, Math.min(4, 18 / Math.sqrt(nCount))) : Math.max(nCount > 30 ? 2.6 : 5, Math.min(10, 46 / Math.sqrt(nCount)));
		for(const id in pos){
			const n = nodes[id], P = pos[id], R0 = ME().Runes[n.type];
			let c = catColor(n.type);
			if(n.type === 'technique' && n.params && n.params.technique) c = techColor({ id: n.params.technique, neg: Number(n.params.power) < 0 });
			const r = id === rootId ? nr * 1.35 : nr;
			const gl = g.createRadialGradient(P.x, P.y, 0, P.x, P.y, r * 2.4); gl.addColorStop(0, ME().hexA(c, 0.45)); gl.addColorStop(1, ME().hexA(c, 0));
			g.fillStyle = gl; g.beginPath(); g.arc(P.x, P.y, r * 2.4, 0, Math.PI * 2); g.fill();
			g.fillStyle = '#0b0e1c'; g.beginPath(); g.arc(P.x, P.y, r, 0, Math.PI * 2); g.fill();
			g.strokeStyle = c; g.lineWidth = opt.mini ? 1 : 1.5; g.stroke();
			if(!opt.mini && r >= 6 && R0 && R0.glyph){ g.fillStyle = c; g.font = 'bold ' + Math.round(r * 1.15) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(R0.glyph, P.x, P.y + 0.5); }
		}
	}

	/* ---------------- styles ---------------- */
	function css(){
		if(document.getElementById('slibCss')) return;
		const s = document.createElement('style'); s.id = 'slibCss';
		s.textContent = `
#slib{position:fixed;inset:0;z-index:8000;display:flex;flex-direction:column;background:radial-gradient(1200px 700px at 20% -10%,rgba(108,92,231,.22),transparent 60%),radial-gradient(900px 600px at 110% 110%,rgba(52,152,219,.16),transparent 60%),#0d0b18;color:var(--text,#e8eaff);font-family:Arial,sans-serif;animation:slibIn .18s ease-out}
@keyframes slibIn{from{transform:scale(.985)}to{transform:none}}
#slib *{box-sizing:border-box}
.sl-top{display:flex;align-items:center;gap:10px;padding:14px 64px 10px 18px;border-bottom:1px solid rgba(255,255,255,.08);flex-wrap:wrap;position:relative}
.sl-title{font-size:20px;font-weight:bold;letter-spacing:.02em;display:flex;align-items:baseline;gap:8px;margin-right:6px}
.sl-title small{font-size:12px;color:var(--muted,#9ea4c4);font-weight:normal}
.sl-search{flex:1;min-width:180px;max-width:360px;position:relative}
.sl-search input{width:100%;padding:8px 10px 8px 30px;border-radius:9px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:inherit;font-size:13px;outline:none}
.sl-search input:focus{border-color:#9fe6ff;box-shadow:0 0 0 3px rgba(159,230,255,.15)}
.sl-search:before{content:'⌕';position:absolute;left:10px;top:50%;transform:translateY(-52%);color:var(--muted,#9ea4c4);font-size:16px}
.sl-sel{padding:7px 8px;border-radius:9px;border:1px solid rgba(255,255,255,.14);background:#1a1730;color:inherit;font-size:12px}
.sl-btn{padding:7px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:inherit;font-size:12px;white-space:nowrap;transition:background .12s,border-color .12s,transform .08s}
.sl-btn:hover{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.3)}
.sl-btn:active{transform:translateY(1px)}
.sl-btn.pri{background:linear-gradient(135deg,#6c5ce7,#4c8dff);border-color:transparent;color:#fff}
.sl-btn.on{border-color:#ffd43b;color:#ffd43b;background:rgba(255,212,59,.1)}
.sl-btn.danger:hover{border-color:#ff6b6b;color:#ff8f8f}
.sl-x{position:absolute;right:16px;top:12px;font-size:18px;width:36px;height:36px;border-radius:50%;padding:0}
.sl-chips{display:flex;gap:6px;flex-wrap:wrap;padding:8px 18px;border-bottom:1px solid rgba(255,255,255,.06);align-items:center}
.sl-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:11.5px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:#cfd3ef;cursor:pointer;user-select:none}
.sl-chip i{width:8px;height:8px;border-radius:50%;display:inline-block}
.sl-chip.on{background:rgba(159,230,255,.14);border-color:#9fe6ff;color:#fff}
.sl-chip.lbl{cursor:default;border:none;background:none;color:var(--muted,#9ea4c4);padding-left:0}
.sl-body{flex:1;min-height:0;display:flex}
.sl-lib{flex:1;min-width:0;overflow-y:auto;padding:14px 18px 40px;position:relative}
.sl-lib.dropout{background:rgba(255,107,107,.06);outline:2px dashed rgba(255,107,107,.5);outline-offset:-8px}
.sl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));gap:12px}
.sl-card{position:relative;border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.1);overflow:hidden;cursor:grab;transition:transform .12s,border-color .12s,box-shadow .12s;user-select:none}
.sl-card:hover{transform:translateY(-2px);border-color:rgba(159,230,255,.5);box-shadow:0 8px 24px rgba(0,0,0,.35),0 0 0 1px rgba(159,230,255,.15)}
.sl-card.dragging{opacity:.4}
.sl-card .stripe{position:absolute;left:0;top:0;bottom:0;width:4px}
.sl-card canvas{display:block;width:100%;height:118px}
.sl-card .fav{position:absolute;top:6px;right:8px;font-size:17px;color:rgba(255,255,255,.35);cursor:pointer;text-shadow:0 1px 3px #000}
.sl-card .fav.on{color:#ffd43b}
.sl-card .bad{position:absolute;top:8px;left:12px;font-size:10px;padding:2px 6px;border-radius:6px;background:rgba(255,93,122,.2);color:#ff8fa3;border:1px solid rgba(255,93,122,.5)}
.sl-card .info{padding:8px 11px 10px 13px}
.sl-card .nm{font-size:14px;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sl-card .meta{display:flex;gap:9px;font-size:11px;color:var(--muted,#9ea4c4);margin-top:3px}
.sl-card .techs{display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;min-height:16px}
.sl-card .tech{font-size:10px;padding:1px 7px;border-radius:999px;border:1px solid;opacity:.95}
.sl-card .foot{display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;align-items:center}
.sl-card .tag{font-size:10px;padding:1px 7px;border-radius:999px;color:#111;font-weight:bold}
.sl-card .used{margin-left:auto;font-size:10px;color:#9fe6ff}
.sl-card .acts{position:absolute;top:84px;right:8px;display:flex;gap:4px;opacity:0;transition:opacity .12s}
.sl-card:hover .acts{opacity:1}
.sl-card .acts button{width:28px;height:28px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(13,11,24,.85);color:#fff;font-size:13px;padding:0}
.sl-card .acts button:hover{border-color:#9fe6ff}
.sl-new{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:6px;min-height:198px;border:2px dashed rgba(255,255,255,.14);background:none;color:var(--muted,#9ea4c4);cursor:pointer;font-size:13px}
.sl-new b{font-size:30px;font-weight:normal;color:#9fe6ff}
.sl-new:hover{border-color:#9fe6ff;color:#fff;transform:none}
.sl-empty{padding:60px 20px;text-align:center;color:var(--muted,#9ea4c4)}
.sl-side{width:390px;flex-shrink:0;border-left:1px solid rgba(255,255,255,.08);background:rgba(0,0,0,.18);display:flex;flex-direction:column;min-height:0}
.sl-lds{display:flex;gap:6px;padding:12px 14px 8px;overflow-x:auto;flex-shrink:0}
.sl-ld{flex-shrink:0;padding:6px 11px;border-radius:9px;font-size:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#cfd3ef;cursor:pointer;display:flex;align-items:center;gap:5px;max-width:170px}
.sl-ld span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sl-ld.view{border-color:#9fe6ff;background:rgba(159,230,255,.12);color:#fff}
.sl-ld .eq{width:7px;height:7px;border-radius:50%;background:#51cf66;box-shadow:0 0 6px #51cf66;flex-shrink:0}
.sl-ld.tr{border-style:dashed}
.sl-ldhead{padding:4px 14px 10px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.sl-ldname{flex:1;min-width:120px;font-size:16px;font-weight:bold;background:transparent;border:1px solid transparent;border-radius:7px;color:inherit;padding:4px 6px}
.sl-ldname:hover,.sl-ldname:focus{border-color:rgba(255,255,255,.2);outline:none;background:rgba(255,255,255,.04)}
.sl-badge{font-size:10px;padding:2px 7px;border-radius:6px;font-weight:bold;letter-spacing:.04em}
.sl-slots{flex:1;overflow-y:auto;padding:0 14px 12px;display:flex;flex-direction:column;gap:7px}
.sl-slot{display:flex;align-items:center;gap:9px;padding:6px 8px;border-radius:11px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);min-height:54px;transition:background .1s,border-color .1s;position:relative}
.sl-slot.fill{cursor:grab}
.sl-slot.drop{border-color:#9fe6ff;background:rgba(159,230,255,.14);box-shadow:0 0 0 1px #9fe6ff inset}
.sl-slot.selected{border-color:#b9a4ff;box-shadow:0 0 0 1px #b9a4ff inset}
.sl-slot .k{width:24px;height:24px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:bold;background:rgba(255,255,255,.08);color:#cfd3ef;flex-shrink:0}
.sl-slot canvas{width:42px;height:42px;border-radius:9px;background:rgba(0,0,0,.25);flex-shrink:0}
.sl-slot .t{flex:1;min-width:0}
.sl-slot .t b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sl-slot .t small{font-size:10.5px;color:var(--muted,#9ea4c4)}
.sl-slot .ph{flex:1;font-size:12px;color:rgba(255,255,255,.3);font-style:italic}
.sl-slot .rm{width:24px;height:24px;border-radius:7px;border:1px solid transparent;background:none;color:rgba(255,255,255,.35);font-size:13px;padding:0;opacity:0}
.sl-slot:hover .rm{opacity:1}
.sl-slot .rm:hover{color:#ff8f8f;border-color:rgba(255,107,107,.4)}
.sl-slot.ult{border-color:rgba(255,170,0,.45);background:linear-gradient(90deg,rgba(255,170,0,.12),rgba(255,170,0,.03))}
.sl-slot.ult .k{background:rgba(255,170,0,.25);color:#ffcf66}
.sl-ultnote{font-size:10px;color:#ffcf66;padding:0 14px 6px;margin-top:-2px}
.sl-foot{padding:10px 14px;border-top:1px solid rgba(255,255,255,.08);font-size:11px;color:var(--muted,#9ea4c4);line-height:1.5}
.sl-pop{position:fixed;z-index:8200;background:#17142a;border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:10px;box-shadow:0 14px 40px rgba(0,0,0,.6);min-width:200px;font-size:12px}
.sl-pop h4{font-size:12px;margin:2px 2px 8px;color:#fff}
.sl-pop .row{display:flex;align-items:center;gap:7px;padding:4px 6px;border-radius:7px;cursor:pointer}
.sl-pop .row:hover{background:rgba(255,255,255,.07)}
.sl-pop .sw{display:flex;gap:5px;flex-wrap:wrap;margin:4px 2px 8px}
.sl-pop .sw i{width:20px;height:20px;border-radius:50%;cursor:pointer;border:2px solid transparent}
.sl-pop .sw i.on{border-color:#fff}
.sl-pop input{width:100%;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:inherit;font-size:12px}
.sl-modal{position:fixed;inset:0;z-index:8300;background:rgba(5,4,12,.66);display:flex;align-items:center;justify-content:center;animation:slibIn .12s}
.sl-modal .box{width:min(560px,92vw);background:#16132a;border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.sl-modal h3{font-size:16px;margin-bottom:6px}
.sl-modal p{font-size:12.5px;color:#c4c8e6;line-height:1.5;margin-bottom:10px}
.sl-modal textarea{width:100%;height:110px;border-radius:9px;border:1px solid rgba(255,255,255,.16);background:rgba(0,0,0,.3);color:#cfe;font-family:monospace;font-size:11px;padding:8px;resize:vertical}
.sl-modal .btns{display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap}
.sl-ver{display:flex;align-items:center;gap:10px;padding:7px;border-radius:9px;border:1px solid rgba(255,255,255,.08);margin-bottom:6px}
.sl-ver canvas{width:44px;height:44px}
.sl-ver div{flex:1;font-size:12px}
.sl-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:8400;background:#1f1b38;border:1px solid rgba(255,255,255,.2);border-radius:11px;padding:10px 14px;font-size:13px;display:flex;gap:12px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.5);animation:slibIn .15s}
.sl-toast button{background:none;border:none;color:#9fe6ff;font-weight:bold;font-size:13px}
@media (max-width:820px){.sl-body{flex-direction:column}.sl-side{width:auto;border-left:none;border-top:1px solid rgba(255,255,255,.08);max-height:52vh}}
`;
		document.head.appendChild(s);
	}

	/* ---------------- small UI helpers ---------------- */
	function h(tag, cls, html){ const e = document.createElement(tag); if(cls) e.className = cls; if(html != null) e.innerHTML = html; return e; }
	function toast(text, undoFn){
		document.querySelectorAll('.sl-toast').forEach(n => n.remove());
		const t = h('div', 'sl-toast', '<span>' + esc(text) + '</span>');
		if(undoFn){ const b = h('button', null, 'Undo'); b.onclick = () => { t.remove(); undoFn(); }; t.appendChild(b); }
		document.body.appendChild(t);
		setTimeout(() => t.remove(), undoFn ? 9000 : 2600);
	}
	function modal(title, text, buttons, content){
		const bg = h('div', 'sl-modal'), box = h('div', 'box');
		box.appendChild(h('h3', null, esc(title)));
		if(text) box.appendChild(h('p', null, text));
		if(content) box.appendChild(content);
		const row = h('div', 'btns');
		for(const b of buttons){ const el = h('button', 'sl-btn' + (b.cls ? ' ' + b.cls : ''), esc(b.label)); el.onclick = () => { if(b.fn && b.fn(bg) === false) return; if(!b.keep) bg.remove(); }; row.appendChild(el); }
		box.appendChild(row); bg.appendChild(box);
		bg.addEventListener('mousedown', (e) => { if(e.target === bg) bg.remove(); });
		document.body.appendChild(bg);
		return bg;
	}
	function closePops(){ document.querySelectorAll('.sl-pop').forEach(n => n.remove()); }
	function pop(anchor, build){
		closePops();
		const p = h('div', 'sl-pop'); build(p);
		document.body.appendChild(p);
		const r = anchor.getBoundingClientRect(), pw = p.offsetWidth, ph = p.offsetHeight;
		p.style.left = Math.max(8, Math.min(innerWidth - pw - 8, r.left)) + 'px';
		p.style.top = (r.bottom + ph + 8 > innerHeight ? Math.max(8, r.top - ph - 6) : r.bottom + 6) + 'px';
		setTimeout(() => document.addEventListener('mousedown', function off(e){ if(!p.contains(e.target)){ p.remove(); document.removeEventListener('mousedown', off); } }), 0);
		return p;
	}
	const copyText = (t) => { try { navigator.clipboard.writeText(t); } catch(e){} };

	/* ---------------- the loadout being viewed ---------------- */
	function viewLd(){ const S = ST(); if(!(V.ld >= 0 && V.ld < S.loadouts.length)) V.ld = Math.max(0, S.activeLoadoutIdx); return S.loadouts[V.ld]; }
	/* put something in slot i of the viewed loadout (and the working slots when it is the equipped one) */
	function setSlot(i, val){
		const S = ST(), ld = viewLd(); if(!ld) return;
		ld.spells[i] = val ? clone(val) : null;
		if(V.ld === S.activeLoadoutIdx){
			S.spells[i] = val ? clone(val) : null;
			if(ld.type === 'transformation'){ if(!Array.isArray(S.transformSpells)) S.transformSpells = new Array(SLOTS).fill(null); S.transformSpells[i] = val ? clone(val) : null; }
		}
	}
	function equipSpell(e, i){ setSlot(i, slotCopy(e, i)); }
	function swapSlots(a, b){
		if(a === b) return;
		const ld = viewLd(); const A = ld.spells[a], B = ld.spells[b];
		const fix = (sp, i) => { if(!sp) return null; const d = clone(sp); if(isMagic(d)){ if(i === ULT) d.isUltimate = true; else delete d.isUltimate; } return d; };
		setSlot(a, fix(B, a)); setSlot(b, fix(A, b));
	}
	function equipLoadout(idx){
		const S = ST(), ld = S.loadouts[idx]; if(!ld) return;
		S.spells = clone(ld.spells);
		if(ld.type === 'transformation') S.transformSpells = clone(ld.spells);
		S.activeLoadoutIdx = idx;
		if(typeof applyLoadoutExtras === 'function') applyLoadoutExtras(ld);
		persist();
		if(typeof renderStats === 'function') renderStats();
		if(typeof renderVowSlots === 'function') renderVowSlots();
	}

	/* ================================================================ render */
	function filtered(){
		const L = lib(), q = V.q.trim().toLowerCase();
		let list = L.spells.slice();
		if(V.fav) list = list.filter(e => e.fav);
		if(V.tag) list = list.filter(e => (e.tags || []).indexOf(V.tag) >= 0);
		if(V.tech) list = list.filter(e => techsOf(e.def).some(t => t.id === V.tech));
		if(q) list = list.filter(e => (e.def.name || '').toLowerCase().indexOf(q) >= 0 || (e.tags || []).some(t => t.toLowerCase().indexOf(q) >= 0) || techsOf(e.def).some(t => (TECH_NAMES[t.id] || t.id).toLowerCase().indexOf(q) >= 0));
		const cost = (e) => { const r = report(e.def); return r ? r.cost : 0; };
		const sorts = {
			recent: (a, b) => (b.updated || 0) - (a.updated || 0),
			name: (a, b) => String(a.def.name).localeCompare(String(b.def.name)),
			costUp: (a, b) => cost(a) - cost(b), costDown: (a, b) => cost(b) - cost(a),
			runes: (a, b) => Object.keys(b.def.nodes).length - Object.keys(a.def.nodes).length,
			used: (a, b) => uses(b.id).n - uses(a.id).n,
			oldest: (a, b) => (a.created || 0) - (b.created || 0)
		};
		list.sort(sorts[V.sort] || sorts.recent);
		list.sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0));      // favourites first, whatever the sort
		return list;
	}
	function render(){
		if(!V.open || !V.el) return;
		const L = lib(), S = ST();
		const scrollTop = V.el.querySelector('.sl-lib') ? V.el.querySelector('.sl-lib').scrollTop : 0;
		const slotScroll = V.el.querySelector('.sl-slots') ? V.el.querySelector('.sl-slots').scrollTop : 0;
		const el = V.el; el.innerHTML = '';
		// ---- top bar
		const top = h('div', 'sl-top');
		top.appendChild(h('div', 'sl-title', '📚 Spell Library <small>' + L.spells.length + ' spell' + (L.spells.length === 1 ? '' : 's') + '</small>'));
		const sw = h('div', 'sl-search'); const si = h('input'); si.placeholder = 'Search spells, tags, techniques…'; si.value = V.q;
		si.oninput = () => { V.q = si.value; renderGrid(); }; sw.appendChild(si); top.appendChild(sw);
		const sort = h('select', 'sl-sel');
		[['recent', 'Recently edited'], ['name', 'Name A–Z'], ['costUp', 'Cost: low → high'], ['costDown', 'Cost: high → low'], ['runes', 'Most runes'], ['used', 'Most used'], ['oldest', 'Oldest first']].forEach(([v, t]) => { const o = h('option', null, t); o.value = v; if(V.sort === v) o.selected = true; sort.appendChild(o); });
		sort.onchange = () => { V.sort = sort.value; L.view.sort = V.sort; renderGrid(); }; top.appendChild(sort);
		const favB = h('button', 'sl-btn' + (V.fav ? ' on' : ''), '★ Favourites'); favB.onclick = () => { V.fav = !V.fav; render(); }; top.appendChild(favB);
		const newB = h('button', 'sl-btn pri', '＋ New spell'); newB.onclick = () => editSpell(null); top.appendChild(newB);
		const impB = h('button', 'sl-btn', '⇩ Import code'); impB.onclick = importDialog; top.appendChild(impB);
		const expB = h('button', 'sl-btn', '⇧ Share shown'); expB.title = 'A code holding every spell currently shown (filters apply)'; expB.onclick = () => { const list = filtered(); if(!list.length){ toast('No spells shown to share'); return; } shareDialog('Share ' + list.length + ' spell' + (list.length === 1 ? '' : 's'), 'Anyone can paste this code into their Spell Library to add these spells (with their tags).', codeOfBundle(list)); }; top.appendChild(expB);
		const x = h('button', 'sl-btn sl-x', '✕'); x.title = 'Close (Esc)'; x.onclick = close; top.appendChild(x);
		el.appendChild(top);
		// ---- filter chips: techniques, tags
		const chips = h('div', 'sl-chips');
		chips.appendChild(h('span', 'sl-chip lbl', 'Technique'));
		const techSeen = {}; for(const e of L.spells) for(const t of techsOf(e.def)) techSeen[t.id] = techColor({ id: t.id });
		const allC = h('span', 'sl-chip' + (!V.tech ? ' on' : ''), 'All'); allC.onclick = () => { V.tech = null; render(); }; chips.appendChild(allC);
		for(const id in techSeen){ const c = h('span', 'sl-chip' + (V.tech === id ? ' on' : ''), '<i style="background:' + techSeen[id] + '"></i>' + esc(TECH_NAMES[id] || id)); c.onclick = () => { V.tech = V.tech === id ? null : id; render(); }; chips.appendChild(c); }
		chips.appendChild(h('span', 'sl-chip lbl', '&nbsp;&nbsp;Tags'));
		for(const t of L.tags){ const c = h('span', 'sl-chip' + (V.tag === t.name ? ' on' : ''), '<i style="background:' + t.color + '"></i>' + esc(t.name)); c.onclick = () => { V.tag = V.tag === t.name ? null : t.name; render(); }; c.oncontextmenu = (ev) => { ev.preventDefault(); tagMenu(c, t); }; c.title = 'Click to filter · right-click to rename, recolour or delete'; chips.appendChild(c); }
		const addT = h('span', 'sl-chip', '＋ tag'); addT.onclick = () => newTag(addT, null); chips.appendChild(addT);
		el.appendChild(chips);
		// ---- body
		const body = h('div', 'sl-body');
		const libEl = h('div', 'sl-lib');
		const grid = h('div', 'sl-grid'); libEl.appendChild(grid);
		// a slot dragged back onto the library leaves its loadout (the spell stays in the library)
		libEl.addEventListener('dragover', (e) => { if(e.dataTransfer.types.indexOf('text/x-sl-slot') < 0) return; e.preventDefault(); libEl.classList.add('dropout'); });
		libEl.addEventListener('dragleave', (e) => { if(e.target === libEl) libEl.classList.remove('dropout'); });
		libEl.addEventListener('drop', (e) => { libEl.classList.remove('dropout'); const i = parseInt(e.dataTransfer.getData('text/x-sl-slot'), 10); if(isNaN(i)) return; e.preventDefault(); const prev = viewLd().spells[i]; setSlot(i, null); persist(); render(); toast('Removed from slot ' + (i === ULT ? '0' : i + 1), () => { setSlot(i, prev); persist(); render(); }); });
		body.appendChild(libEl);
		body.appendChild(renderSide());
		el.appendChild(body);
		renderGrid();
		const le = el.querySelector('.sl-lib'); if(le) le.scrollTop = scrollTop;
		const ss = el.querySelector('.sl-slots'); if(ss) ss.scrollTop = slotScroll;
	}
	function renderGrid(){
		const grid = V.el && V.el.querySelector('.sl-grid'); if(!grid) return;
		grid.innerHTML = '';
		const list = filtered();
		if(!V.q && !V.fav && !V.tag && !V.tech){
			const nw = h('div', 'sl-card sl-new', '<b>＋</b>New spell<small style="font-size:11px">opens the Rune Forge</small>'); nw.onclick = () => editSpell(null); grid.appendChild(nw);
		}
		if(!list.length && (V.q || V.fav || V.tag || V.tech)){ grid.appendChild(h('div', 'sl-empty', 'No spells match. ' + (V.fav ? 'Star a spell (★) to make it a favourite.' : 'Try another search or filter.'))); return; }
		for(const e of list) grid.appendChild(card(e));
	}
	function card(e){
		const L = lib(), rep = report(e.def), u = uses(e.id);
		const c = h('div', 'sl-card'); c.draggable = true;
		if(e.color) c.appendChild(Object.assign(h('div', 'stripe'), { style: 'background:' + e.color }));
		const cv = h('canvas'); c.appendChild(cv);
		const fav = h('span', 'fav' + (e.fav ? ' on' : ''), e.fav ? '★' : '☆'); fav.title = 'Favourite'; fav.onclick = (ev) => { ev.stopPropagation(); e.fav = !e.fav; persist(); render(); }; c.appendChild(fav);
		if(rep && !rep.ok) c.appendChild(Object.assign(h('span', 'bad', '⚠ needs fixing'), { title: rep.errors[0] ? rep.errors[0].text : '' }));
		const info = h('div', 'info');
		info.appendChild(h('div', 'nm', (e.def.passive ? '∞ ' : '') + esc(e.def.name || 'Spell')));
		const runes = Object.keys(e.def.nodes).length;
		info.appendChild(h('div', 'meta', '<span title="Energy cost">💧 ' + (rep ? rep.cost : '?') + '</span><span title="Runes">ᚱ ' + runes + '</span>' + (rep && rep.peakOutput ? '<span title="Peak output">⚡ ' + rep.peakOutput + '</span>' : '')));
		const techs = h('div', 'techs');
		for(const t of techsOf(e.def)){ const col = techColor(t); techs.appendChild(h('span', 'tech', (t.neg ? '↺ ' : '') + esc(TECH_NAMES[t.id] || t.id))).style.cssText = 'color:' + col + ';border-color:' + col + '55;background:' + col + '14'; }
		info.appendChild(techs);
		const foot = h('div', 'foot');
		for(const tn of (e.tags || [])){ const t = L.tags.find(x => x.name === tn); foot.appendChild(h('span', 'tag', esc(tn))).style.background = t ? t.color : '#ced4da'; }
		if(u.n) foot.appendChild(Object.assign(h('span', 'used', '⛓ ' + u.n + ' loadout' + (u.n === 1 ? '' : 's')), { title: 'Linked in: ' + u.names.join(', ') }));
		info.appendChild(foot);
		c.appendChild(info);
		// hover actions
		const acts = h('div', 'acts');
		const act = (txt, title, fn) => { const b = h('button', null, txt); b.title = title; b.onclick = (ev) => { ev.stopPropagation(); fn(b); }; acts.appendChild(b); };
		act('⤵', 'Put in a slot of this loadout', (b) => slotMenu(b, e));
		act('✏', 'Edit in the Rune Forge', () => editSpell(e));
		act('🏷', 'Tags and colour', (b) => tagSpell(b, e));
		act('⋯', 'More: duplicate, share, versions, delete', (b) => moreMenu(b, e));
		c.appendChild(acts);
		c.ondblclick = () => editSpell(e);
		c.title = 'Drag onto a slot · double-click to edit';
		c.addEventListener('dragstart', (ev) => { ev.dataTransfer.effectAllowed = 'copy'; ev.dataTransfer.setData('text/x-sl-spell', e.id); c.classList.add('dragging'); });
		c.addEventListener('dragend', () => c.classList.remove('dragging'));
		requestAnimationFrame(() => drawSigil(cv, e.def));
		return c;
	}
	function renderSide(){
		const S = ST(), side = h('div', 'sl-side');
		// loadout tabs
		const tabs = h('div', 'sl-lds');
		S.loadouts.forEach((ld, i) => {
			const t = h('div', 'sl-ld' + (i === V.ld ? ' view' : '') + (ld.type === 'transformation' ? ' tr' : ''), (i === S.activeLoadoutIdx ? '<i class="eq" title="Equipped"></i>' : '') + (ld.type === 'transformation' ? '⚡' : '') + '<span>' + esc(ld.name) + '</span>');
			t.title = (i === S.activeLoadoutIdx ? 'Equipped · ' : '') + (ld.type === 'transformation' ? 'Transformation loadout' : 'Loadout');
			t.onclick = () => { V.ld = i; V.sel = null; render(); };
			t.addEventListener('dragover', (ev) => { if(ev.dataTransfer.types.indexOf('text/x-sl-spell') >= 0){ ev.preventDefault(); if(V.ld !== i){ V.ld = i; render(); } } });
			tabs.appendChild(t);
		});
		const add = h('div', 'sl-ld', '＋'); add.title = 'New loadout'; add.onclick = () => newLoadoutMenu(add); tabs.appendChild(add);
		side.appendChild(tabs);
		// the viewed loadout
		const ld = viewLd(), i0 = V.ld, equipped = i0 === S.activeLoadoutIdx;
		const head = h('div', 'sl-ldhead');
		const nm = h('input', 'sl-ldname'); nm.value = ld.name; nm.title = 'Rename';
		nm.onchange = () => { ld.name = nm.value.trim().slice(0, 32) || 'Loadout'; persist(); render(); };
		head.appendChild(nm);
		head.appendChild(h('span', 'sl-badge', ld.type === 'transformation' ? '⚡ TRANSFORM' : 'STANDARD')).style.cssText = ld.type === 'transformation' ? 'background:rgba(255,136,0,.18);color:#ffa94d' : 'background:rgba(255,255,255,.08);color:#cfd3ef';
		if(equipped) head.appendChild(h('span', 'sl-badge', '● EQUIPPED')).style.cssText = 'background:rgba(81,207,102,.15);color:#69db7c';
		else { const eq = h('button', 'sl-btn pri', 'Equip'); eq.style.padding = '5px 12px'; eq.onclick = () => { equipLoadout(i0); render(); toast('Equipped "' + ld.name + '"'); }; head.appendChild(eq); }
		const more = h('button', 'sl-btn', '⋯'); more.title = 'Duplicate, share, delete'; more.onclick = () => loadoutMenu(more, i0); head.appendChild(more);
		side.appendChild(head);
		const slots = h('div', 'sl-slots');
		for(let i = 0; i < SLOTS; i++) slots.appendChild(slotRow(ld, i));
		side.appendChild(slots);
		side.appendChild(h('div', 'sl-foot', 'Drag a spell onto a slot · drag slots to swap · drag a slot back onto the library to empty it.<br><b style="color:#9fe6ff">⛓ Linked:</b> edit a spell once and every loadout using it updates. Weapons are set from the inventory page (⇄).'));
		return side;
	}
	function slotRow(ld, i){
		const sp = ld.spells[i], ult = i === ULT;
		const r = h('div', 'sl-slot' + (ult ? ' ult' : '') + (sp ? ' fill' : '') + (V.sel === i ? ' selected' : ''));
		r.appendChild(h('span', 'k', ult ? '⚡0' : String(i + 1)));
		if(isMagic(sp)){
			const cv = h('canvas'); r.appendChild(cv); requestAnimationFrame(() => drawSigil(cv, sp, { mini: true }));
			const rep = report(sp), e = sp.libId && byId(sp.libId);
			r.appendChild(h('div', 't', '<b>' + (sp.passive ? '∞ ' : '') + esc(sp.name || 'Spell') + '</b><small>💧 ' + (rep ? (ult ? Math.round(rep.cost * 0.7) : rep.cost) : '?') + ' · ᚱ ' + Object.keys(sp.nodes).length + (e ? ' · ⛓ linked' : '') + (rep && !rep.ok ? ' · <span style="color:#ff8fa3">⚠ needs fixing</span>' : '') + '</small>'));
			r.ondblclick = () => { if(e) editSpell(e); };
		} else if(sp && ME().isWeaponSlot(sp)){
			const cv = h('canvas'); cv.width = 84; cv.height = 84; r.appendChild(cv);
			try { if(typeof PlayerRig !== 'undefined') PlayerRig.weaponIcon(cv, sp.weaponId); } catch(err){}
			const wd = root.MELEE_WEAPONS && root.MELEE_WEAPONS.weapons[sp.weaponId];
			r.appendChild(h('div', 't', '<b style="color:#ffe6b0">' + esc(sp.weaponId === 'magic' ? 'Magical item' : (wd ? wd.name : sp.name || 'Weapon')) + '</b><small>Weapon' + (sp.engraved ? ' · ᚱ ' + esc(sp.engraved.name || 'engraved') : '') + '</small>'));
		} else r.appendChild(h('div', 'ph', ult ? 'Ultimate — drop a spell here' : 'Drop a spell here'));
		if(sp){ const rm = h('button', 'rm', '✕'); rm.title = 'Empty this slot (the spell stays in your library)'; rm.onclick = (ev) => { ev.stopPropagation(); const prev = ld.spells[i]; setSlot(i, null); persist(); render(); toast('Slot emptied', () => { setSlot(i, prev); persist(); render(); }); }; r.appendChild(rm); }
		r.onclick = () => { V.sel = V.sel === i ? null : i; render(); };
		r.title = sp ? 'Drag to swap · click to select (then ⤵ on a spell puts it here)' : 'Drop a spell here, or click to select and use ⤵ on a spell';
		if(sp){ r.draggable = true; r.addEventListener('dragstart', (ev) => { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/x-sl-slot', String(i)); }); }
		r.addEventListener('dragover', (ev) => { const ty = ev.dataTransfer.types; if(ty.indexOf('text/x-sl-spell') < 0 && ty.indexOf('text/x-sl-slot') < 0) return; ev.preventDefault(); r.classList.add('drop'); });
		r.addEventListener('dragleave', () => r.classList.remove('drop'));
		r.addEventListener('drop', (ev) => {
			r.classList.remove('drop'); ev.preventDefault(); ev.stopPropagation();
			const id = ev.dataTransfer.getData('text/x-sl-spell'), from = parseInt(ev.dataTransfer.getData('text/x-sl-slot'), 10);
			if(id){ const e = byId(id); if(e){ equipSpell(e, i); persist(); render(); } }
			else if(!isNaN(from)){ swapSlots(from, i); persist(); render(); }
		});
		if(ult) { const wrap = h('div'); wrap.appendChild(r); wrap.appendChild(h('div', 'sl-ultnote', 'Ultimate slot: −30% mana · +30% damage · 10× cooldown')); return wrap; }
		return r;
	}

	/* ================================================================ actions */
	function slotMenu(anchor, e){
		if(V.sel != null){ equipSpell(e, V.sel); const s = V.sel; V.sel = null; persist(); render(); toast('"' + e.def.name + '" → slot ' + (s === ULT ? '0' : s + 1)); return; }
		const ld = viewLd();
		pop(anchor, (p) => {
			p.appendChild(h('h4', null, 'Put "' + esc(e.def.name) + '" in…'));
			for(let i = 0; i < SLOTS; i++){
				const sp = ld.spells[i];
				const row = h('div', 'row', '<b style="width:22px;color:' + (i === ULT ? '#ffcf66' : '#9fe6ff') + '">' + (i === ULT ? '⚡0' : i + 1) + '</b><span style="color:' + (sp ? '#cfd3ef' : 'rgba(255,255,255,.35)') + '">' + (sp ? esc(sp.name || (sp.weaponId || 'Weapon')) : 'empty') + '</span>');
				row.onclick = () => { closePops(); equipSpell(e, i); persist(); render(); };
				p.appendChild(row);
			}
		});
	}
	function editSpell(e){
		if(typeof MagicForge === 'undefined'){ toast('The Rune Forge failed to load — refresh the page'); return; }
		const spell = e ? clone(e.def) : ME().blankSpell('New spell');
		MagicForge.open({
			slot: -1, slotLabel: e ? 'Library' : 'New library spell', spell, profile: profile(),
			onSave: function(def){
				delete def.isUltimate; delete def.libId;
				if(e && byId(e.id)) updateEntry(e, def);
				else e = addEntry(def);
				persist();
			},
			onClear: function(){ if(e) setTimeout(() => askDelete(e), 0); },
			onProfileChange: function(mp){ ST().magicProfile = mp; persist(); },
			onClose: function(){ render(); }
		});
	}
	function duplicate(e){
		const d = clone(e.def); d.name = String(d.name || 'Spell').slice(0, 25) + ' (copy)';
		const n = addEntry(d, { tags: (e.tags || []).slice(), color: e.color });
		persist(); render(); toast('Duplicated — "' + d.name + '" is its own spell now');
		return n;
	}
	function askDelete(e){
		const u = uses(e.id);
		modal('Delete "' + (e.def.name || 'Spell') + '"?', u.n ? 'It is linked in <b>' + u.n + ' loadout' + (u.n === 1 ? '' : 's') + '</b> (' + u.names.map(esc).join(', ') + '). Deleting it also empties those slots. You can undo this right after.' : 'It is not in any loadout. You can undo this right after.', [
			{ label: 'Cancel' },
			{ label: 'Delete', cls: 'danger', fn: () => deleteEntry(e) }
		]);
	}
	function deleteEntry(e){
		const L = lib(), at = L.spells.indexOf(e); if(at < 0) return;
		const removed = [];
		for(const { arr, where } of slotArrays()) for(let i = 0; i < arr.length; i++) if(arr[i] && arr[i].libId === e.id){ removed.push({ where, i, sp: arr[i] }); arr[i] = null; }
		L.spells.splice(at, 1);
		persist(); render();
		toast('Deleted "' + (e.def.name || 'Spell') + '"', () => {
			L.spells.splice(Math.min(at, L.spells.length), 0, e);
			const S = ST();
			for(const r of removed){ const arr = r.where === 'cur' ? S.spells : r.where === 'trans' ? S.transformSpells : (S.loadouts[r.where] || {}).spells; if(arr && !arr[r.i]) arr[r.i] = r.sp; }
			persist(); render();
		});
	}
	function moreMenu(anchor, e){
		pop(anchor, (p) => {
			const row = (t, fn) => { const r = h('div', 'row', t); r.onclick = () => { closePops(); fn(); }; p.appendChild(r); };
			row('⧉ Duplicate as a separate spell', () => duplicate(e));
			row('✎ Rename', () => {
				const inp = h('input'); inp.value = e.def.name || '';
				modal('Rename spell', null, [{ label: 'Cancel' }, { label: 'Rename', cls: 'pri', fn: () => { const d = clone(e.def); d.name = inp.value.trim().slice(0, 32) || 'Spell'; updateEntry(e, d); persist(); render(); } }], inp);
				setTimeout(() => { inp.focus(); inp.select(); }, 0);
			});
			row('⇧ Share code', () => shareDialog('Share "' + (e.def.name || 'Spell') + '"', 'The same code the Rune Forge shares (⇄). Paste it into anyone\'s Spell Library or Rune Forge.', codeOfSpell(e)));
			row('↺ Versions (' + ((e.history || []).length) + ')', () => versions(e));
			row('<span style="color:#ff8f8f">🗑 Delete…</span>', () => askDelete(e));
		});
	}
	function versions(e){
		const box = h('div');
		if(!(e.history || []).length) box.appendChild(h('p', null, 'No earlier versions yet — every time you save a change, the version before it is kept here (the last ' + HISTORY + ').'));
		(e.history || []).forEach((v, k) => {
			const row = h('div', 'sl-ver'); const cv = h('canvas'); row.appendChild(cv);
			row.appendChild(h('div', null, '<b>' + esc(v.def.name || 'Spell') + '</b><br><span style="color:#9ea4c4">' + new Date(v.t).toLocaleString() + ' · ᚱ ' + Object.keys(v.def.nodes || {}).length + '</span>'));
			const b = h('button', 'sl-btn', 'Restore'); b.onclick = () => { updateEntry(e, v.def); persist(); render(); document.querySelectorAll('.sl-modal').forEach(n => n.remove()); toast('Restored — the version you replaced is in Versions too'); };
			row.appendChild(b); box.appendChild(row); requestAnimationFrame(() => drawSigil(cv, v.def, { mini: true }));
		});
		modal('Versions of "' + (e.def.name || 'Spell') + '"', null, [{ label: 'Close' }], box);
	}
	function shareDialog(title, text, code){
		const ta = h('textarea'); ta.value = code; ta.readOnly = true;
		modal(title, text, [{ label: 'Close' }, { label: 'Copy code', cls: 'pri', keep: true, fn: () => { ta.select(); copyText(code); toast('Code copied'); } }], ta);
		setTimeout(() => ta.select(), 0);
	}
	function importDialog(){
		const ta = h('textarea'); ta.placeholder = 'Paste a spell code (MR1:…), a spell bundle (MRB1:…) or a loadout code (MRL1:…)';
		modal('Import into your library', 'Spells are added to your library (spells you already have are recognised, not doubled). A loadout code also creates the loadout.', [
			{ label: 'Cancel' },
			{ label: 'Import', cls: 'pri', keep: true, fn: (bg) => {
				const r = readCode(ta.value);
				if(!r){ toast('⚠ That code could not be read'); return false; }
				const L = lib(); let added = 0, had = 0; const map = new Map();
				for(const s of r.spells){
					const before = L.spells.length; const e = link(s.def);
					if(L.spells.length > before){ added++; if(s.tags) for(const t of s.tags){ if(!L.tags.some(x => x.name === t)) L.tags.push({ name: t, color: LABELS[L.tags.length % LABELS.length] }); if(e.tags.indexOf(t) < 0) e.tags.push(t); } if(s.color) e.color = s.color; } else had++;
					map.set(s.def, e);
				}
				let msg = added + ' spell' + (added === 1 ? '' : 's') + ' added' + (had ? ' · ' + had + ' already in your library' : '');
				if(r.loadout){
					const S = ST(), spells = r.loadout.slots.map((s, i) => s && s.spell ? slotCopy(map.get(s.spell), i) : s && s.weapon ? clone(s.weapon) : null);
					S.loadouts.push(Object.assign({ name: r.loadout.name, type: r.loadout.type, spells }, typeof snapshotLoadoutExtras === 'function' ? snapshotLoadoutExtras() : {}));
					V.ld = S.loadouts.length - 1; msg += ' · loadout "' + r.loadout.name + '" created';
				}
				persist(); render(); bg.remove(); toast(msg);
			} }
		], ta);
		setTimeout(() => ta.focus(), 0);
	}
	/* ---------------- tags ---------------- */
	function tagSpell(anchor, e){
		const L = lib();
		pop(anchor, (p) => {
			p.appendChild(h('h4', null, 'Colour label'));
			const sw = h('div', 'sw');
			const none = h('i'); none.style.cssText = 'background:transparent;border:2px dashed rgba(255,255,255,.3)'; none.title = 'None'; if(!e.color) none.classList.add('on'); none.onclick = () => { e.color = null; persist(); render(); closePops(); }; sw.appendChild(none);
			for(const c of LABELS){ const i = h('i'); i.style.background = c; if(e.color === c) i.classList.add('on'); i.onclick = () => { e.color = c; persist(); render(); closePops(); }; sw.appendChild(i); }
			p.appendChild(sw);
			p.appendChild(h('h4', null, 'Tags'));
			if(!L.tags.length) p.appendChild(h('div', null, '<span style="color:#9ea4c4">No tags yet — make one below.</span>'));
			for(const t of L.tags){
				const on = (e.tags || []).indexOf(t.name) >= 0;
				const r = h('div', 'row', '<input type="checkbox"' + (on ? ' checked' : '') + ' style="width:auto"><i style="width:9px;height:9px;border-radius:50%;background:' + t.color + '"></i>' + esc(t.name));
				r.onclick = (ev) => { ev.preventDefault(); e.tags = e.tags || []; const k = e.tags.indexOf(t.name); if(k >= 0) e.tags.splice(k, 1); else e.tags.push(t.name); persist(); r.querySelector('input').checked = k < 0; renderGrid(); };
				p.appendChild(r);
			}
			const inp = h('input'); inp.placeholder = '＋ New tag, then Enter'; inp.style.marginTop = '6px';
			inp.onkeydown = (ev) => { if(ev.key !== 'Enter') return; const n = inp.value.trim().slice(0, 18); if(!n) return; if(!L.tags.some(x => x.name === n)) L.tags.push({ name: n, color: LABELS[L.tags.length % LABELS.length] }); e.tags = e.tags || []; if(e.tags.indexOf(n) < 0) e.tags.push(n); persist(); closePops(); render(); };
			p.appendChild(inp);
		});
	}
	function newTag(anchor){
		const L = lib();
		pop(anchor, (p) => {
			p.appendChild(h('h4', null, 'New tag'));
			const inp = h('input'); inp.placeholder = 'Name (e.g. PvP, Boss, Combo)'; p.appendChild(inp);
			let col = LABELS[L.tags.length % LABELS.length];
			const sw = h('div', 'sw'); for(const c of LABELS){ const i = h('i'); i.style.background = c; if(c === col) i.classList.add('on'); i.onclick = () => { col = c; sw.querySelectorAll('i').forEach(n => n.classList.remove('on')); i.classList.add('on'); }; sw.appendChild(i); } p.appendChild(sw);
			const ok = h('button', 'sl-btn pri', 'Create'); ok.onclick = () => { const n = inp.value.trim().slice(0, 18); if(!n) return; if(!L.tags.some(x => x.name === n)) L.tags.push({ name: n, color: col }); persist(); closePops(); render(); };
			inp.onkeydown = (ev) => { if(ev.key === 'Enter') ok.onclick(); };
			p.appendChild(ok); setTimeout(() => inp.focus(), 0);
		});
	}
	function tagMenu(anchor, t){
		const L = lib();
		pop(anchor, (p) => {
			p.appendChild(h('h4', null, 'Tag "' + esc(t.name) + '"'));
			const inp = h('input'); inp.value = t.name; p.appendChild(inp);
			const sw = h('div', 'sw'); for(const c of LABELS){ const i = h('i'); i.style.background = c; if(c === t.color) i.classList.add('on'); i.onclick = () => { t.color = c; persist(); render(); }; sw.appendChild(i); } p.appendChild(sw);
			const save = h('button', 'sl-btn', 'Rename'); save.onclick = () => { const n = inp.value.trim().slice(0, 18); if(!n || n === t.name) return; for(const e of L.spells){ const k = (e.tags || []).indexOf(t.name); if(k >= 0) e.tags[k] = n; } if(V.tag === t.name) V.tag = n; t.name = n; persist(); closePops(); render(); };
			const del = h('button', 'sl-btn danger', 'Delete tag'); del.style.marginLeft = '6px'; del.onclick = () => { for(const e of L.spells) e.tags = (e.tags || []).filter(x => x !== t.name); L.tags.splice(L.tags.indexOf(t), 1); if(V.tag === t.name) V.tag = null; persist(); closePops(); render(); };
			p.appendChild(save); p.appendChild(del);
		});
	}
	/* ---------------- loadouts ---------------- */
	function newLoadoutMenu(anchor){
		pop(anchor, (p) => {
			const S = ST();
			const row = (t, fn) => { const r = h('div', 'row', t); r.onclick = () => { closePops(); fn(); }; p.appendChild(r); };
			const make = (type, spells, name) => { S.loadouts.push(Object.assign({ name, type, spells }, typeof snapshotLoadoutExtras === 'function' ? snapshotLoadoutExtras() : {})); V.ld = S.loadouts.length - 1; persist(); render(); };
			row('＋ Empty loadout', () => make('standard', new Array(SLOTS).fill(null), 'Loadout ' + (S.loadouts.length + 1)));
			row('⚡ Empty transformation loadout', () => make('transformation', new Array(SLOTS).fill(null), 'Transform ' + (S.loadouts.filter(l => l.type === 'transformation').length + 1)));
			row('⧉ Copy of "' + esc(viewLd().name) + '"', () => make(viewLd().type || 'standard', clone(viewLd().spells), String(viewLd().name).slice(0, 24) + ' (copy)'));
		});
	}
	function loadoutMenu(anchor, idx){
		const S = ST(), ld = S.loadouts[idx];
		pop(anchor, (p) => {
			const row = (t, fn) => { const r = h('div', 'row', t); r.onclick = () => { closePops(); fn(); }; p.appendChild(r); };
			row('⧉ Duplicate', () => { S.loadouts.push(Object.assign(clone(ld), { name: String(ld.name).slice(0, 24) + ' (copy)' })); V.ld = S.loadouts.length - 1; persist(); render(); });
			row('⇧ Share loadout code', () => shareDialog('Share loadout "' + ld.name + '"', 'Holds every spell and weapon in it. Pasting it (⇩ Import code) adds the spells to the library and creates the loadout.', codeOfLoadout(ld)));
			row('◀ Move left', () => { if(idx > 0) moveLd(idx, idx - 1); });
			row('▶ Move right', () => { if(idx < S.loadouts.length - 1) moveLd(idx, idx + 1); });
			row('<span style="color:#ff8f8f">🗑 Delete loadout…</span>', () => {
				if(ld.type !== 'transformation' && S.loadouts.filter(l => l.type !== 'transformation').length <= 1){ toast('You must keep at least one standard loadout'); return; }
				modal('Delete loadout "' + ld.name + '"?', 'Its spells stay in your library. You can undo this right after.', [{ label: 'Cancel' }, { label: 'Delete', cls: 'danger', fn: () => {
					const wasActive = S.activeLoadoutIdx === idx;
					S.loadouts.splice(idx, 1);
					if(S.activeLoadoutIdx > idx) S.activeLoadoutIdx--;
					if(wasActive){ const k = S.loadouts.findIndex(l => l.type !== 'transformation'); equipLoadout(k); }
					V.ld = Math.max(0, S.activeLoadoutIdx); persist(); render();
					toast('Deleted loadout "' + ld.name + '"', () => { S.loadouts.splice(idx, 0, ld); if(S.activeLoadoutIdx >= idx && !wasActive) S.activeLoadoutIdx++; if(wasActive) equipLoadout(idx); V.ld = idx; persist(); render(); });
				} }]);
			});
		});
	}
	function moveLd(a, b){
		const S = ST(); const [ld] = S.loadouts.splice(a, 1); S.loadouts.splice(b, 0, ld);
		if(S.activeLoadoutIdx === a) S.activeLoadoutIdx = b; else if(S.activeLoadoutIdx === b) S.activeLoadoutIdx = a;
		V.ld = b; persist(); render();
	}

	/* ================================================================ open / close */
	function onKey(e){
		if(!V.open) return;
		if(e.key === 'Escape' && !document.querySelector('.mf-root') && !document.querySelector('.sl-modal') && !document.querySelector('.sl-pop')) close();
		else if(e.key === 'Escape'){ const m = document.querySelector('.sl-modal'); if(m && !document.querySelector('.mf-root')) m.remove(); else closePops(); }
	}
	function open(){
		if(!ST() || !ME()) return;
		css();
		ensure(); if(typeof saveState === 'function') saveState();
		const L = lib(); V.sort = (L.view && L.view.sort) || 'recent';
		V.ld = Math.max(0, ST().activeLoadoutIdx); V.sel = null;
		if(!V.el){ V.el = h('div'); V.el.id = 'slib'; }
		document.body.appendChild(V.el);
		V.open = true;
		document.addEventListener('keydown', onKey, true);
		render();
	}
	function close(){
		V.open = false; closePops();
		document.removeEventListener('keydown', onKey, true);
		if(V.el && V.el.parentNode) V.el.parentNode.removeChild(V.el);
		persist();
		if(typeof renderStats === 'function') renderStats();
		if(typeof renderVowSlots === 'function') renderVowSlots();
	}

	// adopt every spell into the library as soon as the page has its save
	function boot(){ try { if(ensure() && typeof saveState === 'function') saveState(); } catch(e){ console.warn('[spell-library] adopt failed', e); } }
	if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);

	root.SpellLibrary = { open, close, ensure, onSlotStore, afterSlotStore, readCode, codeOfLoadout, codeOfBundle, drawSigil, byId, _lib: lib, _V: V };
})(window);
