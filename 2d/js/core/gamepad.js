/*
 * GAMEPAD — play with a controller (Xbox, PlayStation or any "standard" pad the browser knows).
 * -------------------------------------------------------------------------
 * The controller is turned into the same keyboard and mouse events the game already listens to, so every key the game
 * understands (and every future one) works the same from a pad. Loaded by pages/dungeon.html.
 *
 *   Left stick / D-pad   move (W A S D; up also climbs and aims up attacks)
 *   Right stick          aim: a reticle orbits the player (the mouse cursor's job)
 *   A / Cross            jump (Space)
 *   B / Circle           dash (Shift)
 *   X / Square           E: interact, weapon special, item active
 *   Y / Triangle         Q: swap hand
 *   RT / R2              cast / attack (left mouse; hold for a heavy attack or a held spell)
 *   LT / L2              guard / block (right mouse; a tap parries)
 *   LB / RB              previous / next spell slot (1–5)
 *   Left stick click     F: innate hands
 *   Right stick click    B: Lightstep backstep
 *   View / Share         M: inventory
 *   Menu / Options       Escape: close a window
 * Moving the real mouse hands aiming back to the mouse at once.
 */
(function(){
	'use strict';
	if(typeof navigator === 'undefined' || !navigator.getGamepads) return;

	const MOVE_X = 0.35, MOVE_Y = 0.55, TRIGGER = 0.35;
	const cfg = () => (window.GameSettings ? GameSettings.get().pad : { aim: 1, dead: 0.22 });
	const dead = () => cfg().dead;      // Settings > Controls: stick dead zone
	const aimR = () => 230 * cfg().aim;      // world px from the player's centre to the reticle (Settings: Aim reach)
	const BUTTON_KEYS = { 0: ' ', 1: 'Shift', 2: 'e', 3: 'q', 8: 'm', 9: 'Escape', 10: 'f', 11: 'b' };
	const DPAD = { 12: 'w', 13: 's', 14: 'a', 15: 'd' };

	const held = {};          // key → is it held by the pad right now
	let prevButtons = [];
	let trig = { lt: false, rt: false };
	let slot = 0;             // the spell slot LB / RB step through (0–4)
	let aim = { x: 1, y: 0 }, usingPad = false, lastStick = 0, connectedId = null;

	const canvasEl = () => document.getElementById('game');
	const zoom = () => (typeof CAMERA_ZOOM === 'number' && CAMERA_ZOOM > 0 ? CAMERA_ZOOM : 1);

	function keyEvent(type, key){
		const code = key === ' ' ? 'Space' : key === 'Shift' ? 'ShiftLeft' : key === 'Escape' ? 'Escape' : /^[a-z]$/.test(key) ? 'Key' + key.toUpperCase() : /^[1-5]$/.test(key) ? 'Digit' + key : key;
		window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
	}
	function setKey(key, on){
		if(!!held[key] === !!on) return;
		held[key] = !!on;
		keyEvent(on ? 'keydown' : 'keyup', key);
	}
	/* where the reticle is, in client (CSS) pixels */
	function reticleClient(){
		if(typeof player === 'undefined' || typeof camera === 'undefined' || !player) return { x: innerWidth / 2, y: innerHeight / 2 };
		const z = zoom(), cx = player.x + player.w / 2 - camera.x, cy = player.y + player.h * 0.45 - camera.y;
		const c = canvasEl(), r = c ? c.getBoundingClientRect() : { left: 0, top: 0 };
		return { x: r.left + (cx + aim.x * aimR()) / z, y: r.top + (cy + aim.y * aimR()) / z };
	}
	function mouse(type, button){
		const c = canvasEl(); if(!c) return;
		const p = reticleClient();
		c.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button, buttons: button === 2 ? 2 : 1 }));
	}

	/* the reticle the pad aims with (the mouse cursor is not drawn on the canvas, so the pad gets its own) */
	let ret = null;
	function reticle(){
		if(ret) return ret;
		ret = document.createElement('div');
		ret.id = 'padReticle';
		ret.style.cssText = 'position:fixed;left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;z-index:9000;pointer-events:none;display:none;' +
			'border:2px solid rgba(243,220,146,.9);border-radius:50%;box-shadow:0 0 10px rgba(243,220,146,.6),inset 0 0 6px rgba(169,156,255,.6)';
		const dot = document.createElement('div');
		dot.style.cssText = 'position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#fff';
		ret.appendChild(dot);
		document.body.appendChild(ret);
		return ret;
	}
	function toast(text){
		const t = document.createElement('div');
		t.textContent = text;
		t.style.cssText = 'position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:9001;padding:8px 18px;pointer-events:none;' +
			'font:700 13px Cinzel,Georgia,serif;letter-spacing:.08em;color:#f3dc92;background:linear-gradient(180deg,rgba(26,18,48,.96),rgba(7,5,14,.96));' +
			'border:2px solid #d9b95f;border-bottom-color:#a8872f;box-shadow:0 6px 18px rgba(0,0,0,.6);transition:opacity .4s';
		document.body.appendChild(t);
		setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 450); }, 3200);
	}

	/* moving the real mouse takes aiming back */
	addEventListener('mousemove', e => { if(e.isTrusted && usingPad){ usingPad = false; if(ret) ret.style.display = 'none'; } }, true);
	addEventListener('gamepadconnected', e => { toast('Controller connected: RT cast / attack · LT guard · A jump · B dash · X special · Y swap · LB/RB spells'); connectedId = e.gamepad.id; });
	addEventListener('gamepaddisconnected', () => { releaseAll(); toast('Controller disconnected'); connectedId = null; });

	function releaseAll(){
		for(const k in held) if(held[k]) setKey(k, false);
		if(trig.rt){ mouse('mouseup', 0); trig.rt = false; }
		if(trig.lt){ mouse('mouseup', 2); trig.lt = false; }
		prevButtons = [];
		if(ret) ret.style.display = 'none';
	}
	function pad(){
		const list = navigator.getGamepads ? navigator.getGamepads() : [];
		for(const g of list) if(g && g.connected && g.buttons && g.buttons.length >= 12) return g;
		return null;
	}
	const pressed = (b) => !!b && (b.pressed || b.value > TRIGGER);

	function tick(){
		requestAnimationFrame(tick);
		const g = pad();
		if(!g){ if(prevButtons.length) releaseAll(); return; }
		// a window is open (pause menu, shop, the inventory frame): the menu navigation owns the pad
		if((window.PadNav && PadNav.active()) || (typeof inventoryOpen !== "undefined" && inventoryOpen)){ if(prevButtons.length || trig.rt || trig.lt) releaseAll(); prevButtons = []; return; }
		if(window.GameSettings) GameSettings.setDevice("pad");
		if(document.hidden) return;
		const B = g.buttons, A = g.axes || [];
		const now = B.map(pressed);
		const edge = (i) => now[i] && !prevButtons[i];
		const anyInput = now.some(Boolean) || Math.abs(A[0] || 0) > dead() || Math.abs(A[1] || 0) > dead() || Math.abs(A[2] || 0) > dead() || Math.abs(A[3] || 0) > dead();
		if(anyInput && !usingPad){ usingPad = true; }

		// movement: left stick and the D-pad
		const lx = A[0] || 0, ly = A[1] || 0;
		setKey('a', lx < -MOVE_X || now[14]);
		setKey('d', lx > MOVE_X || now[15]);
		setKey('w', ly < -MOVE_Y || now[12]);
		setKey('s', ly > MOVE_Y || now[13]);

		// buttons that are keys
		const bk = window.GameSettings ? GameSettings.padMap() : BUTTON_KEYS;      // Settings > Controls: the buttons can be rebound
		for(const i in BUTTON_KEYS) if(bk[i] === undefined) setKey(BUTTON_KEYS[i], false);
		for(const i in bk) setKey(bk[i], now[i]);

		// LB / RB: step through spell slots 1–5
		if(edge(4) || edge(5)){
			slot = (slot + (edge(5) ? 1 : 4)) % 5;
			const k = String(slot + 1);
			keyEvent('keydown', k); keyEvent('keyup', k);
		}

		// aim: the right stick points the reticle; with the stick at rest it keeps its last direction
		const rx = A[2] || 0, ry = A[3] || 0, mag = Math.hypot(rx, ry);
		if(mag > dead()){ aim = { x: rx / mag, y: ry / mag }; lastStick = performance.now(); }
		else if(performance.now() - lastStick > 1500 && typeof player !== 'undefined' && player && Math.abs(lx) > MOVE_X){ aim = { x: lx > 0 ? 1 : -1, y: 0 }; }      // no aiming for a while: aim where you walk
		if(usingPad){
			const p = reticleClient(), r = reticle();
			r.style.display = 'block'; r.style.left = p.x + 'px'; r.style.top = p.y + 'px';
			mouse('mousemove', 0);
		}

		// triggers: RT is the left mouse button, LT the right one
		const rt = pressed(B[7]), lt = pressed(B[6]);
		if(rt !== trig.rt){ mouse(rt ? 'mousedown' : 'mouseup', 0); trig.rt = rt; }
		if(lt !== trig.lt){ mouse(lt ? 'mousedown' : 'mouseup', 2); trig.lt = lt; }

		prevButtons = now;
	}
	addEventListener('blur', releaseAll);
	requestAnimationFrame(tick);

	window.PadInput = { get connected(){ return !!connectedId; }, aim: () => aim, release: releaseAll };
})();
