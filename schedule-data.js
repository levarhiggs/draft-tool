// schedule-data.js — season schedule Sheet CSV fetch + parse, and date helpers.
// Mirrors players-data.js's CSV fetch pattern but is a standalone module —
// players-data.js is left untouched.

// The schedule season is deliberately SEPARATE from the roster season: during
// tryouts/draft the roster has already flipped to the new season, but that
// season has no schedule yet (released ~1 week before games). Until then these
// pages keep showing the previous season's completed games.
// See SCHEDULE_SEASON in season-config.js for how to flip this over.
import { scheduleSeason, getSeason, cacheKey, gameYear } from './season-config.js';

const SEASON = scheduleSeason();

export const SCHEDULE_SEASON_CODE = SEASON.code;
export const SCHEDULE_SEASON_NAME = SEASON.name;
export const SCHEDULE_CSV_URL     = SEASON.scheduleCsvUrl;

export const COL = {
  GAME:        'Game #',
  DAY:         'Day',
  DATE:        'Date',
  TIME:        'Time',
  VISITOR:     'Visitor',
  HOME:        'Home',
  LOCATION:    'Location',
  FILTER:      'FILTER',
  V:           'V',
  H:           'H',
  DESCR:       'DESCR',
  V_SCORE:     'V_SCORE',
  H_SCORE:     'H_SCORE',
  WINNER:      'WINNER',
  FINAL_SCORE: 'Final Score',
};

// ── Sheet fetch ───────────────────────────────────────────────────────────────

export async function fetchSchedule() {
  return fetchScheduleForSeason(SEASON.code);
}

// Season-parameterized variant — lets a page (e.g. Schedules' season
// switcher) fetch a DIFFERENT season's games than the one this module
// resolved to at load, without a page reload. Returns [] rather than
// throwing when that season has no schedule published yet (scheduleCsvUrl
// === ''), same as an empty sheet would.
export async function fetchScheduleForSeason(code) {
  const season = getSeason(code);
  if (!season.scheduleCsvUrl) return [];
  const CK = cacheKey('scheduleSheet', season.code);
  const cached = sessionStorage.getItem(CK);
  if (cached) return JSON.parse(cached);
  const res = await fetch(season.scheduleCsvUrl);
  if (!res.ok) throw new Error(`Schedule sheet fetch failed: ${res.status}`);
  const text = await res.text();
  const games = parseCSV(text);
  sessionStorage.setItem(CK, JSON.stringify(games));
  return games;
}

function parseCSV(text) {
  const lines = text.trim().split('\n');
  const headers = splitCSVLine(lines[0]);
  return lines.slice(1).filter(l => l.trim()).map(line => {
    const vals = splitCSVLine(line);
    const obj = {};
    headers.forEach((h, i) => { obj[h.trim()] = (vals[i] || '').trim(); });
    return obj;
  });
}

function splitCSVLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') { inQuotes = !inQuotes; }
    else if (ch === ',' && !inQuotes) { result.push(cur); cur = ''; }
    else { cur += ch; }
  }
  result.push(cur);
  return result;
}

// ── Date helpers ───────────────────────────────────────────────────────────────

// Turns "07/07 - Tue" + "6:30 PM" into a real JS Date. The sheet carries no
// year, so it comes from the season code (see gameYear in season-config.js) —
// never from today's date. Guessing from "now" broke twice: a "roll to next
// year if >60 days past" rule threw a finished Summer season into 2027, and
// plain current-year would put Winter's January games 11 months in the past.
export function parseGameDate(dateStr, timeStr, code = SEASON.code) {
  if (!dateStr) return null;

  const dateMatch = String(dateStr).match(/(\d{1,2})\/(\d{1,2})/);
  if (!dateMatch) return null;
  const month = parseInt(dateMatch[1], 10);
  const day   = parseInt(dateMatch[2], 10);

  let hours = 0, minutes = 0;
  if (timeStr) {
    const timeMatch = String(timeStr).trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (timeMatch) {
      hours = parseInt(timeMatch[1], 10);
      minutes = parseInt(timeMatch[2], 10);
      const ampm = timeMatch[3]?.toUpperCase();
      if (ampm === 'PM' && hours !== 12) hours += 12;
      if (ampm === 'AM' && hours === 12) hours = 0;
    }
  }

  return new Date(gameYear(code, month), month - 1, day, hours, minutes);
}
