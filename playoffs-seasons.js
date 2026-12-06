// playoffs-seasons.js — registry of every season's Playoffs page, plus the
// "Season" dropdown shown under each page's masthead.
//
// Each finished season keeps its own frozen page (playoffs-{code}.html +
// playoffs-{code}.js) so an old bracket never has to be re-derived from live
// data. playoffs.html is always the CURRENT season — it's what the side
// menu's Playoffs link opens.
//
// ── TO ARCHIVE A SEASON ──────────────────────────────────────────────────────
//   playoffs.html is now the "All seasons" summary page (playoffs-summary.js).
//   1. Give the finished season's bracket its own playoffs-{code}.html and
//      playoffs-{code}.js, pinned to that season (see playoffs-26.3.js:
//      teamColorsFor etc. with an explicit code).
//   2. Add the season to PLAYOFF_PAGES below, right after 'all'.
//   3. Add its card at the top of SUMMARY in playoffs-summary.js and drop the
//      oldest card.
//   4. Add the new files to sw.js's SHELL and bump its CACHE version.
import { getSeason } from './season-config.js';

// The first entry is the default Playoffs page: since 2026-12-06 that is the
// "All seasons" summary cards (playoffs.html + playoffs-summary.js). Each
// season's full bracket follows, newest first, on its own frozen page.
export const PLAYOFF_PAGES = [
  { code: 'all',  page: 'playoffs.html', label: 'All seasons' },
  { code: '26.3', page: 'playoffs-26.3.html' },
  { code: '26.2', page: 'playoffs-26.2.html' },
];

/**
 * ?season=26.2 on playoffs.html jumps to that season's archived page, so the
 * same ?season= links the rest of the app uses work here too. Call before
 * rendering; returns true when a redirect is under way.
 */
export function redirectToSeasonPage(currentCode) {
  let q = null;
  try { q = new URLSearchParams(location.search).get('season'); } catch { /* no-op */ }
  if (!q || q === currentCode) return false;
  const entry = PLAYOFF_PAGES.find(p => p.code === q);
  if (!entry) return false;
  location.replace(entry.page);
  return true;
}

/** Fills #pg-season-switch with the dropdown; selecting a season opens its page. */
export function mountPlayoffSeasonSelect(currentCode) {
  const host = document.getElementById('pg-season-switch');
  if (!host) return;
  const options = PLAYOFF_PAGES.map(p => {
    const label = p.label || getSeason(p.code)?.name || p.code;
    return `<option value="${p.page}" ${p.code === currentCode ? 'selected' : ''}>${label}</option>`;
  }).join('');
  host.innerHTML = `
    <label class="pg-season-label" for="pg-season-select">Season</label>
    <select id="pg-season-select" class="pg-season-select">${options}</select>`;
  host.querySelector('select').addEventListener('change', e => {
    location.href = e.target.value;
  });
}
