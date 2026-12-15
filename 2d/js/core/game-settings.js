/*
 * GAME SETTINGS — quality-of-life options shared by the menu, the inventory and the game.
 * -------------------------------------------------------------------------
 *   GameSettings.get() / set(patch)    saved in localStorage magicBattle_gameSettings
 *   GameSettings.open(tab)             the settings window: Controls · Accessibility · Save & Data
 *   GameSettings.pauseMenu()           the pause menu (Esc in a run): Resume · Options · Back up save · Leave
 *   GameSettings.deathRecap(...)       the recap after a defeat, with Retry
 *   GameSettings.hints.once(id, text)  a first-time tip, shown once ever
 *   GameSettings.saveCode() / restore  the whole save as a text code
 *   RunStats                           kills, damage dealt and taken in this run (for the recap)
 * What it applies by itself on every page that loads it: the key remap (the game still listens to its default keys, a
 * rebound key is turned into the default one before the page sees it), the screen-shake scale, reduced motion, the
 * colour-blind assist, the HUD size, and the little "Saved" flash when the player's save is written.
 */
(function(){
	'use strict';
	const STORE = 'magicBattle_gameSettings';
	const SEEN = 'magicBattle_hintsSeen';

	/* every action a player can rebind: the key the game listens to by default, and its default controller button */
	const ACTIONS = [
		{ id: 'left',      label: 'Move left',           key: 'a',     pad: null },
		{ id: 'right',     label: 'Move right',          key: 'd',     pad: null },
		{ id: 'up',        label: 'Up / climb / aim up', key: 'w',     pad: null },
		{ id: 'down',      label: 'Down / aim down',     key: 's',     pad: null },
		{ id: 'jump',      label: 'Jump',                key: ' ',     pad: 0 },
		{ id: 'dash',      label: 'Dash',                key: 'shift', pad: 1 },
		{ id: 'special',   label: 'Interact / special',  key: 'e',     pad: 2 },
		{ id: 'swap',      label: 'Swap hand',           key: 'q',     pad: 3 },
		{ id: 'innate',    label: 'Innate hands',        key: 'f',     pad: 10 },
		{ id: 'inventory', label: 'Inventory',           key: 'm',     pad: 8 },
		{ id: 'backstep',  label: 'Lightstep backstep',  key: 'b',     pad: 11 },
		{ id: 'attack',    label: 'Attack (key)',        key: 'j',     pad: null }
	];
	const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L-Stick', 'R-Stick', 'D-Up', 'D-Down', 'D-Left', 'D-Right', 'Home'];
	const PAD_FIXED = new Set([4, 5, 6, 7, 12, 13, 14, 15]);      // shoulder, trigger and D-pad buttons keep their jobs
	const DEFAULTS = {
		keys: {},                       // action id → key
		pad: { aim: 1, dead: 0.22, buttons: {} },
		a11y: { shake: 1, motion: false, cb: 'off', ui: 1, hints: true, tips: true, savedFlash: true },
		loot: { highlight: 'common', salvageBelow: 'none' }
	};
	const clone = (o) => JSON.parse(JSON.stringify(o));
	const norm = (k) => k === ' ' || k === 'Spacebar' ? 'space' : String(k == null ? '' : k).toLowerCase();
	const keyName = (k) => { k = norm(k); return k === 'space' ? 'Space' : k === 'shift' ? 'Shift' : k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1); };

	let cache = null;
	function merge(base, over){ for(const k in over){ if(over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') merge(base[k], over[k]); else base[k] = over[k]; } return base; }
	function get(){
		if(cache) return cache;
		let raw = {}; try { raw = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch(e){}
		return (cache = merge(clone(DEFAULTS), raw));
	}
	function set(patch){
		const s = merge(get(), patch || {});
		cache = s;
		try { localStorage.setItem(STORE, JSON.stringify(s)); } catch(e){}
		applyAll();
		return s;
	}
	window.addEventListener('storage', (e) => { if(e.key === STORE){ cache = null; applyAll(); } });

	/* ---------------------------------------------------------------- key remap
	   The pages keep listening to the default keys. A rebound physical key is stopped before they see it and re-sent as the default
	   key of its action; the default key of a rebound action is ignored (unless another action took that key over). */
	let forward = {}, disabled = new Set();
	function buildRemap(){
		forward = {}; disabled = new Set();
		const keys = get().keys || {};
		const taken = new Set();
		for(const a of ACTIONS){
			const chosen = keys[a.id];
			if(chosen && norm(chosen) !== norm(a.key)){ forward[norm(chosen)] = a.key; taken.add(norm(chosen)); }
		}
		for(const a of ACTIONS){ if(keys[a.id] && norm(keys[a.id]) !== norm(a.key) && !taken.has(norm(a.key))) disabled.add(norm(a.key)); }
	}
	const typing = (t) => !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
	let capturing = null;      // a "press a key" prompt in the settings window
	function onKey(e){
		if(!e.isTrusted) return;
		if(capturing){
			if(e.type === 'keydown'){ e.preventDefault(); e.stopImmediatePropagation(); const fn = capturing; capturing = null; fn(e.key); }
			return;
		}
		if(typing(e.target)) return;
		const pk = norm(e.key);
		if(forward[pk] !== undefined){
			e.stopImmediatePropagation(); e.preventDefault();
			const k = forward[pk];
			window.dispatchEvent(new KeyboardEvent(e.type, { key: k, code: k === ' ' ? 'Space' : k === 'shift' ? 'ShiftLeft' : 'Key' + String(k).toUpperCase(), repeat: e.repeat, bubbles: true, cancelable: true }));
		} else if(disabled.has(pk)){ e.stopImmediatePropagation(); }
	}
	window.addEventListener('keydown', onKey, true);
	window.addEventListener('keyup', onKey, true);

	/* what the controller script reads */
	function padMap(){      // button index → key
		const out = {}, pb = get().pad.buttons || {};
		for(const a of ACTIONS){ if(a.pad == null) continue; const idx = pb[a.id] != null ? pb[a.id] : a.pad; out[idx] = a.key; }
		out[9] = 'Escape';
		return out;
	}

	/* ---------------------------------------------------------------- accessibility */
	function cbMatrix(kind){
		if(kind === 'protan' || kind === 'deutan') return '1 0 0 0 0  0 1 0 0 0  0.7 -0.7 1 0 0  0 0 0 1 0';
		if(kind === 'tritan') return '1 0 0 0 0  0 1 0 0 0  -0.5 0.7 0.8 0 0  0 0 0 1 0';
		return null;
	}
	function ensureSvg(){
		if(document.getElementById('gsCb')) return;
		const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.style.cssText = 'position:absolute;pointer-events:none';
		s.innerHTML = '<filter id="gsCb" color-interpolation-filters="sRGB"><feColorMatrix id="gsCbM" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0"/></filter>';
		document.body.appendChild(s);
	}
	function applyA11y(){
		if(!document.body) return;
		const a = get().a11y;
		document.body.classList.toggle('gs-reduce-motion', !!a.motion);
		const m = cbMatrix(a.cb);
		const target = document.getElementById('game');
		if(m){ ensureSvg(); document.getElementById('gsCbM').setAttribute('values', m); document.documentElement.style.setProperty('--gs-filter', 'url(#gsCb)'); if(target) target.style.filter = 'url(#gsCb)'; }
		else { if(target && target.style.filter.indexOf('gsCb') >= 0) target.style.filter = ''; }
		const ui = Math.max(0.8, Math.min(1.6, +a.ui || 1));
		for(const sel of ['#hotbar', '#gsHints', '#hud', '#dungeonName']){ const el = document.querySelector(sel); if(el){ el.style.zoom = ui === 1 ? '' : String(ui); } }
		applyHints();
	}
	/* screen shake: the game's shakeScreen(intensity, duration) is scaled (or switched off) */
	function wrapShake(){
		if(typeof window.shakeScreen !== 'function' || window.shakeScreen.__gs) return;
		const orig = window.shakeScreen;
		window.shakeScreen = function(i, d){ const k = get().a11y.shake; if(!(k > 0)) return; return orig.call(this, i * k, d); };
		window.shakeScreen.__gs = true;
		try { shakeScreen = window.shakeScreen; } catch(e){}      // the page's own function declaration
	}

	/* ---------------------------------------------------------------- styles */
	function css(){
		if(document.getElementById('gsStyle')) return;
		const s = document.createElement('style'); s.id = 'gsStyle';
		s.textContent = `
body.gs-reduce-motion *, body.gs-reduce-motion *::before, body.gs-reduce-motion *::after { animation: none !important; transition-duration: .01s !important; }
.gs-ov { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center; background: rgba(3,2,8,.78); padding: 16px; animation: gsFade .2s ease-out; }
@keyframes gsFade { from { opacity: 0; } } @keyframes gsRise { from { opacity: 0; transform: translateY(14px) scale(.97); } }
.gs-win { width: min(720px, 100%); max-height: 92vh; display: flex; flex-direction: column; color: #f1ecff; font: 14px 'Alegreya Sans','Segoe UI',Arial,sans-serif; animation: gsRise .3s cubic-bezier(.2,.8,.2,1);
	background: linear-gradient(180deg, rgba(26,18,48,.98), rgba(7,5,14,.99)); border: 2px solid #d9b95f; border-top-color: #f3dc92; border-left-color: #f3dc92; border-bottom-color: #a8872f; border-right-color: #a8872f;
	box-shadow: inset 0 0 0 1px #000, inset 0 0 40px rgba(0,0,0,.6), 0 20px 50px rgba(0,0,0,.7);
	clip-path: polygon(14px 0,calc(100% - 14px) 0,100% 14px,100% calc(100% - 14px),calc(100% - 14px) 100%,14px 100%,0 calc(100% - 14px),0 14px); }
.gs-win h2 { margin: 0; padding: 14px 20px 8px; font: 900 18px Cinzel,Georgia,serif; letter-spacing: .2em; text-transform: uppercase; color: #f3dc92; text-shadow: 0 2px 0 #2a1d05; }
.gs-tabs { display: flex; gap: 6px; padding: 0 20px 10px; border-bottom: 2px solid rgba(217,185,95,.5); flex-wrap: wrap; }
.gs-body { padding: 14px 20px; overflow-y: auto; flex: 1; }
.gs-foot { display: flex; gap: 10px; justify-content: flex-end; padding: 10px 20px 14px; border-top: 1px solid rgba(217,185,95,.3); flex-wrap: wrap; }
.gs-btn { position: relative; isolation: isolate; border: none; background: none; color: #fff; padding: 7px 18px; font: 700 12px Cinzel,Georgia,serif; letter-spacing: .1em; text-transform: uppercase; cursor: pointer; text-shadow: 0 1px 2px #000; }
.gs-btn::before { content: ""; position: absolute; inset: 0; z-index: -1; transform: skewX(-14deg); background: linear-gradient(rgba(255,255,255,.16), rgba(255,255,255,.02) 50%, rgba(0,0,0,.22) 51%, rgba(0,0,0,.3)), linear-gradient(90deg, #0d0a18, #241b3d); border: 1px solid #d9b95f; border-top-color: #f3dc92; border-bottom-color: #a8872f; box-shadow: 0 0 0 1px rgba(0,0,0,.85), 0 3px 8px rgba(0,0,0,.55); }
.gs-btn:hover::before, .gs-btn:focus-visible::before { filter: brightness(1.4); }
.gs-btn.on::before, .gs-btn.primary::before { background: linear-gradient(rgba(255,255,255,.36), rgba(255,255,255,.04) 50%, rgba(0,0,0,.22) 51%, rgba(0,0,0,.3)), linear-gradient(90deg, #3a2c8f, #6c5ce7 55%, #8f82ff); box-shadow: 0 0 0 1px rgba(0,0,0,.85), 0 0 12px rgba(169,156,255,.55); }
.gs-btn.danger::before { background: linear-gradient(rgba(255,255,255,.3), rgba(255,255,255,.03) 50%, rgba(0,0,0,.22) 51%, rgba(0,0,0,.3)), linear-gradient(90deg, #5a1414, #b3261e 60%, #e0392d); }
.gs-btn.small { padding: 4px 12px; font-size: 11px; }
.gs-sec { margin: 14px 0 6px; font: 900 11px Cinzel,Georgia,serif; letter-spacing: .2em; text-transform: uppercase; color: #f3dc92; display: flex; align-items: center; gap: 10px; }
.gs-sec::after { content: ""; flex: 1; height: 2px; background: linear-gradient(90deg, #d9b95f, transparent); }
.gs-sec:first-child { margin-top: 0; }
.gs-row { display: flex; align-items: center; gap: 12px; padding: 5px 0; border-bottom: 1px solid rgba(255,255,255,.05); }
.gs-row > .lbl { flex: 1; } .gs-row small { display: block; color: #b3a9d4; font-size: 12px; }
.gs-key { min-width: 96px; text-align: center; padding: 4px 10px; background: #0a0716; border: 1px solid #a8872f; color: #f3dc92; font: 700 12px 'Alegreya Sans',sans-serif; cursor: pointer; }
.gs-key:hover, .gs-key.wait { border-color: #f3dc92; background: #1c1534; box-shadow: 0 0 10px rgba(243,220,146,.3); }
.gs-key.wait { animation: gsBlink .8s infinite; } @keyframes gsBlink { 50% { opacity: .55; } }
.gs-win select, .gs-win textarea { background: #0a0716; color: #f1ecff; border: 1px solid #a8872f; padding: 5px 8px; font: 13px 'Alegreya Sans',sans-serif; }
.gs-win textarea { width: 100%; height: 96px; resize: vertical; font: 11px Consolas,monospace; }
.gs-win input[type=range] { width: 170px; accent-color: #a99cff; } .gs-win input[type=checkbox] { width: 18px; height: 18px; accent-color: #a99cff; }
.gs-msg { margin-top: 8px; color: #b9e8c8; font-size: 13px; min-height: 18px; }
.gs-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin: 6px 0 4px; }
.gs-stat { padding: 8px 10px; background: rgba(7,5,14,.7); border: 1px solid rgba(217,185,95,.35); text-align: center; }
.gs-stat b { display: block; font: 900 20px Cinzel,Georgia,serif; color: #f3dc92; } .gs-stat small { color: #b3a9d4; font: 700 10px Cinzel,serif; letter-spacing: .14em; text-transform: uppercase; }
.gs-menu { width: min(380px, 100%); } .gs-menu .gs-body { display: flex; flex-direction: column; gap: 10px; align-items: stretch; } .gs-menu .gs-btn { padding: 11px 18px; font-size: 13px; text-align: center; }
.gs-toast { position: fixed; left: 50%; top: 62px; transform: translateX(-50%); z-index: 100001; max-width: min(520px, 92vw); padding: 9px 18px; text-align: center; pointer-events: none;
	font: 700 13px 'Alegreya Sans',sans-serif; color: #f1ecff; background: linear-gradient(180deg, rgba(26,18,48,.97), rgba(7,5,14,.97)); border: 2px solid #d9b95f; border-bottom-color: #a8872f; box-shadow: 0 6px 18px rgba(0,0,0,.6); animation: gsRise .35s ease-out; transition: opacity .5s; }
.gs-toast b { color: #f3dc92; font-family: Cinzel,Georgia,serif; letter-spacing: .06em; }
.gs-saved { position: fixed; right: 14px; bottom: 12px; z-index: 99990; padding: 3px 12px 3px 10px; pointer-events: none; font: 700 11px Cinzel,Georgia,serif; letter-spacing: .12em; text-transform: uppercase; color: #cfe8d6; background: rgba(7,5,14,.82); border: 1px solid rgba(143,240,192,.5); opacity: 0; transition: opacity .3s; }
.gs-saved.show { opacity: 1; } .gs-saved::before { content: ""; display: inline-block; width: 7px; height: 7px; margin-right: 7px; background: #8ff0c0; transform: rotate(45deg); box-shadow: 0 0 6px #8ff0c0; }
#gsHints { position: fixed; left: 10px; top: 54px; z-index: 50; display: flex; flex-wrap: wrap; gap: 5px 7px; max-width: min(620px, 56vw); pointer-events: none; transform-origin: top left; }
#gsHints i { font-style: normal; display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px 2px 3px; background: rgba(7,5,14,.72); border: 1px solid rgba(217,185,95,.35); color: #e9e2ff; font: 600 11.5px 'Alegreya Sans',sans-serif; }
#gsHints kbd { min-width: 20px; padding: 1px 5px; text-align: center; font: 700 11px 'Alegreya Sans',sans-serif; color: #1a1305; background: linear-gradient(#fff3c4, #d9b95f); border: 1px solid #5a4410; }
#gsHints.pad kbd { border-radius: 50%; min-width: 20px; padding: 1px 3px; background: linear-gradient(#e6e0ff, #a99cff); border-color: #2a2060; }
`;
		document.head.appendChild(s);
	}

	/* ---------------------------------------------------------------- small UI helpers */
	function h(tag, cls, html){ const e = document.createElement(tag); if(cls) e.className = cls; if(html != null) e.innerHTML = html; return e; }
	const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
	function toast(html, ms){
		css();
		const t = h('div', 'gs-toast', html);
		document.body.appendChild(t);
		setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 600); }, ms || 3800);
	}
	let flashEl = null, flashT = 0, lastSaved = 0;
	function flashSaved(){
		if(!get().a11y.savedFlash || !document.body) return;
		css();
		if(!flashEl){ flashEl = h('div', 'gs-saved', 'Saved'); document.body.appendChild(flashEl); }
		lastSaved = Date.now();
		flashEl.classList.add('show');
		clearTimeout(flashT); flashT = setTimeout(() => flashEl.classList.remove('show'), 1500);
	}
	/* the "Saved" flash: whenever the player's save is written (debounced, since a save can write several times in a row) */
	(function(){
		const orig = Storage.prototype.setItem; let t = 0;
		Storage.prototype.setItem = function(k, v){
			const r = orig.apply(this, arguments);
			if(this === window.localStorage && k === 'magicBattle_playerData'){ clearTimeout(t); t = setTimeout(flashSaved, 350); }
			return r;
		};
	})();

	/* ---------------------------------------------------------------- the settings window */
	let win = null;
	function close(){ if(win){ capturing = null; padCapture = null; win.remove(); win = null; document.removeEventListener('keydown', onWinKey, true); if(onClose) onClose(); onClose = null; } }
	let onClose = null;
	function onWinKey(e){ if(e.key === 'Escape' && !capturing && !padCapture){ e.preventDefault(); e.stopImmediatePropagation(); close(); } }
	function frame(title, cls){
		css();
		const ov = h('div', 'gs-ov');
		const w = h('div', 'gs-win ' + (cls || ''));
		w.innerHTML = '<h2>' + esc(title) + '</h2>';
		ov.appendChild(w);
		document.body.appendChild(ov);
		return { ov, w };
	}

	let padCapture = null;
	function open(tab, opts){
		close();
		onClose = opts && opts.onClose;
		const f = frame('Settings'); win = f.ov;
		document.addEventListener('keydown', onWinKey, true);
		f.ov.addEventListener('mousedown', (e) => { if(e.target === f.ov) close(); });
		const tabs = h('div', 'gs-tabs'), body = h('div', 'gs-body'), foot = h('div', 'gs-foot');
		f.w.appendChild(tabs); f.w.appendChild(body); f.w.appendChild(foot);
		const TABS = [['controls', 'Controls'], ['access', 'Accessibility'], ['loot', 'Loot'], ['data', 'Save & Data']];
		let cur = tab || 'controls';
		const draw = () => {
			tabs.innerHTML = '';
			for(const [id, name] of TABS){ const b = h('button', 'gs-btn' + (id === cur ? ' on' : ''), name); b.addEventListener('click', () => { cur = id; draw(); }); tabs.appendChild(b); }
			body.innerHTML = '';
			(cur === 'controls' ? drawControls : cur === 'access' ? drawAccess : cur === 'loot' ? drawLoot : drawData)(body, draw);
		};
		const closeBtn = h('button', 'gs-btn primary', 'Done'); closeBtn.addEventListener('click', close);
		foot.appendChild(closeBtn);
		draw();
		setTimeout(() => closeBtn.focus(), 30);
	}
	function row(label, small, ctl){
		const r = h('div', 'gs-row');
		const l = h('div', 'lbl', esc(label) + (small ? '<small>' + esc(small) + '</small>' : ''));
		r.appendChild(l); if(ctl) r.appendChild(ctl);
		return r;
	}
	function drawControls(body, redraw){
		const S = get();
		body.appendChild(h('div', 'gs-sec', 'Keyboard'));
		const note = h('div', 'gs-msg'); note.style.color = '#b3a9d4';
		note.textContent = 'Click a key, then press the new one. Mouse: left click casts or attacks, right click guards.';
		body.appendChild(note);
		for(const a of ACTIONS){
			const cur = (S.keys && S.keys[a.id]) || a.key;
			const b = h('button', 'gs-key', esc(keyName(cur)));
			b.addEventListener('click', () => {
				b.classList.add('wait'); b.textContent = 'Press a key…';
				capturing = (k) => {
					b.classList.remove('wait');
					if(k === 'Escape'){ b.textContent = keyName(cur); return; }
					const nk = norm(k) === 'space' ? ' ' : (norm(k).length === 1 ? norm(k) : norm(k));
					const keys = Object.assign({}, get().keys);
					for(const o of ACTIONS){ if(o.id !== a.id && norm(keys[o.id] || o.key) === norm(nk)) keys[o.id] = cur; }      // taking another action's key swaps them
					keys[a.id] = nk;
					const clean = {}; for(const o of ACTIONS) if(norm(keys[o.id] || o.key) !== norm(o.key)) clean[o.id] = keys[o.id];
					cache = Object.assign(get(), { keys: clean }); try { localStorage.setItem(STORE, JSON.stringify(cache)); } catch(e){}
					buildRemap(); redraw();
				};
			});
			body.appendChild(row(a.label, null, b));
		}
		body.appendChild(h('div', 'gs-sec', 'Controller'));
		const pn = h('div', 'gs-msg'); pn.style.color = '#b3a9d4';
		pn.innerHTML = 'Right stick aims, RT casts or attacks, LT guards, LB / RB change spell, D-pad moves. Click a button, then press the new one on your controller.';
		body.appendChild(pn);
		for(const a of ACTIONS){
			if(a.pad == null) continue;
			const idx = S.pad.buttons[a.id] != null ? S.pad.buttons[a.id] : a.pad;
			const b = h('button', 'gs-key', esc(PAD_NAMES[idx] || 'Button ' + idx));
			b.addEventListener('click', () => {
				b.classList.add('wait'); b.textContent = 'Press a button…';
				const start = performance.now();
				padCapture = setInterval(() => {
					if(performance.now() - start > 8000){ clearInterval(padCapture); padCapture = null; redraw(); return; }
					const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(g => g && g.connected);
					if(!gp) return;
					for(let i = 0; i < gp.buttons.length; i++){
						if(gp.buttons[i].pressed && !PAD_FIXED.has(i) && i !== 9){
							clearInterval(padCapture); padCapture = null;
							const pb = Object.assign({}, get().pad.buttons);
							for(const o of ACTIONS){ if(o.pad != null && o.id !== a.id && (pb[o.id] != null ? pb[o.id] : o.pad) === i) pb[o.id] = idx; }      // swap with the action that had it
							pb[a.id] = i;
							set({ pad: { buttons: pb } });
							setTimeout(redraw, 250);
							return;
						}
					}
				}, 60);
			});
			body.appendChild(row(a.label, null, b));
		}
		const aim = h('input'); aim.type = 'range'; aim.min = 0.6; aim.max = 1.6; aim.step = 0.05; aim.value = S.pad.aim;
		aim.addEventListener('input', () => set({ pad: { aim: +aim.value } }));
		body.appendChild(row('Aim reach', 'How far the reticle sits from you (right stick).', aim));
		const dz = h('input'); dz.type = 'range'; dz.min = 0.08; dz.max = 0.5; dz.step = 0.02; dz.value = S.pad.dead;
		dz.addEventListener('input', () => set({ pad: { dead: +dz.value } }));
		body.appendChild(row('Stick dead zone', 'Raise it if the character drifts without input.', dz));
		const reset = h('button', 'gs-btn small danger', 'Reset all controls');
		reset.style.marginTop = '12px';
		reset.addEventListener('click', () => { cache = Object.assign(get(), { keys: {}, pad: { aim: 1, dead: 0.22, buttons: {} } }); try { localStorage.setItem(STORE, JSON.stringify(cache)); } catch(e){} buildRemap(); redraw(); });
		body.appendChild(reset);
	}
	function sel(opts, val, onChange){
		const s = h('select'); for(const [v, l] of opts){ const o = h('option', null, esc(l)); o.value = v; if(String(v) === String(val)) o.selected = true; s.appendChild(o); }
		s.addEventListener('change', () => onChange(s.value)); return s;
	}
	function chk(val, onChange){ const c = h('input'); c.type = 'checkbox'; c.checked = !!val; c.addEventListener('change', () => onChange(c.checked)); return c; }
	function drawAccess(body){
		const A = get().a11y;
		body.appendChild(h('div', 'gs-sec', 'Motion and light'));
		body.appendChild(row('Screen shake', 'Hits and big attacks shake the screen.', sel([[1, 'Full'], [0.5, 'Reduced'], [0, 'Off']], A.shake, v => set({ a11y: { shake: +v } }))));
		body.appendChild(row('Reduce motion', 'Turns off menu animations, drifting art and pulsing glows.', chk(A.motion, v => set({ a11y: { motion: v } }))));
		body.appendChild(h('div', 'gs-sec', 'Colour and size'));
		body.appendChild(row('Colour-blind assist', 'Shifts colours that are hard to tell apart onto a blue / yellow difference (experimental).', sel([['off', 'Off'], ['protan', 'Red-weak (protan)'], ['deutan', 'Green-weak (deutan)'], ['tritan', 'Blue-weak (tritan)']], A.cb, v => set({ a11y: { cb: v } }))));
		body.appendChild(row('HUD size', 'The hotbar and the on-screen hints in a run.', sel([[0.9, 'Small'], [1, 'Normal'], [1.2, 'Large'], [1.4, 'Extra large']], A.ui, v => set({ a11y: { ui: +v } }))));
		body.appendChild(h('div', 'gs-sec', 'Help'));
		body.appendChild(row('Button hints', 'Show the keys or controller buttons for the main actions in a run.', chk(A.hints, v => set({ a11y: { hints: v } }))));
		body.appendChild(row('First-time tips', 'A short tip the first time something new comes up.', chk(A.tips, v => set({ a11y: { tips: v } }))));
		const rt = h('button', 'gs-btn small', 'Show every tip again');
		rt.addEventListener('click', () => { try { localStorage.removeItem(SEEN); } catch(e){} rt.textContent = 'Done'; });
		body.appendChild(row('Tips seen', null, rt));
		body.appendChild(h('div', 'gs-sec', 'Saving'));
		body.appendChild(row('"Saved" flash', 'A small note in the corner when your progress is written.', chk(A.savedFlash, v => set({ a11y: { savedFlash: v } }))));
	}

	const RARITY_OPTS = [['none', 'Off'], ['common', 'Common'], ['uncommon', 'Uncommon and below'], ['rare', 'Rare and below']];
	function drawLoot(body){
		const L = get().loot;
		body.appendChild(h('div', 'gs-sec', 'Loot filter'));
		body.appendChild(h('div', 'gs-msg', 'Applies to gear you pick up in a run. Named items and mythics are never touched.'));
		body.appendChild(row('Auto-salvage', 'Gear at or below this rarity is broken down into ingredients the moment you pick it up, so the bag stays tidy.', sel(RARITY_OPTS, L.salvageBelow, v => set({ loot: { salvageBelow: v } }))));
		body.appendChild(row('Loud pick-ups from', 'Gear below this rarity is picked up quietly, without the big banner.', sel([['common', 'Everything'], ['uncommon', 'Uncommon and up'], ['rare', 'Rare and up'], ['epic', 'Epic and up'], ['legendary', 'Legendary only']], L.highlight, v => set({ loot: { highlight: v } }))));
	}
	/* ---------------------------------------------------------------- save backup */
	const PREFIX = 'MBSAVE1:';
	function saveCode(){
		const o = {};
		for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k && k.indexOf('magicBattle_') === 0 && k !== 'magicBattle_lastErrors') o[k] = localStorage.getItem(k); }
		return PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, at: Date.now(), data: o }))));
	}
	function restoreCode(code){
		code = String(code || '').trim();
		if(code.indexOf(PREFIX) !== 0) throw new Error('This is not a save code (it should start with ' + PREFIX + ')');
		let o; try { o = JSON.parse(decodeURIComponent(escape(atob(code.slice(PREFIX.length))))); } catch(e){ throw new Error('The code is damaged or cut off'); }
		if(!o || !o.data || typeof o.data !== 'object') throw new Error('The code holds no save');
		let n = 0;
		for(const k in o.data){ if(k.indexOf('magicBattle_') === 0 && typeof o.data[k] === 'string'){ localStorage.setItem(k, o.data[k]); n++; } }
		return n;
	}
	function drawData(body, redraw){
		const when = lastSaved || +localStorage.getItem('magicBattle_lastSaved') || 0;
		body.appendChild(h('div', 'gs-sec', 'Back up your save'));
		body.appendChild(h('div', 'gs-msg', 'Your progress is kept in this browser (and in your account when you are signed in). A save code holds all of it as text: keep it somewhere safe, or paste it on another device.'));
		const ta = h('textarea'); ta.readOnly = true; ta.placeholder = 'Press "Make a code"';
		body.appendChild(ta);
		const bar = h('div'); bar.style.cssText = 'display:flex;gap:8px;margin-top:8px;flex-wrap:wrap';
		const make = h('button', 'gs-btn small', 'Make a code'), copy = h('button', 'gs-btn small', 'Copy'), dl = h('button', 'gs-btn small', 'Download as file');
		const msg = h('div', 'gs-msg');
		make.addEventListener('click', () => { ta.value = saveCode(); msg.textContent = 'Code made (' + Math.round(ta.value.length / 1024) + ' KB).'; });
		copy.addEventListener('click', async () => { if(!ta.value) ta.value = saveCode(); try { await navigator.clipboard.writeText(ta.value); } catch(e){ ta.select(); document.execCommand('copy'); } msg.textContent = 'Copied.'; });
		dl.addEventListener('click', () => { const c = ta.value || saveCode(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([c], { type: 'text/plain' })); a.download = 'magic-battle-save.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); msg.textContent = 'Saved as magic-battle-save.txt.'; });
		bar.appendChild(make); bar.appendChild(copy); bar.appendChild(dl);
		body.appendChild(bar); body.appendChild(msg);
		body.appendChild(h('div', 'gs-sec', 'Restore from a code'));
		body.appendChild(h('div', 'gs-msg', 'This replaces the progress in this browser with what the code holds.'));
		const ta2 = h('textarea'); ta2.placeholder = 'Paste a save code here';
		body.appendChild(ta2);
		const rb = h('button', 'gs-btn small danger', 'Restore'); rb.style.marginTop = '8px';
		const m2 = h('div', 'gs-msg');
		rb.addEventListener('click', () => {
			try {
				if(!confirm('Replace your current progress with this save code?')) return;
				const n = restoreCode(ta2.value);
				m2.textContent = 'Restored ' + n + ' saved items. Reloading…';
				setTimeout(() => location.reload(), 900);
			} catch(e){ m2.style.color = '#ff9b9b'; m2.textContent = e.message; }
		});
		body.appendChild(rb); body.appendChild(m2);
		body.appendChild(h('div', 'gs-msg', when ? 'Last written in this session: ' + new Date(when).toLocaleTimeString() : 'Nothing written yet in this session.'));
	}

	/* ---------------------------------------------------------------- first-time tips */
	const hints = {
		seen(){ try { return JSON.parse(localStorage.getItem(SEEN) || '{}') || {}; } catch(e){ return {}; } },
		once(id, text){
			if(!get().a11y.tips || !document.body) return false;
			const s = hints.seen(); if(s[id]) return false;
			s[id] = 1; try { localStorage.setItem(SEEN, JSON.stringify(s)); } catch(e){}
			toast('<b>Tip</b> · ' + text, 6500);
			return true;
		}
	};

	/* ---------------------------------------------------------------- on-screen button hints (in a run) */
	let device = 'keys';
	function setDevice(d){ if(d !== device){ device = d; applyHints(); } }
	addEventListener('keydown', e => { if(e.isTrusted) setDevice('keys'); }, true);
	addEventListener('mousedown', e => { if(e.isTrusted) setDevice('keys'); }, true);
	function applyHints(){
		const hud = document.getElementById('hud');
		if(!hud || !document.getElementById('hotbar')) return;      // only in a run
		css();
		let el = document.getElementById('gsHints');
		if(!el){ el = h('div'); el.id = 'gsHints'; document.body.appendChild(el); }
		const on = get().a11y.hints;
		hud.style.display = on ? 'none' : '';
		el.style.display = on ? '' : 'none';
		if(!on) return;
		const S = get(), kb = (id) => { const a = ACTIONS.find(x => x.id === id); return keyName((S.keys && S.keys[id]) || a.key); };
		const pb = (id) => { const a = ACTIONS.find(x => x.id === id); const i = S.pad.buttons[id] != null ? S.pad.buttons[id] : a.pad; return PAD_NAMES[i] || '?'; };
		const items = device === 'pad'
			? [['L-Stick', 'Move'], [pb('jump'), 'Jump'], [pb('dash'), 'Dash'], ['RT', 'Attack / cast'], ['LT', 'Guard'], [pb('special'), 'Special'], [pb('swap'), 'Swap hand'], ['LB RB', 'Spell'], ['R-Stick', 'Aim']]
			: [[kb('left') + kb('right'), 'Move'], [kb('jump'), 'Jump'], [kb('dash'), 'Dash'], ['Click', 'Attack / cast'], ['Right click', 'Guard'], [kb('special'), 'Special'], [kb('swap'), 'Swap hand'], ['1-5', 'Spell'], [kb('inventory'), 'Inventory'], ['Esc', 'Pause']];
		el.className = device === 'pad' ? 'pad' : '';
		el.innerHTML = items.map(([k, t]) => '<i><kbd>' + esc(k) + '</kbd>' + esc(t) + '</i>').join('');
		const ui = Math.max(0.8, Math.min(1.6, +S.a11y.ui || 1)); el.style.zoom = ui === 1 ? '' : String(ui);
	}

	/* ---------------------------------------------------------------- pause menu, death recap */
	let menuEl = null;
	function menuFrame(title){
		const f = frame(title, 'gs-menu'); menuEl = f.ov;
		const body = h('div', 'gs-body'); f.w.appendChild(body);
		return { f, body };
	}
	function closeMenu(){ if(menuEl){ menuEl.remove(); menuEl = null; } }
	function isOpen(){ return !!(menuEl || win); }
	function btn(parent, text, cls, fn){ const b = h('button', 'gs-btn ' + (cls || ''), esc(text)); b.addEventListener('click', fn); parent.appendChild(b); return b; }
	/* o: { leaveUrl, leaveText, pauses, onOpen(), onClose() } */
	function pauseMenu(o){
		o = o || {};
		if(menuEl) return;
		const { f, body } = menuFrame('Paused');
		window.__paused = !!o.pauses;
		const finish = () => { closeMenu(); window.__paused = false; document.removeEventListener('keydown', esc1, true); if(o.onClose) o.onClose(); };
		const esc1 = (e) => { if(e.key === 'Escape' && !win){ e.preventDefault(); e.stopImmediatePropagation(); finish(); } };
		document.addEventListener('keydown', esc1, true);
		const first = btn(body, 'Resume', 'primary', finish);
		btn(body, 'Controls', '', () => { open('controls', { onClose: () => {} }); });
		btn(body, 'Accessibility', '', () => { open('access'); });
		btn(body, 'Back up my save', '', () => { open('data'); });
		if(o.leaveUrl) btn(body, o.leaveText || 'Leave', 'danger', () => { finish(); location.href = o.leaveUrl; });
		f.ov.addEventListener('mousedown', (e) => { if(e.target === f.ov) finish(); });
		if(o.onOpen) o.onOpen();
		setTimeout(() => first.focus(), 30);
	}
	/* the recap after a defeat. o: { respawn(), restart(), leaveUrl, pauses } */
	function deathRecap(o){
		if(menuEl) return;
		const { f, body } = menuFrame('Defeated');
		f.w.classList.remove('gs-menu'); f.w.style.width = 'min(520px, 100%)';
		const st = RunStats.snapshot();
		const sec = Math.round(st.seconds);
		body.innerHTML = '<div class="gs-stats">'
			+ '<div class="gs-stat"><b>' + st.kills + '</b><small>Foes defeated</small></div>'
			+ '<div class="gs-stat"><b>' + Math.round(st.dealt).toLocaleString() + '</b><small>Damage dealt</small></div>'
			+ '<div class="gs-stat"><b>' + Math.round(st.taken).toLocaleString() + '</b><small>Damage taken</small></div>'
			+ '<div class="gs-stat"><b>' + Math.round(st.biggest).toLocaleString() + '</b><small>Biggest hit taken</small></div>'
			+ '<div class="gs-stat"><b>' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') + '</b><small>Time this run</small></div>'
			+ '<div class="gs-stat"><b>' + st.deaths + '</b><small>Defeats</small></div></div>';
		const bar = h('div'); bar.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:10px';
		body.appendChild(bar);
		window.__paused = !!o.pauses;
		const done = (fn) => () => { closeMenu(); window.__paused = false; if(fn) fn(); };
		const first = btn(bar, 'Get back up', 'primary', done(o.respawn));
		if(o.restart) btn(bar, 'Retry from the start', '', done(o.restart));
		if(o.leaveUrl) btn(bar, 'Leave', 'danger', () => { location.href = o.leaveUrl; });
		setTimeout(() => first.focus(), 30);
	}

	/* ---------------------------------------------------------------- run statistics */
	const RunStats = {
		kills: 0, dealt: 0, taken: 0, biggest: 0, deaths: 0, t0: performance.now(),
		snapshot(){ return { kills: this.kills, dealt: this.dealt, taken: this.taken, biggest: this.biggest, deaths: this.deaths, seconds: (performance.now() - this.t0) / 1000 }; },
		hook(){
			const I = window.Items; if(!I || I.__runStats) return;
			I.__runStats = true;
			const wrap = (name, fn) => { const o = I[name]; if(typeof o === 'function') I[name] = function(){ try { fn.apply(null, arguments); } catch(e){} return o.apply(this, arguments); }; };
			wrap('onDamagingHit', ev => { if(ev && ev.damage > 0) RunStats.dealt += ev.damage; });
			wrap('onPlayerDamaged', ev => { if(ev && ev.damage > 0){ RunStats.taken += ev.damage; if(ev.damage > RunStats.biggest) RunStats.biggest = ev.damage; } });
			wrap('onKill', () => { RunStats.kills++; });
		}
	};

	/* ---------------------------------------------------------------- go */
	function applyAll(){ buildRemap(); css(); applyA11y(); wrapShake(); }
	function boot(){ applyAll(); setTimeout(() => { wrapShake(); applyA11y(); }, 600); }
	if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
	addEventListener('load', () => { wrapShake(); applyA11y(); RunStats.hook(); });

	window.GameSettings = { get, set, open, close, pauseMenu, deathRecap, closeMenu, isOpen, hints, toast, saveCode, restoreCode, padMap, ACTIONS, PAD_NAMES, setDevice, applyHints, flashSaved, keyName };
	window.RunStats = RunStats;
})();
