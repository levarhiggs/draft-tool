// playoffs-summary.js — "All seasons" Playoffs view (playoffs.html), 2026-12-06.
//
// Levar: the default Playoffs view shows the last three seasons side by side
// as compact summary cards (the upcoming season as a question-mark preview).
// Wide screens show all three; phones/tablets swipe between them and open on
// the most recent COMPLETED season. Picking one season in the dropdown opens
// its full bracket page (playoffs-{code}.html, see playoffs-seasons.js).
//
// Results are frozen history, so they are hand-entered here like the season
// bracket pages themselves (playoffs-26.3.js / playoffs-26.2.js SEEDS/GAMES).
// Seed badges show only on the two teams that reached the Championship
// (Levar), plus the upcoming season's placeholder slots, where the seed number
// is the only thing showing how the bracket runs.
//
// TO ADD A SEASON: put it at the top of SUMMARY and drop the oldest one.
import { teamColorsFor } from './coaches-config.js';
import { buildIconIndex, iconUrl } from './players-data.js';
import { getSeason } from './season-config.js';
import { mountPlayoffSeasonSelect, redirectToSeasonPage } from './playoffs-seasons.js';

// Game = [bracket, seedA, seedB, winnerSeed|null]; null = a bye slot.
// Columns line up round to round: each Round 1 game sits above the Round 2
// game it feeds. Bracket A is columns 1-2, Bracket B columns 3-4.
const SUMMARY = [
  { code: '26.4', tag: 'Upcoming · 11 teams', upcoming: true, seeds: {},
    r1: [['A', 9, 8, null], null, ['B', 11, 6, null], ['B', 10, 7, null]],
    r2: [['A', 1, '?', null], ['A', 4, 5, null], ['B', 3, '?', null], ['B', 2, '?', null]],
    semi: [['A', '?', '?', null], ['B', '?', '?', null]], final: ['?', '?', null],
    note: 'Seeds 1-5 skip Round 1. Seeds 6-11 play in, and 4 vs 5 meets in Round 2. Seeding comes from the final regular-season standings.' },
  { code: '26.3', tag: '11 teams', coach: 'Coach Kevin K.', photo: 'assets/26.3-champions.jpg',
    seeds: { 1: 'Black', 2: 'Purple', 3: 'Lime Shock', 4: 'Neon Yellow', 5: 'Maroon', 6: 'Gold',
             7: 'True Red', 8: 'Grey Concrete', 9: 'Carolina Blue', 10: 'White', 11: 'Burnt Orange' },
    r1: [['A', 9, 8, 9], null, ['B', 11, 6, 6], ['B', 10, 7, 7]],
    r2: [['A', 1, 9, 9], ['A', 4, 5, 4], ['B', 3, 6, 3], ['B', 2, 7, 2]],
    semi: [['A', 9, 4, 9], ['B', 3, 2, 3]], final: [9, 3, 3],
    roster: ['Michael Salinas-Berger', 'Angel Forero', 'Gabriel Aviser', 'Jaxon Perry', 'Richard Koke', 'Joseph Koval', 'Jeremiah Orsini', 'Aneesh Murthy'] },
  { code: '26.2', tag: '12 teams', coach: 'Coach Mike C.', photo: 'assets/26.2-champions.jpg',
    seeds: { 1: 'True Red', 2: 'Deep Orange', 3: 'Black', 4: 'Gold', 5: 'Forest Green', 6: 'White',
             7: 'Grey Concrete', 8: 'Maroon', 9: 'Purple', 10: 'Neon Yellow', 11: 'Lime Shock', 12: 'Carolina Blue' },
    r1: [['A', 9, 8, 8], ['A', 12, 5, 12], ['B', 11, 6, 6], ['B', 10, 7, 7]],
    r2: [['A', 1, 8, 1], ['A', 4, 12, 4], ['B', 3, 6, 3], ['B', 2, 7, 2]],
    semi: [['A', 1, 4, 4], ['B', 3, 2, 3]], final: [4, 3, 3],
    roster: ['Bryce Cabrera', 'Chance Densmore', 'Dylan Cabrera', 'Ayden Gutierrez', 'Sebastian Gutierrez',
             'Alec Amisial', 'Timmy Priester', 'Carter Bleus'] },
];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hexFor = (code, team) =>
  Object.values(teamColorsFor(code)).find(v => v.name === team)?.hex || '#555';

function chip(S, seed, st = '') {
  const team = S.seeds[seed];
  const cls = st ? ` ${st}` : '';
  if (!team) {
    const n = typeof seed === 'number' ? seed : '';
    return `<span class="ps-chip${cls}" style="background:#252a3a" title="${n ? 'Seed ' + n : 'To be decided'}"><span class="q">?</span>${n ? `<span class="sd">${n}</span>` : ''}</span>`;
  }
  const edge = team === 'Black' || team === 'White' ? ' edge' : '';
  const icon = iconUrl(team);
  const seedBadge = S.final.includes(seed) ? `<span class="sd">${seed}</span>` : '';
  return `<span class="ps-chip${cls}${edge}" style="background:${hexFor(S.code, team)}" title="${esc(team)} (seed ${seed})">
      <span class="q" style="color:#fff">${esc(team[0])}</span>
      ${icon ? `<img src="${icon}" alt="" loading="lazy" onerror="this.remove()">` : ''}${seedBadge}</span>`;
}
// Champions roster under the photo (Levar): first name + last initial, A-Z.
const shortName = full => {
  const [first, ...rest] = String(full).trim().split(/\s+/);
  return rest.length ? `${first} ${rest[0][0].toUpperCase()}.` : first;
};
const rosterHtml = names => !names?.length ? '' :
  `<ul class="ps-roster" aria-label="Champions roster">${names.map(shortName)
    .sort((a, b) => a.localeCompare(b)).map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
const st = (g, s) => g[3] == null ? '' : g[3] === s ? 'w' : 'l';
const game = (S, g) => !g
  ? `<div class="ps-g bye">BYE</div>`
  : `<div class="ps-g ${g[0]}">${chip(S, g[1], st(g, g[1]))}${chip(S, g[2], st(g, g[2]))}</div>`;

function card(S) {
  const name = getSeason(S.code)?.name || S.code;
  const [fa, fb, fw] = S.final;
  const champ = fw != null ? S.seeds[fw] : null;
  const fst = s => fw == null ? '' : fw === s ? 'w' : 'l';
  const nm = s => `<div class="nm ${fw == null ? '' : fw === s ? 'wn' : 'ln'}">${esc(S.seeds[s] || 'TBD')}</div>`;
  const photo = S.photo
    ? `<div class="ps-photo"><img src="${S.photo}" alt="${esc(name)} champions with their trophies" loading="lazy"></div>`
    : `<div class="ps-photo empty">🏆 Champions photo goes here in the spring</div>`;
  return `<article class="ps-card${S.upcoming ? ' upcoming' : ''}" aria-label="${esc(name)} playoffs">
    <div class="ps-head"><h2>${esc(name.toUpperCase())}</h2><span class="ps-tag${S.upcoming ? ' live' : ''}">${esc(S.tag)}</span></div>
    <div class="ps-champ">${champ ? chip(S, fw) : '<span class="ps-chip" style="background:#252a3a"><span class="q">?</span></span>'}
      <div><small>CHAMPIONS</small>${champ ? '👑 ' + esc(S.coach || champ) : 'To be crowned'}${champ && S.coach ? `<span class="tm">${esc(champ)}</span>` : ''}</div></div>
    <div class="ps-lane"><span class="la">◀ Bracket A</span><span class="lb">Bracket B ▶</span></div>
    <div class="ps-rl">ROUND 1</div><div class="ps-row">${S.r1.map(g => game(S, g)).join('')}</div>
    <div class="ps-rl">ROUND 2</div><div class="ps-row">${S.r2.map(g => game(S, g)).join('')}</div>
    <div class="ps-rl">SEMIFINALS</div><div class="ps-row semi">${S.semi.map(g => game(S, g)).join('')}</div>
    <div class="ps-final">
      <div>${chip(S, fa, fst(fa))}${nm(fa)}</div><div class="vs">VS</div><div>${chip(S, fb, fst(fb))}${nm(fb)}</div>
    </div>
    ${photo}
    ${rosterHtml(S.roster)}
    ${S.note ? `<p class="ps-note">${esc(S.note)}</p>` : ''}
  </article>`;
}

const shelf = document.getElementById('ps-shelf');
let idx = Math.max(0, SUMMARY.findIndex(s => !s.upcoming));
const cards = () => [...shelf.children];
const isCarousel = () => getComputedStyle(shelf).display === 'flex';

function centre(smooth = false) {
  if (!isCarousel()) return;
  const c = cards()[idx]; if (!c) return;
  const s = shelf.getBoundingClientRect(), r = c.getBoundingClientRect();
  shelf.scrollTo({ left: shelf.scrollLeft + r.left - s.left - (s.width - r.width) / 2, behavior: smooth ? 'smooth' : 'auto' });
}
function go(d) { idx = Math.max(0, Math.min(SUMMARY.length - 1, idx + d)); centre(true); }

function render() {
  const left = shelf.scrollLeft;
  shelf.innerHTML = SUMMARY.map(card).join('');
  shelf.scrollLeft = left;
}

async function init() {
  if (redirectToSeasonPage('all')) return;
  mountPlayoffSeasonSelect('all');
  // Letter chips first, logos once the Drive icon index is in (same as the
  // bracket pages), so the cards never wait on Drive.
  render();
  requestAnimationFrame(() => centre());
  document.getElementById('ps-prev')?.addEventListener('click', () => go(-1));
  document.getElementById('ps-next')?.addEventListener('click', () => go(1));
  document.addEventListener('keydown', e => {
    if (e.target.closest?.('input,select,textarea')) return;
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });
  try { await buildIconIndex(); render(); } catch { /* letters stay */ }
}

init();
