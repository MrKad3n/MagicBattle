/*
 * NEW MAP — the open-world map as the owner drew it (Map Maker code docs/map-drawings/new-map-guidelines-1.txt).
 * The empty map picture (images/worldmaps/NewMap.jpg) with the drawn roads over it. NewMap.open() shows it; wheel zooms,
 * drag pans, Esc or the Back button closes. The lines are in grid units (x 0..18 = A..S, y 0..12 = rows 1..13), the same as the Grid Map.
 * This is the guideline drawing only: roads that travel somewhere are added when the open world is rebuilt on it.
 */
(function(root){
	'use strict';
	const IMG = 'images/worldmaps/NewMap.jpg', W = 1376, H = 768, GX = 18, GY = 12;
	const LINES = [[[9.57,5.03],[7.7,5.57]],[[9.57,5.01],[11.24,4.29]],[[9.98,4.88],[10.97,5.66]],[[10.97,5.66],[12.59,6.1]],[[12.52,6.08],[15.55,6.1]],[[10.38,5.27],[9.93,5.71]],[[9.93,5.71],[11.4,7.3]],[[11.4,7.3],[12.56,7.81]],[[12.53,7.82],[13.13,8.87]],[[13.13,8.87],[11.99,10.45]],[[13.06,8.82],[14.16,10.09]],[[14.13,10.07],[15.14,10.09]],[[14.18,10.11],[13.45,10.95]],[[15.11,10.16],[17.42,10.23]],[[17.42,10.23],[17.45,9.94]],[[16.16,10.23],[15.48,11.33]],[[16.23,10.17],[16.71,8.82]],[[12.76,8.26],[13.14,7.99]],[[13.14,7.98],[12.93,7.55]],[[12.96,7.59],[13.65,6.98]],[[14.53,6.16],[15.45,6.57]],[[15.66,6.08],[17.01,4.66]],[[15.73,6.08],[15.21,6.08]],[[10,4.85],[9.2,4.3]],[[9.25,4.37],[9.56,3.07]],[[9.36,3.97],[8.2,3.14]],[[11.26,4.25],[13.24,3.61]],[[13.3,3.66],[14.74,4.24]],[[11.64,4.15],[12.33,4.74]],[[7.74,5.61],[7.4,6.1]],[[7.4,6.1],[7.45,6.45]],[[7.45,6.45],[8.45,7.25]],[[10,5.81],[9.5,5.79]],[[9.5,5.79],[9.2,6.47]],[[9.2,6.47],[8.89,7.11]],[[8.89,7.11],[8.44,7.25]],[[14.74,4.25],[15.93,3.66]],[[13.25,3.63],[14.86,2.93]],[[13.18,3.64],[13.14,2.92]],[[14.87,2.95],[15.73,2.27]],[[15.73,2.27],[16.55,2.73]],[[7.42,6.1],[6.84,6.11]],[[6.84,6.11],[7.14,7.42]],[[7.14,7.42],[6.3,8.33]],[[6.3,8.33],[4.6,8.94]],[[4.6,8.94],[2.82,8.14]],[[4.5,9.02],[4.66,10.68]],[[4.61,10.06],[5.56,10.06]],[[5.56,10.06],[6.14,9.95]],[[6.14,9.95],[6.33,9.31]],[[6.3,9.19],[7.73,9.07]],[[6.34,9.26],[5.69,9.02]],[[5.69,9.02],[4.43,8.99]],[[2.79,8.01],[1.6,8.04]],[[1.6,8.04],[0.51,8.94]],[[1.57,8.01],[1.29,7.23]],[[5.04,8.75],[5.11,8.65]],[[6.95,6.32],[6.19,5.74]],[[6.19,5.74],[5.44,5.71]],[[6.24,5.79],[6.29,5.08]],[[6.29,5.08],[5.21,4.17]],[[5.17,4.19],[5.92,3.73]],[[8.24,3.05],[6.68,2.32]],[[6.72,2.32],[5.9,3.69]],[[5.93,3.66],[5.14,3.32]],[[5.17,3.31],[4.2,3.05]],[[4.23,3.07],[2.6,3.05]],[[2.63,3.05],[2.05,3.56]],[[5.17,4.13],[4.64,3.95]],[[4.64,3.95],[3.62,3.8]],[[3.64,3.81],[3.5,4.71]],[[4.66,3.17],[5,2.27]],[[4.52,8.94],[3.04,10.29]],[[8.2,3.17],[8.57,1.39]],[[8.57,1.39],[6.54,0.99]],[[8.57,1.34],[11.58,1.17]],[[14.2,10.09],[14.33,9.7]],[[12.45,9.84],[11.6,9.99]],[[3.5,4.73],[2.56,5.74]],[[3.52,4.79],[3.65,6.69]]];
	let ov = null, view = { x: 0, y: 0, s: 1 }, drag = null;

	function css(){
		if(document.getElementById('newMapStyle')) return;
		const s = document.createElement('style'); s.id = 'newMapStyle';
		s.textContent = `
#newMapOverlay { position: fixed; inset: 0; z-index: 170; display: none; flex-direction: column; align-items: center; justify-content: center; padding: 14px; background: rgba(3,2,8,.9); }
#newMapOverlay.open { display: flex; animation: nmFade .25s ease-out; } @keyframes nmFade { from { opacity: 0; } }
#newMapOverlay h2 { margin: 0 0 8px; font: 900 22px Cinzel,Georgia,serif; letter-spacing: .24em; text-transform: uppercase; color: #f3dc92; text-shadow: 0 2px 0 #2a1d05; }
#nmFrame { position: relative; width: min(1240px, 96vw); height: min(78vh, 56vw); overflow: hidden; cursor: grab; touch-action: none; background: #070912;
	border: 2px solid #d9b95f; border-top-color: #f3dc92; border-left-color: #f3dc92; border-bottom-color: #a8872f; border-right-color: #a8872f; box-shadow: inset 0 0 0 1px #000, 0 12px 40px rgba(0,0,0,.7);
	clip-path: polygon(14px 0,calc(100% - 14px) 0,100% 14px,100% calc(100% - 14px),calc(100% - 14px) 100%,14px 100%,0 calc(100% - 14px),0 14px); }
#nmFrame.drag { cursor: grabbing; }
#nmWorld { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; transform-origin: 0 0; will-change: transform; }
#nmWorld img { display: block; width: 100%; height: 100%; user-select: none; -webkit-user-drag: none; }
#nmWorld svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
#nmWorld .road { fill: none; stroke: #ff5a4a; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 0 3px rgba(0,0,0,.9)) drop-shadow(0 0 6px rgba(255,90,74,.55)); }
#nmWorld .road.flow { stroke: #fff3c4; stroke-width: 1.4; stroke-dasharray: 2 26; opacity: .9; animation: nmFlow 2.4s linear infinite; filter: none; }
@keyframes nmFlow { to { stroke-dashoffset: -28; } }
body.gs-reduce-motion #nmWorld .road.flow { animation: none; }
#nmBar { display: flex; gap: 10px; align-items: center; margin-top: 10px; color: #b9b0d8; font: 13px 'Alegreya Sans',sans-serif; flex-wrap: wrap; justify-content: center; }
.nm-btn { position: relative; isolation: isolate; border: none; background: none; color: #fff; padding: 8px 20px; font: 700 12px Cinzel,Georgia,serif; letter-spacing: .1em; text-transform: uppercase; cursor: pointer; text-shadow: 0 1px 2px #000; }
.nm-btn::before { content: ""; position: absolute; inset: 0; z-index: -1; transform: skewX(-14deg); background: linear-gradient(rgba(255,255,255,.16), rgba(255,255,255,.02) 50%, rgba(0,0,0,.22) 51%, rgba(0,0,0,.3)), linear-gradient(90deg, #0d0a18, #241b3d); border: 1px solid #d9b95f; border-top-color: #f3dc92; border-bottom-color: #a8872f; box-shadow: 0 0 0 1px rgba(0,0,0,.85), 0 3px 8px rgba(0,0,0,.55); }
.nm-btn:hover::before { filter: brightness(1.35); }
`;
		document.head.appendChild(s);
	}
	function apply(){ document.getElementById('nmWorld').style.transform = 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.s + ')'; }
	function fit(){
		const f = document.getElementById('nmFrame'), r = f.getBoundingClientRect();
		view.s = Math.min(r.width / W, r.height / H);
		view.x = (r.width - W * view.s) / 2; view.y = (r.height - H * view.s) / 2;
		apply();
	}
	function build(){
		css();
		ov = document.createElement('div');
		ov.id = 'newMapOverlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Map');
		const px = (g, i) => (g[i] / (i ? GY : GX) * (i ? H : W)).toFixed(1);
		const paths = LINES.map(l => 'M' + px(l[0], 0) + ' ' + px(l[0], 1) + 'L' + px(l[1], 0) + ' ' + px(l[1], 1)).join('');
		ov.innerHTML = '<h2>Map</h2><div id="nmFrame"><div id="nmWorld"><img src="' + IMG + '" alt="" draggable="false">'
			+ '<svg viewBox="0 0 ' + W + ' ' + H + '"><path class="road" d="' + paths + '"/><path class="road flow" d="' + paths + '"/></svg></div></div>'
			+ '<div id="nmBar"><button class="nm-btn" id="nmFit" type="button">Fit</button><span>Wheel to zoom · drag to move · Esc to close</span><button class="nm-btn" id="nmClose" type="button">← Back to Menu</button></div>';
		document.body.appendChild(ov);
		const f = ov.querySelector('#nmFrame');
		f.addEventListener('wheel', e => {
			e.preventDefault();
			const r = f.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, ns = Math.max(0.4, Math.min(6, view.s * Math.exp(-e.deltaY * 0.0015)));
			view.x = mx - (mx - view.x) * ns / view.s; view.y = my - (my - view.y) * ns / view.s; view.s = ns; apply();
		}, { passive: false });
		f.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; f.classList.add('drag'); f.setPointerCapture(e.pointerId); });
		f.addEventListener('pointermove', e => { if(!drag) return; view.x = drag.vx + e.clientX - drag.x; view.y = drag.vy + e.clientY - drag.y; apply(); });
		f.addEventListener('pointerup', () => { drag = null; f.classList.remove('drag'); });
		ov.querySelector('#nmFit').addEventListener('click', fit);
		ov.querySelector('#nmClose').addEventListener('click', close);
		ov.addEventListener('mousedown', e => { if(e.target === ov) close(); });
		document.addEventListener('keydown', e => { if(e.key === 'Escape' && ov.classList.contains('open')){ e.preventDefault(); e.stopImmediatePropagation(); close(); } }, true);
		addEventListener('resize', () => { if(ov.classList.contains('open')) fit(); });
	}
	function open(){ if(!ov) build(); ov.classList.add('open'); fit(); }
	function close(){ if(ov) ov.classList.remove('open'); }
	root.NewMap = { open, close, LINES };
})(window);
