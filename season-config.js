// season-config.js — the season registry.
//
// This is the single source of truth for "what seasons exist, which one is
// current, and where each one's data lives." Every per-season constant that
// used to be hardcoded in players-data.js / schedule-data.js belongs here.
//
// ── SEASON CODE FORMAT ───────────────────────────────────────────────────────
// Last two digits of the year + "." + a FIXED season number:
//   Spring = 1, Summer = 2, Fall = 3, Winter = 4
// The number is fixed by season type regardless of which seasons this league
// actually runs, so the scheme stays stable if a season type is added later.
//   Summer 2026 = 26.2      Fall 2026 = 26.3
//
// ── TO ADD A NEW SEASON ──────────────────────────────────────────────────────
//   1. Add an entry to SEASONS below (code, name, sheet URL, folder IDs)
//   2. Change CURRENT_SEASON to its code
//   3. Mark the previous season status: 'complete'
// That's the whole switch — no other file needs editing.

// ── The season the app defaults to ───────────────────────────────────────────
export const CURRENT_SEASON = '26.4';

// Status values:
//   'active'   — in progress; data is writable
//   'complete' — finished; historical, read-only (scores locked)
//   'setup'    — being built; not yet shown to coaches
export const SEASONS = {
  '26.2': {
    code:        '26.2',
    name:        'Summer 2026',
    longName:    'CSBC SJV Summer 2026',
    status:      'complete',
    sheetCsvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQjE0aS5--XrlMU0YAnvS_dQVontr10xdYNPg5OxDe6rkoOzvGkQZ1vsRnKjfPSPP7SHr5g7YJRKbwp/pub?output=csv',
    scheduleCsvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTCOk033NnCmR_lgFCWNLkMSdqNSAHbQ7PtldyAsf1qvh9YQdVP6gxntlYRoapaIMfumz0jRoXBeT-1/pub?output=csv',
    photosFolderId: '1oJCTtCalNQTcQbMsZaOAa4VyAnJr35EV',
    videosFolderId: '1xJq9RH6DTvP3xsAwABlBzBqWw2NtX63q',
    iconsFolderId:  '1vp_UF_Zk3uKiCJ_6I9pCya7nFveR3_II',
  },

  '26.3': {
    code:        '26.3',
    name:        'Fall 2026',
    longName:    'CSBC SJV Fall 2026',
    status:      'complete',
    sheetCsvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ0PoVbwQIFlpXHC9EDjRIdi_VlozZ93GnBWEhu3zIZdxWLa2pCz32zlcK0intKWenfnjhmV4ThSXX8/pub?output=csv',
    scheduleCsvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTyeo0qxHL7dE5wVbSW95lsFUqbFZrVTLVhVPCiWPVlTKNBfKKQZs5eKS9WjuGU7dy1pBjnVOKPG9cL/pub?output=csv',
    photosFolderId: '1xkM8AOWc_tOCwiXJsXVtK3wMWdCbi99Z',
    videosFolderId: '1oTuWp5fC5lVM7csgPt0lPr2_wEPuF2UM',
    // Fall teams/colors aren't assigned until ~1-2 days before the first game
    // (see SEASON_INTAKE_RECONSTRUCTION.md), so team icons still come from 26.2.
    iconsFolderId:  '1vp_UF_Zk3uKiCJ_6I9pCya7nFveR3_II',
  },

  // Winter 2026-27 JV Boys, started 2026-12-06 (tryouts day). 85 players (85 = Keno Turner, added the same morning),
  // IDs 01-84 from the director's printed draft list. Name slips and photo
  // folders carry a "W26-" prefix (W26-07); the app keeps the bare "07"
  // (sorting and Drive filename matching use the number — players-data.js
  // strips a W26- prefix off Drive filenames so either naming works).
  //
  // sheetCsvUrl: the published "winter-2026-roster" Google Sheet (Levar's
  // Drive, published 2026-12-06). sheetCsvFallbackUrl: the same roster
  // committed in this repo, used only if the Sheet fetch fails — so tryouts
  // never show an empty directory. Late write-ins go in the Sheet (IDs 85+).
  '26.4': {
    code:        '26.4',
    name:        'Winter 2026',
    longName:    'CSBC SJV Winter 2026',
    status:      'active',
    sheetCsvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRZgfUdSAtPNEDg40Ydcz_sSpXipInoMYabdiraVf8Gx2iOq9IXD_aVH4FyIXOC73qzLeu7KzdTBxPp/pub?gid=0&single=true&output=csv',
    sheetCsvFallbackUrl: 'winter-2026-roster.csv',
    // Committed in this repo (built from the league's published JV Boys
    // schedule), not a Google Sheet. Same columns as the Fall sheet.
    scheduleCsvUrl: 'winter-2026-schedule.csv',
    // "CSBC Winter 2026-27 Photos/Videos" in Levar's My Drive (2026-12-06).
    // Photos seeded with each returning player's latest photo (W26-NN.jpg)
    // and "No Image Available" placeholders for everyone else.
    photosFolderId: '1MFCfljenOc_I20zyZI42mVdbEayVeBSC',
    videosFolderId: '1osN9U1UJNwO-3Yg5pNs0_NGvDkxGQNfa',
    iconsFolderId:  '1vp_UF_Zk3uKiCJ_6I9pCya7nFveR3_II',
  },
};

// ── Which season the SCHEDULE-driven pages read ──────────────────────────────
// Deliberately separate from CURRENT_SEASON. During tryouts/draft, the roster
// has flipped to the new season but there is no new schedule yet — so
// Schedules/Gameboard/Standings/Playoffs must keep showing the previous
// season's completed games rather than rendering empty.
//
// Winter 2026 schedule published 2026-12-24, so this follows CURRENT_SEASON
// again. Pin it to the finished season's code during the next tryouts/draft.
export const SCHEDULE_SEASON = CURRENT_SEASON;

// ── Accessors ────────────────────────────────────────────────────────────────

export function getSeason(code) {
  return SEASONS[code] || SEASONS[CURRENT_SEASON];
}

export function currentSeason() {
  return SEASONS[CURRENT_SEASON];
}

export function scheduleSeason() {
  return SEASONS[SCHEDULE_SEASON];
}

/**
 * Calendar year of a game played in `month` (1-12) of a season. Schedule dates
 * carry no year ("01/09 - Sat"), and Winter (.4) runs past New Year: "26.4"
 * December games are 2026, January-June games are 2027.
 */
export function gameYear(code, month) {
  const [yy, type] = String(code).split('.');
  const year = 2000 + Number(yy);
  return type === '4' && month <= 6 ? year + 1 : year;
}

/** Season codes, newest first — for a season switcher UI. */
export function allSeasonCodes() {
  return Object.keys(SEASONS).sort().reverse();
}

/**
 * Which season the page should display.
 * Honors a ?season=26.2 URL param so any past season can be linked directly;
 * unknown codes fall back to the current season.
 */
export function resolveSeason() {
  try {
    const q = new URLSearchParams(location.search).get('season');
    if (q && SEASONS[q]) return SEASONS[q];
  } catch { /* no-op: non-browser context */ }
  return currentSeason();
}

/** True when the season is finished — writes must be refused. */
export function isReadOnly(code) {
  const s = SEASONS[code];
  return !s || s.status === 'complete';
}

/**
 * sessionStorage keys MUST be season-scoped. The caches (playerSheet,
 * driveIndex, iconIndex, scheduleSheet) are season-blind by nature: without
 * the code in the key, a coach who used the app last season gets served the
 * previous season's roster from cache until they close the tab.
 */
export function cacheKey(base, code = CURRENT_SEASON) {
  return `${base}:${code}:${CACHE_EPOCH}`;
}

/**
 * Bump to invalidate every cached sessionStorage index for all clients.
 *
 * Needed when a bug could have written a BAD cache that would otherwise
 * persist for a viewer's whole session. v2: buildDriveIndex used to cache a
 * failed photo fetch as an authoritative empty index, which made photos
 * silently vanish until the tab was closed.
 */
// v3 (2026-12-06): Winter photo folder went live after an earlier build had
// cached an empty 26.4 photo index.
// v4 (2026-12-31): league moved 7 Winter games; drop schedules cached before.
const CACHE_EPOCH = 'v4';
