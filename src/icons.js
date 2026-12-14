// Weapon silhouettes for the weapon wheel, drawn in a 100x40 box (muzzle/tip pointing right).
// All original line-art: each is built to read as its weapon type at a glance.
const O = 'fill="none" stroke="currentColor"';
export const ICONS = {
  // ---------------------------------------------------------------- pistols
  pistol: `<path d="M22 10h52v9H52l-3 4h-8l-2 4-4 11H24l5-15h-7z"/><path d="M40 23h8l-2 6h-5z" ${O} stroke-width="2"/>`,
  silenced: `<path d="M8 12h40v8H33l-2 3h-7l-2 4-3 10H9l4-14H8z"/><path d="M24 23h6l-1.5 5h-4z" ${O} stroke-width="1.8"/><rect x="48" y="11" width="46" height="10" rx="3"/><path d="M56 11v10M86 11v10" stroke="#0007" stroke-width="1"/>`,
  deagle: `<path d="M14 7h70l6 4v9H50l-3 4h-9l-2 3-4 12H15l5-17h-6z"/><path d="M18 9h64" stroke="#0006" stroke-width="1.5"/><path d="M38 24h9l-2 6h-6z" ${O} stroke-width="2"/><rect x="60" y="11" width="3" height="6" fill="#0005"/><rect x="66" y="11" width="3" height="6" fill="#0005"/><rect x="72" y="11" width="3" height="6" fill="#0005"/>`,
  automag: `<path d="M8 9h86v9H44l-3 4h-8l-2 3-4 12H11l5-16H8z"/><rect x="10" y="6" width="82" height="3" rx="1"/><path d="M30 22h9l-2 6h-5z" ${O} stroke-width="2"/>`,
  taser: `<path d="M24 9h52c4 0 5 2 5 5v8c0 3-1 4-5 4H54l-4 4h-7l-3 8H28l5-13h-9z"/><rect x="81" y="7" width="13" height="21" rx="2"/><path d="M84 12h7M84 17h7M84 22h7" stroke="#0007" stroke-width="1.4"/><path d="M45 25h7l-2 5h-4z" ${O} stroke-width="1.8"/><path d="M96 9l3 -3M96 26l3 3" ${O} stroke-width="1.5"/>`,

  // ---------------------------------------------------------------- SMGs
  uzi: `<rect x="22" y="9" width="56" height="13" rx="2"/><rect x="78" y="12" width="12" height="5"/><path d="M44 22h10v17h-10z"/><path d="M60 22h6l-2 5h-6" ${O} stroke-width="2"/><path d="M22 10l-10-4H4v4h7l11 4" ${O} stroke-width="2.4"/><rect x="66" y="6" width="4" height="3"/>`,
  smg: `<path d="M16 11h44v-2h24v12H60v-2H38l-3 4h-8l-3 9H15l4-12h-3z"/><rect x="84" y="13" width="8" height="5"/><path d="M48 19h7c0 6 1 11 4 16l-6 2c-3-5-5-11-5-18z"/><path d="M16 12H4v7h8l4-3" ${O} stroke-width="2.6"/><rect x="38" y="6" width="8" height="3"/>`,
  ump: `<path d="M18 8h66v14H60l-2 3h-6v-3H40l-3 4h-8l-3 9H17l4-13h-3z"/><rect x="84" y="12" width="9" height="6"/><rect x="47" y="22" width="9" height="16" rx="1"/><path d="M18 9H5v12h6l7-4" ${O} stroke-width="3"/><rect x="28" y="5" width="44" height="3"/>`,
  cqb: `<path d="M24 11h30v-1h28v10H54v1H46l-3 4h-7l-3 9h-9l3-11h-7z"/><rect x="82" y="13" width="13" height="4"/><rect x="31" y="4" width="13" height="6" rx="1"/><circle cx="37.5" cy="7" r="1.6" fill="#0008"/><path d="M50 20h7l3 12h-7z"/><path d="M62 20h6v10h-6z"/><path d="M24 12H10l-4 8h5l13-4" ${O} stroke-width="2.6"/>`,

  // ---------------------------------------------------------------- rifles
  m16: `<path d="M20 13h36v-2h20v8H56l-4 2H44l-3 3h-6l-3 7h-7l3-9h-8z"/><rect x="76" y="14" width="22" height="3"/><path d="M78 14l3-7h2l1 7z"/><path d="M30 13V7h22v6" ${O} stroke-width="2.4"/><path d="M44 20h6l6 15-6 2z"/><path d="M20 13L3 16v9l17-3z"/>`,
  ak47: `<path d="M24 12h40v-1h18v3h16v3H82v3H64v1H50l-2 2h-7l-3 7h-7l3-9h-12z"/><rect x="52" y="8" width="26" height="3" rx="1.5"/><path d="M46 21h7c2 6 6 11 11 14l-4 4c-7-4-12-10-14-18z"/><path d="M24 13L4 18v7l20-5z"/>`,
  aug: `<path d="M8 22c0-8 4-12 12-12h52l10 3h14v4H82v4H60c-2 3-3 4-6 4H44l-2 9h-8l2-9H14c-4 0-6-1-6-3z"/><rect x="34" y="4" width="28" height="5" rx="2.5"/><path d="M40 9v2M56 9v2" stroke="currentColor" stroke-width="2"/><path d="M62 21h5l-1 10h-5z"/><path d="M22 22h8l-1 12h-8z"/>`,
  l85: `<path d="M6 13h76v-1h14v4H82v5H58l-2 3h-8l-3 10h-8l3-10h-8v-1H14L6 22z"/><rect x="38" y="4" width="26" height="6" rx="3"/><rect x="40" y="9" width="3" height="4"/><rect x="58" y="9" width="3" height="4"/><path d="M20 22h8l-2 12h-8z"/>`,

  // ---------------------------------------------------------------- shotguns
  shotgun: `<path d="M2 18l14-6h26l4 4h52v5H62v4H44v-3h-4l-6 4H18L6 30z"/><rect x="62" y="21" width="20" height="6" rx="2"/>`,
  saiga: `<path d="M22 12h44v-1h14v3h16v5H80v2H66v1H50l-2 3h-7l-3 8h-8l3-10h-11z"/><rect x="42" y="21" width="13" height="16" rx="1.5"/><path d="M22 13L5 17v8l17-4z"/><rect x="92" y="13" width="5" height="7"/>`,

  // ---------------------------------------------------------------- heavy
  m60: `<path d="M16 11h38v-2h10v4h34v4H64v4H56l-2 3h-7l-3 7h-7l3-10H16z"/><rect x="38" y="20" width="12" height="9" rx="1"/><path d="M78 17l-6 20M80 17l6 20" ${O} stroke-width="2.4"/><path d="M16 11L3 14v9l13-2z"/><path d="M24 7h18" ${O} stroke-width="2.4"/>`,
  minigun: `<path d="M8 12h26v16H8z"/><rect x="34" y="14" width="6" height="12"/><rect x="40" y="13" width="56" height="3" rx="1.5"/><rect x="40" y="18.5" width="56" height="3" rx="1.5"/><rect x="40" y="24" width="56" height="3" rx="1.5"/><rect x="52" y="11" width="4" height="18" rx="1"/><rect x="86" y="11" width="4" height="18" rx="1"/><path d="M14 12V5h16v7" ${O} stroke-width="2.6"/><path d="M18 28l-2 9h8l1-9"/>`,
  railgun: `<path d="M8 15h32v-4h6v14h-6v-2H32l-3 3h-6l-3 9h-8l3-12H8z"/><rect x="40" y="9" width="58" height="4" rx="1"/><rect x="40" y="25" width="58" height="4" rx="1"/><rect x="40" y="16.5" width="54" height="5" rx="2.5" opacity=".55"/><rect x="56" y="7" width="3" height="24"/><rect x="72" y="7" width="3" height="24"/><rect x="88" y="7" width="3" height="24"/>`,
  flamegun: `<path d="M14 12h40v-1h24v4H54v5H40l-3 3h-6l-3 10h-8l3-13h-6z"/><rect x="78" y="10" width="8" height="7" rx="1"/><rect x="34" y="21" width="30" height="11" rx="5.5"/><path d="M14 13L4 16v7l10-3z"/><path d="M89 13c4-4 8-3 9-7 1 5-2 6 0 9-3-1-4 1-6 1z" opacity=".85"/>`,

  // ---------------------------------------------------------------- explosives
  rpg: `<rect x="6" y="15" width="64" height="8" rx="2"/><path d="M2 14h7v10H2z"/><path d="M70 15h6l6-7h8c5 0 9 5 9 11s-4 11-9 11h-8l-6-7h-6z"/><path d="M30 23h7l-3 11h-7z"/><path d="M48 23h6l-1 8h-6z"/><rect x="40" y="10" width="7" height="5"/>`,
  gl: `<rect x="56" y="11" width="38" height="11" rx="2"/><rect x="30" y="8" width="26" height="18" rx="6"/><path d="M34 13h18M34 17h18M34 21h18" stroke="#0006" stroke-width="1.6"/><path d="M30 14H18l-3 4h-3v6h11l7-2z"/><path d="M20 22h7l-3 12h-7z"/><path d="M62 22h6l-1 9h-6z"/><path d="M12 16L3 13v13h9" ${O} stroke-width="2.6"/>`,
  bomb: `<rect x="14" y="9" width="44" height="7" rx="3.5"/><rect x="14" y="17" width="44" height="7" rx="3.5"/><rect x="14" y="25" width="44" height="7" rx="3.5"/><rect x="30" y="7" width="6" height="27" fill="#0006"/><path d="M58 20c8 0 10-8 18-8" ${O} stroke-width="1.8"/><rect x="76" y="6" width="16" height="24" rx="3"/><circle cx="84" cy="13" r="3.4" fill="#0007"/><rect x="79" y="20" width="10" height="2" fill="#0007"/><rect x="79" y="24" width="10" height="2" fill="#0007"/>`,

  // ---------------------------------------------------------------- melee
  bat: `<path d="M4 18l4-2h6l60-5c10-1 20 2 22 9-2 7-12 10-22 9L14 24H8l-4-2z"/>`,
  knife: `<rect x="6" y="16" width="32" height="9" rx="3"/><path d="M10 18.5h24M10 22.5h24" stroke="#0005" stroke-width="1"/><rect x="38" y="11" width="5" height="19" rx="1.5"/><path d="M43 15h36c6 0 12 1 17 4-6 4-14 6-24 6H43z"/><path d="M47 16.5h33" stroke="#0004" stroke-width="1.2"/>`,
  baton: `<rect x="6" y="17" width="88" height="7" rx="3.5"/><rect x="22" y="17" width="7" height="19" rx="3"/><rect x="2" y="15.5" width="14" height="10" rx="3"/>`,
  axe: `<rect x="4" y="18" width="78" height="6" rx="3"/><path d="M66 12h14v18H66z"/><path d="M76 12c6-3 10-7 12-10 6 5 9 12 9 19s-3 14-9 19c-2-3-6-7-12-10z"/><rect x="58" y="12" width="6" height="6" rx="1"/>`,
  urinal: `<path d="M37 7h26c3 0 5 2 5 5v13c0 8-8 14-18 14s-18-6-18-14V12c0-3 2-5 5-5z"/><path d="M41 15h18v9c0 5-4 9-9 9s-9-4-9-9z" fill="#0007"/><rect x="47" y="0" width="6" height="8"/><rect x="52" y="1" width="9" height="3" rx="1.5"/><circle cx="50" cy="29" r="1.6"/>`,
  urinal2: `<path d="M37 7h26c3 0 5 2 5 5v7l-5 3 3 5-5 3 1 5c-3 3-7 4-12 4-10 0-18-6-18-14V12c0-3 2-5 5-5z"/><path d="M41 15h18v5l-4 3 2 4-3 3c-1 2-2 3-4 3-5 0-9-4-9-9z" fill="#0007"/><path d="M43 7l3 5-2 3M60 7l-2 4 3 3" ${O} stroke="#0009" stroke-width="1.4"/><rect x="47" y="1" width="6" height="7"/><path d="M72 22l4-2 1 4zM74 30l5 1-3 3z"/>`,
  urinal3: `<path d="M30 12l10-6 9 3 11-4 8 7 8-1-3 9 5 7-12 5-5-4-10 6-8-6-9 2 3-9z"/><path d="M38 14l6 8-4 6M57 12l2 9 7 4" ${O} stroke="#0008" stroke-width="1.4"/><path d="M36 18l8-2 4 5" fill="#0006"/>`,
  fists: `<g transform="translate(30 2)"><rect x="4" y="10" width="34" height="22" rx="8"/><rect x="0" y="6" width="9" height="10" rx="4"/><rect x="10" y="4" width="9" height="10" rx="4"/><rect x="20" y="4" width="9" height="10" rx="4"/><rect x="30" y="6" width="9" height="10" rx="4"/><rect x="34" y="18" width="10" height="9" rx="4"/></g>`,

  // ---------------------------------------------------------------- special
  jetpack: `<rect x="30" y="4" width="15" height="26" rx="7"/><rect x="55" y="4" width="15" height="26" rx="7"/><rect x="43" y="9" width="14" height="14" rx="2"/><path d="M33 30h9l-1 3h-7zM58 30h9l-1 3h-7z"/><path d="M37.5 34c-2 2-2 4 0 6 2-2 2-4 0-6zM62.5 34c-2 2-2 4 0 6 2-2 2-4 0-6z" opacity=".85"/>`,
};
