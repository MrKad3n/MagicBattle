/* HUB ICONS — line icons for the Dungeons / Raids menus (no emoji). HubIcon(name) → an inline SVG
   that takes its colour from CSS (currentColor). */
(function(global){
	'use strict';
	const F = ' fill="currentColor" fill-opacity=".22"';
	const P = {
		fire: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.4 1.3-3.8 2.4-5 .2 1.7 1 2.6 2 3-.3-2.6-.2-5.4.6-8z"' + F + '/>',
		snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2.5L15 4M9 20l3-2.5 3 2.5"/>',
		leaf: '<path d="M5 20C5 11 10 5 20 4c0 10-5 16-14 16z"' + F + '/><path d="M5 20L14 11"/>',
		anvil: '<path d="M3 7h13c0 3 2 4 5 4v2h-6v3l2 4H7l2-4v-3c-3 0-6-2-6-6z"' + F + '/>',
		heat: '<path d="M10 4a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z"' + F + '/><path d="M12 9v6"/>',
		door: '<path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"' + F + '/><path d="M4 21h16M14 12h.01"/>',
		lava: '<path d="M2 20l6-11 3 4 2-3 9 10z"' + F + '/><path d="M11 6c0-1.500 1-2 1-3M15 7c0-1 .8-1.600.8-2.600"/>',
		shield: '<path d="M12 3l7.5 2.8v5.6c0 4.4-3 8-7.5 9.6-4.5-1.6-7.5-5.2-7.5-9.6V5.8z"' + F + '/>',
		boss: '<path d="M4 9l3 2 2-5 3 4 3-4 2 5 3-2-2 9H6z"' + F + '/><path d="M6 21h12"/>',
		flame: '<path d="M12 21c-4 0-6-3-6-6 0-4 4-6 4-11 3 2 8 6 8 11 0 3-2 6-6 6z"' + F + '/>',
		wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h8"/>',
		ice: '<path d="M12 2l8 4.5v11L12 22l-8-4.5v-11z"' + F + '/><path d="M12 2v20M4 6.5l16 11M20 6.5l-16 11"/>',
		eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"' + F + '/><circle cx="12" cy="12" r="3"/>',
		climb: '<path d="M4 20h4v-4h4v-4h4V8h4"/><path d="M16 4l4 4-4 4"/>',
		key: '<circle cx="8" cy="12" r="4"' + F + '/><path d="M12 12h9M18 12v3M21 12v2"/>',
		puzzle: '<path d="M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H4v-4a2 2 0 1 0 0-4z"' + F + '/>',
		map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"' + F + '/><path d="M9 4v14M15 6v14"/>',
		skull: '<path d="M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14z"' + F + '/><circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/><path d="M10 20v-2M14 20v-2"/>',
		trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"' + F + '/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>',
		heart: '<path d="M12 21c-5-3.6-8-6.4-8-10a4.2 4.2 0 0 1 8-1.8A4.2 4.2 0 0 1 20 11c0 3.6-3 6.4-8 10z"' + F + '/>',
		sword: '<path d="M20 4L11 13" stroke-width="2.6"/><path d="M8 11l5 5M10.5 14.5L5 20"/>',
		target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"' + F + '/><circle cx="12" cy="12" r=".8"/>',
		bolt: '<path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z"' + F + '/>',
		layers: '<path d="M12 3l9 5-9 5-9-5z"' + F + '/><path d="M3 13l9 5 9-5M3 17l9 5 9-5"/>',
		orbs: '<circle cx="12" cy="12" r="3"' + F + '/><circle cx="12" cy="4" r="1.5"/><circle cx="19" cy="8" r="1.5"/><circle cx="19" cy="16" r="1.5"/><circle cx="12" cy="20" r="1.5"/><circle cx="5" cy="16" r="1.5"/><circle cx="5" cy="8" r="1.5"/>',
		infinity: '<path d="M7 9a3 3 0 1 0 0 6c3 0 7-6 10-6a3 3 0 1 1 0 6c-3 0-7-6-10-6z"/>',
		flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"' + F + '/>',
		party: '<circle cx="8" cy="8" r="3"' + F + '/><circle cx="16" cy="8" r="3"' + F + '/><path d="M3 20a5 5 0 0 1 10 0M11 20a5 5 0 0 1 10 0"/>',
		void: '<circle cx="12" cy="12" r="8"' + F + '/><path d="M12 4a8 8 0 0 1 0 16 4 4 0 0 1 0-8 4 4 0 0 0 0-8z"/>',
		hourglass: '<path d="M6 3h12M6 21h12M7 3c0 5 10 6 10 9s-10 4-10 9M17 3c0 5-10 6-10 9s10 4 10 9"/>',
		star: '<path d="M12 2l2.6 6.9L22 9.3l-5.6 4.6 1.9 7.1L12 17l-6.3 4 1.9-7.1L2 9.3l7.4-.4z"' + F + '/>',
		fist: '<path d="M6 13.5V9.8a1.6 1.6 0 0 1 3.2 0 1.6 1.6 0 0 1 3.2 0 1.6 1.6 0 0 1 3.2 0V15a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5z"' + F + '/>',
		sanctum: '<path d="M4 20h16M6 20v-8M10 20v-8M14 20v-8M18 20v-8M3 12l9-7 9 7z"' + F + '/>',
		rooms: '<rect x="3" y="4" width="8" height="7"' + F + '/><rect x="13" y="4" width="8" height="7"/><rect x="3" y="13" width="18" height="7"/>'
	};
	global.HubIcon = function(name){
		return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.star) + '</svg>';
	};
})(typeof window !== 'undefined' ? window : globalThis);
