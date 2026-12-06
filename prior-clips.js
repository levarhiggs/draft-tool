// prior-clips.js — a returning player's tryout clips from earlier seasons.
//
// Levar, 2026-12-06: old video clips for returning players are appended to
// that player's media collection. The profile photo stays the most recent one.
//
// player-identity.js links a player across seasons by name, so for each
// earlier season we list that season's videos folder (season-config.js
// videosFolderId) and pick the file whose name is the player's id THAT season.
// Summer ids are unpadded ("6.mp4"), Fall padded ("02.mp4"), so ids compare
// numerically. Non-numeric names (0_x1.mp4, xx_Noah.mp4) are skipped.
// Listings are cached per season in sessionStorage; a failed listing is not
// cached and yields no clips, so the gallery never breaks on it.

import { SEASONS, CURRENT_SEASON, cacheKey } from './season-config.js';
import { DRIVE_API_KEY } from './players-data.js';
import { priorSeasons } from './player-identity.js';

const inflight = {};
const loaded = {};   // season code -> index, filled by seasonVideoIndex()

async function seasonVideoIndex(code) {
  const folder = SEASONS[code]?.videosFolderId;
  if (!folder) return {};
  const ck = cacheKey('priorVideos', code);
  const cached = sessionStorage.getItem(ck);
  if (cached) return (loaded[code] = JSON.parse(cached));
  if (inflight[code]) return inflight[code];
  inflight[code] = (async () => {
    try {
      const url = 'https://www.googleapis.com/drive/v3/files'
        + `?q=${encodeURIComponent(`'${folder}' in parents and trashed=false`)}`
        + '&fields=files(id,name)&pageSize=1000'
        + `&key=${DRIVE_API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Drive ${res.status}`);
      const data = await res.json();
      const index = {};
      (data.files || []).forEach(({ id, name }) => {
        const base = String(name).replace(/\.[^/.]+$/, '').trim();
        if (/^\d+$/.test(base)) index[parseInt(base, 10)] = id;
      });
      sessionStorage.setItem(ck, JSON.stringify(index));
      loaded[code] = index;
      return index;
    } catch (err) {
      console.warn(`prior clips: ${code} video listing failed`, err);
      return {};
    } finally {
      delete inflight[code];
    }
  })();
  return inflight[code];
}

/**
 * Past tryout clips for a player name, newest season first:
 * [{ season, seasonName, url }]. [] for a new player or on any failure.
 */
export async function priorTryoutClips(name, currentCode = CURRENT_SEASON) {
  try {
    const prior = priorSeasons(name, currentCode)
      .slice().sort((a, b) => (a.season < b.season ? 1 : -1));
    const out = [];
    for (const { season, id } of prior) {
      const index = await seasonVideoIndex(season);
      const fileId = index[parseInt(id, 10)];
      if (fileId) {
        out.push({
          season,
          seasonName: SEASONS[season]?.name || season,
          url: `https://drive.google.com/file/d/${fileId}/preview`,
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Load every earlier season's video listing up front, so hasPriorClip() can
 * answer synchronously while the directory renders its tiles. Never throws.
 */
export async function preloadPriorClips(currentCode = CURRENT_SEASON) {
  const codes = Object.keys(SEASONS).filter(c => c < currentCode && SEASONS[c]?.videosFolderId);
  await Promise.all(codes.map(seasonVideoIndex));
}

/** True when a past-season tryout clip exists for this name (after preload). */
export function hasPriorClip(name, currentCode = CURRENT_SEASON) {
  return priorSeasons(name, currentCode)
    .some(({ season, id }) => !!loaded[season]?.[parseInt(id, 10)]);
}
