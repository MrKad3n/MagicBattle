/*
 * PLAYER LEVEL — your level comes from the XP you already earn, and it follows the same curve enemy levels do.
 * -------------------------------------------------------------------------
 *   XP to reach level L     6 · (L-1)^1.5      (L2 6 · L5 48 · L10 162 · L25 706 · L50 2058 · L100 5900)
 *   MAX HEALTH              × minion(L) / minion(10)    (Survival's health curve: L1 ×0.64 · L10 ×1 · L50 ×2.8 · L100 ×5.7)
 *   MELEE and SPELL damage  × dmg(L) / dmg(10)          (Survival's damage curve: L1 ×0.91 · L10 ×1 · L50 ×1.4 · L100 ×2.1)
 *   Level 10 is today's balance. You start at level 1.
 *   XP comes from kills (more from higher-level enemies), Survival waves and the quests that already gave it.
 *   Shown beside your rank on the HUD and the inventory stats page.
 */
(function(){
	'use strict';
	const minion = (w) => 1 + 0.06 * (w - 1) + 0.0002 * (w - 1) * (w - 1);
	const dmgc = (w) => 0.7 + 0.008 * (w - 1) + 0.00001 * (w - 1) * (w - 1);
	const PL = {
		REF: 10,
		xpFor: (L) => Math.round(6 * Math.pow(Math.max(0, L - 1), 1.5)),
		levelOf: (xp) => Math.max(1, 1 + Math.floor(Math.pow(Math.max(0, xp) / 6, 2 / 3) + 1e-9)),
		hp: (L) => minion(L) / minion(10),
		dmg: (L) => dmgc(L) / dmgc(10),
		/* XP for a kill: grows with the enemy's level */
		killXp: (lv, boss, mini) => Math.max(1, Math.round(0.2 * (lv || 10) + (boss ? 12 : 0) + (mini ? 5 : 0))),
		_xp: () => { try { if(typeof playerData !== 'undefined' && playerData) return playerData.xp || 0; if(typeof STATE !== 'undefined' && STATE) return STATE.xp || 0; } catch(e){} return 0; },
	};
	PL.level = () => PL.levelOf(PL._xp());
	PL.hpMul = () => PL.hp(PL.level());
	PL.dmgMul = () => PL.dmg(PL.level());
	window.PlayerLevel = PL;
})();
