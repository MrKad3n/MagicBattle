/*
 * PAD NAV — use a controller in menus.
 * -------------------------------------------------------------------------
 * D-pad / left stick move a gold focus ring between the buttons, cards and slots of the page (the nearest one in that
 * direction), A presses it, B backs out (closes the top window, else the page's Back button), LB / RB change tab,
 * the right stick scrolls. It works on every page that loads it; inside a run the game's own controls (gamepad.js) are
 * active instead, until a window opens (pause menu, dialogue, shop): PadNav.setGate(() => boolean) says when.
 */
(function(){
	'use strict';
	if(typeof navigator === 'undefined' || !navigator.getGamepads) return;

	const FOCUSABLE = 'button:not([disabled]), a[href], select:not([disabled]), input:not([disabled]):not([type=hidden]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), .inv-cell, .eq-sq, .mode-card, .dungeon-card:not(.expanded):not(.closed), .boss-card, .mf-pfolder, .mf-pitem, .mf-node .mf-card';
	const LAYERS = '.gs-ov, .mf-modal-bg, .mf-picker, .coop-overlay.open, #settingsOverlay.open, #coordMapOverlay.open, #worldMapOverlay.open, #locPopup.open, .modal.open, [role=dialog]';
	const DEAD = 0.5;
	let gate = null, ring = null, cur = null, prev = [], held = { dir: null, since: 0, last: 0 }, lastInput = 0;
	let pageFocused = true;

	const visible = (el) => { const r = el.getBoundingClientRect(); if(r.width < 4 || r.height < 4) return false; const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && s.pointerEvents !== 'none' && +s.opacity > 0.05; };
	function scopeRoot(){
		const layers = [...document.querySelectorAll(LAYERS)].filter(visible);
		return layers.length ? layers[layers.length - 1] : document;
	}
	function items(root){
		const out = [];
		for(const el of root.querySelectorAll(FOCUSABLE)){
			if(el.closest('.gs-hidden, #gsHints, #padReticle')) continue;
			if(root === document && layerContains(el)) continue;      // behind a window
			if(visible(el)) out.push(el);
		}
		return out;
	}
	function layerContains(el){ const ls = [...document.querySelectorAll(LAYERS)].filter(visible); return ls.length > 0 && !ls.some(l => l.contains(el)); }
	const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };

	function ringEl(){
		if(ring) return ring;
		ring = document.createElement('div');
		ring.id = 'padNavRing';
		ring.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483000;pointer-events:none;display:none;border:3px solid #f3dc92;box-shadow:0 0 0 2px rgba(0,0,0,.8),0 0 18px rgba(243,220,146,.7),inset 0 0 12px rgba(243,220,146,.25);transition:left .08s,top .08s,width .08s,height .08s';
		document.body.appendChild(ring);
		return ring;
	}
	function place(){
		if(!cur || !document.contains(cur) || !visible(cur)){ if(ring) ring.style.display = 'none'; return; }
		const r = cur.getBoundingClientRect(), g = ringEl();
		g.style.display = 'block';
		g.style.left = (r.left - 4) + 'px'; g.style.top = (r.top - 4) + 'px'; g.style.width = (r.width + 2) + 'px'; g.style.height = (r.height + 2) + 'px';
	}
	function focus(el){
		cur = el;
		try { el.focus({ preventScroll: true }); } catch(e){}
		el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		place();
	}
	function move(dx, dy){
		const root = scopeRoot(), list = items(root);
		if(!list.length) return;
		if(!cur || !list.includes(cur)){
			// start at what is closest to the middle of the screen (or what the browser has focused)
			const ae = document.activeElement;
			if(ae && list.includes(ae)){ focus(ae); return; }
			const mx = innerWidth / 2, my = innerHeight / 2;
			list.sort((a, b) => Math.hypot(center(a).x - mx, center(a).y - my) - Math.hypot(center(b).x - mx, center(b).y - my));
			focus(list[0]); return;
		}
		const c = center(cur);
		let best = null, bs = 1e9;
		for(const el of list){
			if(el === cur || cur.contains(el) || el.contains(cur)) continue;
			const p = center(el), vx = p.x - c.x, vy = p.y - c.y;
			const along = vx * dx + vy * dy;
			if(along <= 2) continue;
			const across = Math.abs(vx * dy - vy * dx);
			if(across > along * 2.2 + 40) continue;
			const sc = along + across * 2;
			if(sc < bs){ bs = sc; best = el; }
		}
		if(best) focus(best);
	}
	function press(el){
		if(!el) return;
		const t = el.tagName;
		if(t === 'SELECT'){ const o = el.options; el.selectedIndex = (el.selectedIndex + 1) % o.length; el.dispatchEvent(new Event('change', { bubbles: true })); return; }
		if(t === 'INPUT' && el.type === 'range'){ return; }
		if(t === 'INPUT' && el.type === 'checkbox'){ el.click(); return; }
		el.click();
	}
	function back(){
		const layers = [...document.querySelectorAll(LAYERS)].filter(visible);
		if(layers.length){ document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); return; }
		if(document.querySelector('.dungeon-card.expanded, .gs-hold-esc')){ document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); return; }      // an opened card closes before the page does
		const b = document.getElementById('backBtn') || document.querySelector('.back-to-list, #worldMapClose, #coordMapClose');
		if(b) b.click(); else history.length > 1 && history.back();
	}
	function tab(dir){
		const tabs = [...document.querySelectorAll('.gs-tabs .gs-btn, .tab-btn')].filter(visible);
		if(tabs.length < 2) return;
		let i = tabs.findIndex(t => t.classList.contains('on') || t.classList.contains('active'));
		i = (i + dir + tabs.length) % tabs.length;
		tabs[i].click();
		cur = null;
	}
	function scroller(el){ for(let e = el; e && e !== document.body; e = e.parentElement){ const s = getComputedStyle(e); if(/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 4) return e; } return document.scrollingElement || document.documentElement; }

	function busyGame(){ return gate ? !gate() : false; }      // in a run with nothing open: the game's controls own the pad
	function tick(now){
		requestAnimationFrame(tick);
		if(document.hidden) return;
		const g = [...navigator.getGamepads()].find(p => p && p.connected && p.buttons && p.buttons.length >= 12);
		if(!g){ if(ring) ring.style.display = 'none'; prev = []; return; }
		if(busyGame()){ if(ring) ring.style.display = 'none'; prev = g.buttons.map(b => b.pressed); return; }
		const B = g.buttons.map(b => b.pressed || b.value > 0.5), A = g.axes || [];
		const edge = (i) => B[i] && !prev[i];
		// direction: D-pad or left stick
		let dx = (B[15] ? 1 : 0) - (B[14] ? 1 : 0), dy = (B[13] ? 1 : 0) - (B[12] ? 1 : 0);
		if(!dx && !dy){ if(Math.abs(A[0] || 0) > DEAD || Math.abs(A[1] || 0) > DEAD){ if(Math.abs(A[0]) > Math.abs(A[1])) dx = Math.sign(A[0]); else dy = Math.sign(A[1]); } }
		const dir = dx || dy ? dx + ',' + dy : null;
		if(dir){
			const first = held.dir !== dir;
			if(first){ held = { dir, since: now, last: now }; move(dx, dy); }
			else if(now - held.since > 380 && now - held.last > 130){ held.last = now; move(dx, dy); }
		} else held.dir = null;
		if(edge(0)){ if(!cur || !document.contains(cur)) move(0, 0); else press(cur); }
		if(edge(1)) back();
		if(edge(4)) tab(-1);
		if(edge(5)) tab(1);
		// right stick scrolls; on a slider, left / right nudges it
		const ry = A[3] || 0;
		if(Math.abs(ry) > 0.3){ const s = scroller(cur || document.body); s.scrollBy(0, ry * 16); place(); }
		if(cur && cur.tagName === 'INPUT' && cur.type === 'range' && dx){ cur.value = +cur.value + dx * (+cur.step || 1) * (held.dir && now - held.since > 380 ? 1 : 1); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); }
		prev = B;
		place();
	}
	addEventListener('mousemove', e => { if(e.isTrusted && ring) ring.style.display = 'none'; }, true);
	addEventListener('scroll', place, true);
	addEventListener('resize', place);
	requestAnimationFrame(tick);

	window.PadNav = { setGate(fn){ gate = fn; }, active(){ return !busyGame(); }, focus, move };
})();
