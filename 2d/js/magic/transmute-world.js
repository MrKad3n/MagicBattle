/*
 * TransmuteWorld — what a Transmutation glob does to the ground of a grid map (dungeons and the underground maps that
 * have a tile grid). Called by magic-transmutation.js while a glob sits over terrain:
 *   freeze  water → ice, lava → obsidian (both solid you can stand on)
 *   heat    ice → water, obsidian → lava
 *   build   open air → stone
 *   dig     stone → open air (never the map's outer border)
 *   swap    lava ↔ water
 * Changed tiles are remembered so ice and obsidian can melt back, and drawn with their own look over the dungeon art.
 */
(function(root){
	'use strict';
	const TILES = new Map();      // 'c,r' → 'ice' | 'obsidian' | 'stone'
	const T = () => (typeof TILE === 'number' ? TILE : 40);
	function gridOK(){
		if(typeof tileMap === 'undefined' || !tileMap || !tileMap.length || typeof isSolid !== 'function') return false;
		// the modes without a tile grid (the same list isSolid() treats as open)
		if((typeof IS_SANDBOX !== 'undefined' && IS_SANDBOX) || (typeof IS_RAID !== 'undefined' && IS_RAID) || (typeof IS_OPENWORLD !== 'undefined' && IS_OPENWORLD) ||
			(typeof IS_CITY !== 'undefined' && IS_CITY) || (typeof IS_OBSERVATORY !== 'undefined' && IS_OBSERVATORY) || (typeof IS_DRAGONGRAVEYARD !== 'undefined' && IS_DRAGONGRAVEYARD) ||
			(typeof IS_ARCANERUINS !== 'undefined' && IS_ARCANERUINS) || (typeof IS_CHRONORAID !== 'undefined' && IS_CHRONORAID) || (typeof IS_ZENITH !== 'undefined' && IS_ZENITH) ||
			(typeof IS_CHALLENGER !== 'undefined' && IS_CHALLENGER) || (typeof IS_COLOSSEUM !== 'undefined' && IS_COLOSSEUM)) return false;
		return true;
	}
	const F = () => (typeof DungeonFluid !== 'undefined' && DungeonFluid.ready ? DungeonFluid : null);
	const solid = (c, r) => tileMap[r] && tileMap[r][c] === 0;
	function fluidAt(x, y){ const f = F(); return f && f.kindAt ? f.kindAt(x, y) : null; }
	// take a tile's worth of one fluid out of the columns under it
	function drain(kind, x, y){
		const f = F(); if(!f || !f.bins) return;
		for(let px = x; px < x + T(); px += 12){
			const list = f.bins[Math.floor(px / 12)]; if(!list) continue;
			for(const c of list){
				const amt = kind === 'lava' ? c.lava : c.water;
				if(!(amt > 0) || y + T() < c.floor - amt - 2 || y > c.floor + 2) continue;
				const take = Math.min(amt, T());
				if(kind === 'lava'){ c.lava -= take; c.visLava = Math.max(0, (c.visLava || 0) - take); }
				else { c.water -= take; c.visWater = Math.max(0, (c.visWater || 0) - take); }
			}
		}
		if(f.invalidate) f.invalidate(x - T(), T() * 3);
	}
	function pour(kind, x, y){ const f = F(); if(f && f.addRect) f.addRect(kind, x, y, T(), T()); }
	function blocked(x, y){
		const w = T();
		if(typeof player !== 'undefined' && player && player.x + player.w > x && player.x < x + w && player.y + player.h > y && player.y < y + w) return true;
		if(typeof enemies !== 'undefined') for(const e of enemies) if(e && !e.dead && e.x + e.w > x && e.x < x + w && e.y + e.h > y && e.y < y + w) return true;
		return false;
	}
	function refresh(c, r){
		if(typeof computeTileEdgesRect === 'function') computeTileEdgesRect(c - 1, r - 1, c + 1, r + 1);
		for(const A of ['FireArt', 'JungleArt', 'IceArt']){ const o = root[A]; if(o && o.invalidateTiles) try { o.invalidateTiles(); } catch(e){} }
		if(typeof DungeonSkin !== 'undefined' && DungeonSkin.invalidate) DungeonSkin.invalidate();
	}
	function fx(x, y, col){
		if(!root.EFX) return;
		EFX.burst(x, y, col, 0.7);
	}
	/* change up to `max` tiles inside the circle; returns how many changed */
	function apply(x, y, R, op, max){
		if(!gridOK()) return 0;
		const S = T(), c0 = Math.floor((x - R) / S), c1 = Math.floor((x + R) / S), r0 = Math.floor((y - R) / S), r1 = Math.floor((y + R) / S);
		const cells = [];
		for(let r = r0; r <= r1; r++) for(let c = c0; c <= c1; c++){
			if(r <= 0 || c <= 0 || r >= (typeof MAP_ROWS === 'number' ? MAP_ROWS : tileMap.length) - 1 || c >= (typeof MAP_COLS === 'number' ? MAP_COLS : tileMap[0].length) - 1) continue;
			const cx = c * S + S / 2, cy = r * S + S / 2, d = Math.hypot(cx - x, cy - y);
			// never the cells at the glob's own heart: solid ground there would be a wall inside it
			if(d <= R + S * 0.35 && d > R * 0.55 + S * 0.5) cells.push({ c, r, d, cx, cy });
		}
		cells.sort((a, b) => a.d - b.d);
		let n = 0;
		for(const q of cells){
			if(n >= (max || 2)) break;
			const key = q.c + ',' + q.r, kind = TILES.get(key), sx = q.c * S, sy = q.r * S;
			if(op === 'freeze'){
				if(solid(q.c, q.r)) continue;
				const fl = fluidAt(q.cx, q.cy); if(!fl) continue;
				drain(fl, sx, sy); tileMap[q.r][q.c] = 0; TILES.set(key, fl === 'water' ? 'ice' : 'obsidian'); refresh(q.c, q.r); fx(q.cx, q.cy, fl === 'water' ? 'ice' : 'magma'); n++;
			} else if(op === 'heat'){
				if(kind !== 'ice' && kind !== 'obsidian') continue;
				tileMap[q.r][q.c] = 1; TILES.delete(key); refresh(q.c, q.r); pour(kind === 'ice' ? 'water' : 'lava', sx, sy); fx(q.cx, q.cy, kind === 'ice' ? 'ice' : 'fire'); n++;
			} else if(op === 'build'){
				if(solid(q.c, q.r) || fluidAt(q.cx, q.cy) || blocked(sx, sy)) continue;
				tileMap[q.r][q.c] = 0; TILES.set(key, 'stone'); refresh(q.c, q.r); fx(q.cx, q.cy, 'earth'); n++;
			} else if(op === 'dig'){
				if(!solid(q.c, q.r)) continue;
				tileMap[q.r][q.c] = 1; TILES.delete(key); refresh(q.c, q.r); fx(q.cx, q.cy, 'earth'); n++;
				const f = F(); if(f && f.invalidate) f.invalidate(sx - S, S * 3);
			} else if(op === 'swap'){
				const f = F(); if(!f || !f.bins) return n;
				let any = false;
				for(let px = sx; px < sx + S; px += 12){
					const list = f.bins[Math.floor(px / 12)]; if(!list) continue;
					for(const c of list){
						if(q.cy < c.floor - Math.max(c.lava, c.water) - 4 || q.cy > c.floor + 4) continue;
						if(c.lava > 1 || c.water > 1){ const l = c.lava, w = c.water; c.lava = w; c.water = l; const vl = c.visLava, vw = c.visWater; c.visLava = vw; c.visWater = vl; any = true; }
					}
				}
				if(any){ if(f.invalidate) f.invalidate(sx - S, S * 3); fx(q.cx, q.cy, 'arcane'); n++; }
			}
		}
		return n;
	}
	/* their look: ice is clear blue with a frosted rim, obsidian black glass with a violet sheen, built stone a fresh grey block */
	function draw(ctx, camX, camY){
		if(!TILES.size) return;
		const S = T(), vw = ctx.canvas.width, vh = ctx.canvas.height, t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
		ctx.save();
		for(const [key, kind] of TILES){
			const i = key.indexOf(','), c = +key.slice(0, i), r = +key.slice(i + 1);
			if(tileMap[r] && tileMap[r][c] !== 0){ TILES.delete(key); continue; }
			const x = c * S - camX, y = r * S - camY;
			if(x < -S || y < -S || x > vw || y > vh) continue;
			if(kind === 'ice'){
				const g = ctx.createLinearGradient(x, y, x + S, y + S); g.addColorStop(0, 'rgba(210,245,255,0.95)'); g.addColorStop(1, 'rgba(90,170,230,0.9)');
				ctx.fillStyle = g; ctx.fillRect(x, y, S, S);
				ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, S - 2, S - 2);
				ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(x + 6, y + S - 8); ctx.lineTo(x + S * 0.45, y + 8); ctx.stroke();
			} else if(kind === 'obsidian'){
				ctx.fillStyle = '#120c18'; ctx.fillRect(x, y, S, S);
				const sh = 0.25 + 0.15 * Math.sin(t * 2 + c + r);
				ctx.fillStyle = 'rgba(140,90,220,' + sh + ')'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + S * 0.6, y); ctx.lineTo(x, y + S * 0.6); ctx.closePath(); ctx.fill();
				ctx.strokeStyle = 'rgba(255,120,40,0.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 1, y + 1, S - 2, S - 2);
			} else if(kind === 'stone'){
				ctx.fillStyle = '#6e6a66'; ctx.fillRect(x, y, S, S);
				ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x, y, S, 5);
				ctx.strokeStyle = 'rgba(30,26,22,0.8)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, S - 2, S - 2);
				ctx.strokeStyle = 'rgba(30,26,22,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + S / 2); ctx.lineTo(x + S, y + S / 2); ctx.moveTo(x + S / 2, y); ctx.lineTo(x + S / 2, y + S / 2); ctx.stroke();
			}
		}
		ctx.restore();
	}
	if(root.MagicEngine && root.MagicEngine.registerWorldHook) root.MagicEngine.registerWorldHook({ init(W){ (W.drawHooks || (W.drawHooks = [])).unshift((ctx, vis, camX, camY) => draw(ctx, camX, camY)); } });
	root.TransmuteWorld = { apply, draw, tiles: TILES, gridOK };
})(typeof window !== 'undefined' ? window : globalThis);
