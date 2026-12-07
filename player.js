// player.js — Coach Ranking View: every player on one continuously scrolling
// page so a coach can rank on the fly while scrolling instead of paging
// through "Next Player". Each row live-subscribes to its own Firestore doc
// so composite seeds update instantly as any coach saves.
//
// Coach-only: never shown to a logged-out visitor (see the gate at the
// bottom of this file). Sort/filter/search is the same engine and the same
// markup as directory.html, shared via player-list-controls.js, so a coach
// moving between "browse" and "rank" doesn't relearn a second set of
// controls — see PRODUCT_SPEC / the 2026-09-19 mid-season ranking request.
import { escHtml, COL, photoUrl, videoUrl, teamNameWithColor } from './app.js';
import { fetchPlayers, buildDriveIndex, ageDisplay, SEASON_CODE } from './players-data.js';
import { priorSeasons } from './player-identity.js';
import { getSeason } from './season-config.js';
import { subscribePlayer, getPriorPlayerData, saveRanking, deleteRanking, saveNote, deleteNote, decodeRanking } from './firebase.js';
import { getCurrentCoach } from './coach-login.js';
import { personByName, teamNameFor, nameWithJersey, resolvedJerseyNumber } from './coaches-config.js';
import { openJerseyPicker } from './jersey-picker.js';
import { contactFor } from './player-contacts.js';
import { attachMediaSubmit, openMediaSheet } from './media-submit.js';
import { loadPromotions } from './media-promotions.js';
import {
  activeFilters, currentSort, favorites, loadFavorites,
  toggleFavorite as toggleFavoriteShared, applySort, applyFilters,
  renderResultCount, initListControls, buildTeamChips, isMissedTryout,
} from './player-list-controls.js';

/**
 * A note/ranking's stored coach name is whatever that coach was called AT
 * THE TIME — old documents are never rewritten (see PRODUCT_SPEC "Coach
 * identity"). Displaying that raw string can misattribute a comment once a
 * name becomes ambiguous or changes (e.g. two coaches sharing a first name
 * across seasons — "Coach Kevin" from 26.2 is now shown as "Coach Kevin S."
 * once Fall added a second, different Kevin). Always resolve through the
 * current PERSONS list before showing a stored name to a viewer; fall back
 * to the raw string for a coach who's no longer in that list at all.
 */
function displayCoachName(storedName) {
  return personByName(storedName)?.displayNames[0] || storedName;
}

/** Same Drive thumbnail as photoUrl(), just requested at a larger size for
 *  the bio popup — the row photo stays a small w400 thumbnail. */
function biggerPhotoUrl(player) {
  const url = photoUrl(player);
  return url ? url.replace(/sz=w\d+/, 'sz=w800') : null;
}

let allPlayers = [];
// live[id] = latest Firestore doc data for that player (see firebase.js buildComposite)
const live = {};
const unsubs = {};

// ── Guest (not-logged-in) rankings ───────────────────────────────────────────
// Levar's request (2026-12-07): anyone can rank on this page, so a coach can
// start right away instead of being stopped by the login step. A guest's
// seeds/notes live ONLY in this tab's sessionStorage — nothing is written to
// Firestore until they log in as a coach. sessionStorage (not a plain
// variable) because Coach Login reloads this page (redirect to ?team=), and
// the edits must survive that reload so they can be saved under the coach's
// name right after (see flushGuestDraft). Closing the tab drops them.
//   guestDraft[id] = { seed, modifier, rankTouched, note, noteTouched }
// A flush only ever SAVES what the guest set; it never deletes a ranking or
// note the coach saved earlier (a guest "clear" just drops the local entry).
const GUEST_KEY = 'draft_tool_guest_rankings';
const AFTER_LOGIN_KEY = 'draft_tool_guest_after_login';
let guestDraft = (() => {
  try { return JSON.parse(sessionStorage.getItem(GUEST_KEY)) || {}; } catch { return {}; }
})();
function saveGuestDraft() {
  // Drop entries that no longer hold anything worth saving.
  for (const [id, g] of Object.entries(guestDraft)) {
    if (!g.rankTouched && !g.noteTouched) delete guestDraft[id];
  }
  if (Object.keys(guestDraft).length) sessionStorage.setItem(GUEST_KEY, JSON.stringify(guestDraft));
  else sessionStorage.removeItem(GUEST_KEY);
}
function guestEntry(id) { return guestDraft[id] || (guestDraft[id] = {}); }
function guestChangeCount() { return Object.keys(guestDraft).length; }
function hasUnsavedGuestChanges() { return !getCurrentCoach() && guestChangeCount() > 0; }

/** Called right after a coach logs in (page reload): save every guest edit
 *  under that coach's name, then forget it. Failed rows stay in the draft. */
async function flushGuestDraft(coach) {
  const entries = Object.entries(guestDraft);
  if (!entries.length) return;
  const failed = {};
  let saved = 0;
  for (const [id, g] of entries) {
    try {
      if (g.rankTouched && g.seed != null) await saveRanking(id, coach.name, g.seed, g.modifier ?? null);
      const text = (g.note || '').trim();
      if (g.noteTouched && text) await saveNote(id, coach.name, text);
      saved++;
    } catch (err) {
      console.error('Could not save guest ranking for', id, err);
      failed[id] = g;
    }
  }
  guestDraft = failed;
  saveGuestDraft();
  const nFailed = Object.keys(failed).length;
  showToast(nFailed
    ? `Saved ${saved} player${saved === 1 ? '' : 's'}; ${nFailed} could not be saved — please re-check them.`
    : `Saved your rankings for ${saved} player${saved === 1 ? '' : 's'}.`, !!nFailed);
}

function showToast(text, isError) {
  const el = document.createElement('div');
  el.className = 'guest-toast' + (isError ? ' guest-toast-error' : '');
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), isError ? 8000 : 4000);
}

/** Open the shared Coach Login modal (coach-login.js owns it). */
function openCoachLogin() {
  document.getElementById('btn-login')?.click();
}

async function init() {
  try {
    // loadPromotions() must resolve before the first render: photoUrl() reads
    // the promotion map synchronously, so rendering first would show the Drive
    // original and then silently swap. Never throws (see media-promotions.js).
    const [players] = await Promise.all([
      fetchPlayers(), buildDriveIndex(), loadPromotions(),
    ]);
    allPlayers = players.slice().sort((a, b) => {
      const na = parseFloat(a[COL.ID]), nb = parseFloat(b[COL.ID]);
      if (!isNaN(na) && !isNaN(nb)) return na - nb;
      return 0;
    });

    await loadFavorites();

    // Prior-season data (composite + per-coach rankings/notes), per returning
    // player. Composite feeds the directory-style badge (app.js has the same
    // one); the full rankings/notes are shown read-only in the notes modal —
    // see PRODUCT_SPEC "Coach identity": old coach names are never migrated
    // or merged into this season's data, only displayed as history.
    await Promise.all(allPlayers.map(async p => {
      const prev = priorSeasons(p[COL.NAME], SEASON_CODE);
      if (prev.length) {
        const last = prev[prev.length - 1];
        const data = await getPriorPlayerData(last.season, last.id);
        if (data) {
          p._priorRank = data.composite != null ? { composite: data.composite, count: data.count, season: data.season } : null;
          p._priorData = data;
        }
      }
    }));

    // Controls first: initListControls() is what reads ?team= / ?sort= into
    // the shared filter state, so rendering before it showed every player
    // even on a login redirect to player.html?team=... (caught 2026-11-14).
    initListControls(() => allPlayers, renderList);
    renderList();
    wireModals();
    wireInstructionsModal();
    subscribeAll();
    wireGuestLeaveGuard();

    // Logged in with guest edits waiting = this is the reload right after
    // Coach Login. Save them now under the coach's name, then continue to
    // wherever the coach was heading when the leave prompt stopped them.
    const loggedIn = getCurrentCoach();
    if (loggedIn) {
      await flushGuestDraft(loggedIn);
      const next = sessionStorage.getItem(AFTER_LOGIN_KEY);
      sessionStorage.removeItem(AFTER_LOGIN_KEY);
      if (next && !guestChangeCount()) { setTimeout(() => { window.location.href = next; }, 1200); return; }
    }

    document.addEventListener('coachChanged', () => {
      renderList();
      subscribeAll();
    });

    scrollToRequestedPlayer();
  } catch (err) {
    document.getElementById('player-list').innerHTML =
      `<div class="loading">Could not load players: ${escHtml(err.message)}</div>`;
    console.error(err);
  }
}

function scrollToRequestedPlayer() {
  const id = new URLSearchParams(window.location.search).get('id');
  if (!id) return;
  const row = document.getElementById(`player-row-${cssId(id)}`);
  if (!row) return;
  row.scrollIntoView({ block: 'center' });
  row.classList.add('player-row-highlight');
  setTimeout(() => row.classList.remove('player-row-highlight'), 2000);
}

function cssId(id) { return String(id).replace(/[^a-zA-Z0-9_-]/g, '_'); }

// ── Live Firestore subscriptions — one per player, all at once ────────────────

// Rebuilding the team-filter chips is cheap once, wasteful 87 times in a row —
// which is what would happen if it ran straight off every snapshot, since all
// 87 subscriptions resolve within the same handful of milliseconds on load.
// Debounced so a burst of snapshots (initial load, or a coach re-assigning
// several players' teams) collapses into one rebuild.
let teamChipsTimer = null;
function scheduleTeamChipsRebuild() {
  clearTimeout(teamChipsTimer);
  teamChipsTimer = setTimeout(() => {
    buildTeamChips(() => allPlayers, renderList);
    // Team membership comes from these live snapshots, not the first render,
    // so a team filter (e.g. a coach's login redirect to ?team=) has to be
    // re-applied once they land. Skipped mid-note so a full re-render can't
    // wipe a textarea someone is typing in.
    const typing = document.activeElement?.matches?.('[data-role="note-input"]');
    if (activeFilters.teams.size && !typing) renderList();
  }, 150);
}

function subscribeAll() {
  allPlayers.forEach(p => {
    const id = String(p[COL.ID]);
    if (unsubs[id]) return; // already subscribed
    unsubs[id] = subscribePlayer(id, data => {
      live[id] = data;
      // Mirror composite/team onto the player record itself, so the SHARED
      // sort/filter engine (applySort/applyFilters/buildTeamChips, all of
      // which read p._composite / p._teamFB) sees the same shape it gets
      // from the directory's batch enrichment — this page just fills those
      // fields from live subscriptions instead of one upfront fetch.
      const teamChanged = p._teamFB !== (data.team || '');
      p._composite = data.composite;
      p._teamFB    = data.team || '';
      p._jerseyNumbers = data.jerseyNumbers || {};
      if (teamChanged) scheduleTeamChipsRebuild();
      renderRowLive(id);
    });
  });
}

// ── Render: full list shell (built once; live bits patched in separately) ────
// Uses the SAME sort/filter engine as the directory grid (player-list-
// controls.js) — a coach moving between the two pages sees the same "Team"
// button, the same chips, the same result count, applied to the same
// underlying player set.

function renderList() {
  const container = document.getElementById('player-list');
  const coach = getCurrentCoach();
  const sorted  = applySort(allPlayers);
  const visible = applyFilters(sorted);

  renderResultCount(visible.length, allPlayers.length);

  if (!visible.length) {
    container.innerHTML = '<div class="loading">No players match the current filters.</div>';
    return;
  }

  if (currentSort === 'team') {
    // Group by team — same "Team X" header row the directory grid shows,
    // color-prefixed the same way (see teamNameWithColor in app.js).
    let lastTeam = null;
    const parts = [];
    for (const p of visible) {
      const team = p._teamFB || p[COL.TEAM] || 'Unassigned';
      if (team !== lastTeam) {
        parts.push(`<div class="team-group-header">${escHtml(teamNameWithColor(team))}</div>`);
        lastTeam = team;
      }
      parts.push(rowHTML(p, !!coach));
    }
    container.innerHTML = parts.join('');
  } else {
    container.innerHTML = visible.map(p => rowHTML(p, !!coach)).join('');
  }

  visible.forEach(p => wireRow(p));
}

/**
 * The row header's "ID Name" / "Name #N" markup, shared by rowHTML() (first
 * render) and renderRowLive() (live-subscription patch) so the two can't
 * drift — renderRowLive used to just set plain textContent, which would
 * have silently destroyed the jersey-trigger span's click handler on every
 * live update (caught while wiring the picker, 2026-10-05).
 */
function rowNameHTML(p, isLoggedIn) {
  const id   = String(p[COL.ID]);
  const name = p[COL.NAME] || 'Unknown';
  const team = p._teamFB || p[COL.TEAM] || '';
  // "Name #N" once a jersey resolves (team owner > admin > any other coach —
  // see nameWithJersey in coaches-config.js), ID hidden only then; otherwise
  // unchanged "ID Name" (2026-10-04).
  const displayName = nameWithJersey(name, team, p._jerseyNumbers);
  // The ID (or, once resolved, the "#N" jersey suffix) is its own clickable
  // span when logged in — tap/click opens the shared jersey picker
  // (jersey-picker.js), same prompt as Gameboard's Jersey # mode, reachable
  // here per the user's request (2026-10-05). Logged out there's no coach
  // session to attribute an edit to, so it's plain text, not a button.
  const jerseyNum = displayName === name ? null : resolvedJerseyNumber(team, p._jerseyNumbers);
  const idPart = jerseyNum != null ? `#${jerseyNum}` : id;
  const restOfName = jerseyNum != null ? displayName.replace(/ #\d+$/, '') : name;
  return isLoggedIn
    ? `<span class="rank-row-jersey-trigger" data-jersey-trigger data-id="${escHtml(id)}" title="Set jersey #">${escHtml(idPart)}</span> ${escHtml(restOfName)}`
    : (displayName === name ? `${escHtml(id)} ${escHtml(name)}` : escHtml(displayName));
}

function rowHTML(p, isLoggedIn) {
  const id    = String(p[COL.ID]);
  const name  = p[COL.NAME] || 'Unknown';
  const nameHtml = rowNameHTML(p, isLoggedIn);
  const photo = photoUrl(p);
  const video = videoUrl(p);
  const isFav = favorites.has(id);

  const photoHtml = photo
    ? `<img src="${photo}" alt="${escHtml(name)}" loading="lazy" class="rank-row-photo-img" />`
    : `<div class="rank-row-photo-placeholder">🏀</div>`;

  const videoIconHtml = video
    ? `<button class="rank-row-video-btn" data-action="video" title="Photos &amp; clips">▶<span>VIDEO</span></button>`
    : `<button class="rank-row-video-btn no-tryout" data-action="video" title="Photos &amp; clips">▶<span>MEDIA</span></button>`;

  // Guests get the same seed buttons + notes, kept locally (see guestDraft).
  const rankingHtml = rankingMechanismHTML(p);

  return `
    <div class="rank-row" id="player-row-${cssId(id)}" data-id="${escHtml(id)}">
      <div class="rank-row-photo stat-box-photo-wrap" data-action="bio" title="Tap for age, birthday, grade &amp; badges">
        ${photoHtml}
        <button class="profile-heart-btn${isFav ? ' active' : ''}" data-action="favorite"
                title="${isFav ? 'Remove from favorites' : 'Add to favorites'}">♥</button>
      </div>

      <div class="rank-row-main">
        <div class="rank-row-headline">
          <div class="rank-row-name">${nameHtml}</div>
        </div>

        <div class="rank-row-mechanism" data-role="mechanism">${rankingHtml}</div>
      </div>

      <div class="rank-row-side">
        <div class="stat-box clickable rank-row-composite${isLoggedIn ? '' : ' hidden'}"
             data-action="composite" title="Click to see breakdown">
          <div class="stat-label">Composite Seed</div>
          <div class="stat-value" data-role="composite-value">—</div>
        </div>
        ${videoIconHtml}
      </div>
    </div>`;
}

function rankingMechanismHTML(p) {
  const id    = String(p[COL.ID]);
  const coach = getCurrentCoach();

  let savedSeed, savedModifier, myNote;
  if (coach) {
    const data = live[id] || { rankings: {}, modifiers: {}, notes: {}, team: '' };
    ({ seed: savedSeed, modifier: savedModifier } = decodeRanking(
      data.rankings[coach.name] ?? null, data.modifiers, coach.name
    ));
    myNote = data.notes[coach.name] ?? '';
  } else {
    const g = guestDraft[id] || {};
    savedSeed = g.seed ?? null;
    savedModifier = g.modifier ?? null;
    myNote = g.note ?? '';
  }

  const guestNoteHtml = coach ? '' : `
    <div class="guest-unsaved-note" data-role="guest-note">
      ⚠ Not saved — <button class="btn-link guest-login-link" data-action="guest-login">log in as a coach</button>
      to save your rankings.
    </div>`;

  const seedButtons = [1,2,3,4,5,6,7,8].map(n => `
    <button class="seed-btn${savedSeed === n ? ' selected' : ''}" data-seed="${n}">${n}</button>
  `).join('');
  const modifierButtons = ['Strong', 'Mid', 'Low'].map(m => `
    <button class="mod-btn${savedModifier === m ? ' selected' : ''}" data-mod="${m}">${m}</button>
  `).join('');

  return `${guestNoteHtml}
    <div class="seed-section">
      <div class="seed-label">Seed</div>
      <div class="seed-buttons">
        ${seedButtons}
        <div class="mod-divider"></div>
        ${modifierButtons}
        ${savedSeed !== null ? `<button class="btn-link seed-clear-btn" data-role="clear-seed">Clear my seed</button>` : ''}
      </div>
    </div>
    <label class="rank-row-notes-field">Your Notes <span class="notes-hint">(be respectful in your public commentary)</span>
      <textarea data-role="note-input" placeholder="Observations, strengths, concerns…">${escHtml(myNote)}</textarea>
    </label>
    <button class="btn-link rank-row-notes-link" data-action="notes">View all coach notes ↓</button>
    <div class="save-status" data-role="save-status"></div>`;
}

// ── Row wiring (event handlers) — bound once per row at render time ──────────

function wireRow(p) {
  const id  = String(p[COL.ID]);
  const row = document.getElementById(`player-row-${cssId(id)}`);
  if (!row) return;

  row.querySelector('[data-action="favorite"]')
    ?.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); toggleFavorite(id); });

  // The photo carries BOTH actions: single tap opens the bio popup, double
  // tap opens the media submit sheet. The single-click handler is passed into
  // attachMediaSubmit rather than bound separately — that is what lets the
  // 250ms debounce cancel the bio popup when a second tap lands in time.
  // Binding them independently would flash the bio modal open on every
  // double-tap (the click/click/dblclick trap documented in schedule.js:461).
  const bioEl = row.querySelector('[data-action="bio"]');
  if (bioEl) {
    attachMediaSubmit(bioEl, { id: p[COL.ID], name: p[COL.NAME] },
                      { onSingleClick: () => openBioModal(p) });
  }

  row.querySelector('[data-action="composite"]')
    ?.addEventListener('click', () => openRankingsModal(id));

  // Opens the media gallery/upload sheet, not the tryout clip directly. The
  // sheet leads with that clip, so nothing is lost — and everything else the
  // player has is reachable from the same place.
  row.querySelector('[data-action="video"]')
    ?.addEventListener('click', () => openMediaSheet({ id: p[COL.ID], name: p[COL.NAME] }));

  // Jersey # picker — see jersey-picker.js and rowHTML's own comment above.
  // Only rendered (and so only present to wire) when logged in.
  row.querySelector('[data-jersey-trigger]')?.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    openJerseyPickerFor(p, e.currentTarget);
  });

  wireMechanism(p);
}

/** Every player on the SAME team as `p`, shaped for jersey-picker.js — the
 * "taken" check is scoped to that 8-player roster, per the user's confirmed
 * scope (2026-10-04), not the whole league. */
function openJerseyPickerFor(p, anchorEl) {
  const team = p._teamFB || p[COL.TEAM] || '';
  const teammates = allPlayers
    .filter(pl => (pl._teamFB || pl[COL.TEAM] || '') === team)
    .map(pl => ({ id: String(pl[COL.ID]), name: pl[COL.NAME], jerseyNumbers: pl._jerseyNumbers }));
  const player = { id: String(p[COL.ID]), name: p[COL.NAME], jerseyNumbers: p._jerseyNumbers };

  openJerseyPicker(anchorEl, {
    player, team, teammates,
    onChange: () => {
      // Mirror the just-saved value onto the SHARED allPlayers record (the
      // picker only mutated its own local copy) so the row header reflects
      // it immediately, same pattern renderRowLive already uses for
      // composite/team changes arriving over the live subscription.
      const sharedRecord = allPlayers.find(pl => String(pl[COL.ID]) === player.id);
      if (sharedRecord) sharedRecord._jerseyNumbers = player.jerseyNumbers;
      renderRowLive(player.id);
    },
  });
}

function wireMechanism(p) {
  const id  = String(p[COL.ID]);
  const row = document.getElementById(`player-row-${cssId(id)}`);
  const mech = row?.querySelector('[data-role="mechanism"]');
  const coach = getCurrentCoach();
  if (!mech) return;

  let selectedSeed, selectedModifier;
  if (coach) {
    const data = live[id] || { rankings: {}, modifiers: {} };
    ({ seed: selectedSeed, modifier: selectedModifier } = decodeRanking(
      data.rankings[coach.name] ?? null, data.modifiers, coach.name
    ));
  } else {
    const g = guestDraft[id] || {};
    selectedSeed = g.seed ?? null;
    selectedModifier = g.modifier ?? null;
  }

  mech.querySelector('[data-action="notes"]')
    ?.addEventListener('click', () => openNotesModal(p));
  mech.querySelector('[data-action="guest-login"]')
    ?.addEventListener('click', openCoachLogin);

  const status = mech.querySelector('[data-role="save-status"]');

  // Guest: keep it local and say so — never touches Firestore.
  const showGuestStatus = () => {
    status.style.color = 'var(--clr-warning, #e0a800)';
    status.textContent = 'Not saved — log in as a coach to save';
  };

  const commitRanking = async () => {
    if (!coach) {
      const g = guestEntry(id);
      g.modifier = selectedModifier;
      if (selectedSeed !== null) { g.seed = selectedSeed; g.rankTouched = true; }
      saveGuestDraft();
      // Show/hide the "Clear my seed" link to match, like a coach's live re-render.
      if (selectedSeed !== null && !mech.querySelector('[data-role="clear-seed"]')) {
        mech.innerHTML = rankingMechanismHTML(p);
        wireMechanism(p);
        mech.querySelector('[data-role="save-status"]').style.color = 'var(--clr-warning, #e0a800)';
        mech.querySelector('[data-role="save-status"]').textContent = 'Not saved — log in as a coach to save';
        return;
      }
      showGuestStatus();
      return;
    }
    if (selectedSeed === null) return;
    status.style.color = 'var(--clr-muted)';
    status.textContent = 'Saving…';
    try {
      await saveRanking(id, coach.name, selectedSeed, selectedModifier);
      status.style.color = 'var(--clr-success)';
      status.textContent = 'Saved!';
      setTimeout(() => { if (status.textContent === 'Saved!') status.textContent = ''; }, 2000);
    } catch (err) {
      status.style.color = 'var(--clr-danger)';
      status.textContent = err.message;
    }
  };

  mech.querySelectorAll('.seed-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedSeed = parseInt(btn.dataset.seed);
      mech.querySelectorAll('.seed-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      commitRanking();
    });
  });

  mech.querySelectorAll('.mod-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedModifier = selectedModifier === btn.dataset.mod ? null : btn.dataset.mod;
      mech.querySelectorAll('.mod-btn').forEach(b => b.classList.remove('selected'));
      if (selectedModifier) btn.classList.add('selected');
      commitRanking();
    });
  });

  mech.querySelector('[data-role="clear-seed"]')?.addEventListener('click', async () => {
    selectedSeed = null;
    selectedModifier = null;
    if (!coach) {
      const g = guestEntry(id);
      delete g.seed; delete g.modifier; g.rankTouched = false;
      saveGuestDraft();
      mech.innerHTML = rankingMechanismHTML(p);
      wireMechanism(p);
      return;
    }
    status.style.color = 'var(--clr-muted)';
    status.textContent = 'Clearing…';
    try {
      await deleteRanking(id, coach.name);
      status.style.color = 'var(--clr-success)';
      status.textContent = 'Cleared';
      setTimeout(() => { if (status.textContent === 'Cleared') status.textContent = ''; }, 2000);
    } catch (err) {
      status.style.color = 'var(--clr-danger)';
      status.textContent = err.message;
    }
  });

  const noteInput = mech.querySelector('[data-role="note-input"]');
  if (noteInput) {
    let saveTimer = null;
    noteInput.addEventListener('input', () => {
      if (!coach) {
        const g = guestEntry(id);
        g.note = noteInput.value;
        g.noteTouched = !!noteInput.value.trim();
        saveGuestDraft();
        showGuestStatus();
        return;
      }
      clearTimeout(saveTimer);
      status.style.color = 'var(--clr-muted)';
      status.textContent = 'Typing…';
      saveTimer = setTimeout(async () => {
        const text = noteInput.value.trim();
        try {
          if (text) await saveNote(id, coach.name, text);
          else await deleteNote(id, coach.name);
          status.style.color = 'var(--clr-success)';
          status.textContent = 'Saved!';
          setTimeout(() => { if (status.textContent === 'Saved!') status.textContent = ''; }, 2000);
        } catch (err) {
          status.style.color = 'var(--clr-danger)';
          status.textContent = err.message;
        }
      }, 800);
    });
  }

}

// ── Live patch: composite seed value + re-render mechanism on external change ─

function renderRowLive(id) {
  const row = document.getElementById(`player-row-${cssId(id)}`);
  if (!row) return;
  const data = live[id];

  const compositeVal = row.querySelector('[data-role="composite-value"]');
  if (compositeVal) compositeVal.textContent = data.composite !== null ? data.composite.toFixed(1) : '—';

  // Jersey # can arrive/change on this same live subscription — keep the
  // row header in sync without a full re-render. Rebuilt via rowNameHTML
  // (same markup rowHTML uses on first render) and re-wired below —
  // innerHTML replaces the jersey-trigger span, which drops its listener,
  // so a plain textContent assignment here previously destroyed the
  // click-to-edit feature on its very next live update (caught 2026-10-05).
  const nameEl = row.querySelector('.rank-row-name');
  if (nameEl) {
    const p = allPlayers.find(pl => String(pl[COL.ID]) === id);
    if (p) {
      nameEl.innerHTML = rowNameHTML(p, !!getCurrentCoach());
      nameEl.querySelector('[data-jersey-trigger]')?.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        openJerseyPickerFor(p, e.currentTarget);
      });
    }
  }

  // Re-render just this row's ranking mechanism so a coach's own saved
  // selection stays reflected, without touching the note textarea
  // mid-keystroke.
  const mech = row.querySelector('[data-role="mechanism"]');
  const noteInput = mech?.querySelector('[data-role="note-input"]');
  const isTyping = document.activeElement === noteInput;
  if (mech && !isTyping) {
    const p = allPlayers.find(pl => String(pl[COL.ID]) === id);
    mech.innerHTML = rankingMechanismHTML(p);
    wireMechanism(p);
  }
}

// ── Favorites ─────────────────────────────────────────────────────────────────

function toggleFavorite(id) {
  const isFav = toggleFavoriteShared(id);
  const btn = document.querySelector(`#player-row-${cssId(id)} [data-action="favorite"]`);
  if (btn) {
    btn.classList.toggle('active', isFav);
    btn.title = isFav ? 'Remove from favorites' : 'Add to favorites';
  }
  if (activeFilters.favorites) renderList();
}

/**
 * Parent phone for a player, but ONLY for the coach whose team he's on.
 *
 * These are contact details for minors, so the gate is deliberately narrow:
 * a coach must be logged in, must resolve to a person with a team, and that
 * team must match the player's. Everyone else -- logged out, another team's
 * coach, an admin who didn't draft -- gets nothing.
 */
function myPlayerContact(p) {
  const coach = getCurrentCoach();
  if (!coach) return '';
  const person = personByName(coach.name);
  const myTeam = person && teamNameFor(person.id);
  if (!myTeam) return '';
  const id = String(p[COL.ID]);
  const playerTeam = live[id]?.team || p[COL.TEAM] || '';
  if (playerTeam !== myTeam) return '';
  return contactFor(SEASON_CODE, id);
}

// ── Bio modal: Age / Birthday / Grade + badges ─────────────────────────────────

function openBioModal(p) {
  const id = String(p[COL.ID]);
  const name = p[COL.NAME] || 'Unknown';
  document.getElementById('bio-modal-name').textContent = name;

  const age      = ageDisplay(p[COL.AGE]);
  const birthday = String(p[COL.AGE] || '').trim() || '—';
  const grade    = p[COL.GRADE] || '—';
  const coach    = getCurrentCoach();

  const badges = [];
  const prior = priorSeasons(name, SEASON_CODE);
  if (prior.length) {
    const seasons = prior.map(e => escHtml(getSeason(e.season).name)).join(', ');
    badges.push(`<span class="player-card-returning" title="Played in ${seasons}">↩ Returning</span>`);
    const pr = p._priorRank;
    if (pr && pr.composite != null) {
      badges.push(`<span class="player-card-prevrank" title="${
        escHtml(getSeason(pr.season).name)} composite seed from ${pr.count} coach${
        pr.count === 1 ? '' : 'es'}">Prev. Rank: ${pr.composite.toFixed(1)}</span>`);
    }
  }
  if (isMissedTryout(id)) {
    badges.push('<span class="player-card-missed" title="Did not attend tryouts">✕ Missed Tryout</span>');
  }
  const data = live[id];
  const teamName = (coach && data?.team) || p[COL.TEAM] || '';
  badges.push(teamName
    ? `<span class="player-card-returning" title="Team assignment">${escHtml(teamNameWithColor(teamName))}</span>`
    : `<span class="player-card-missed" title="Not yet drafted to a team">Undrafted</span>`);
  const badgesHtml = badges.length
    ? `<div class="player-card-badges bio-modal-badges">${badges.join('')}</div>` : '';

  const bigPhoto = biggerPhotoUrl(p);
  const photoHtml = bigPhoto
    ? `<img src="${bigPhoto}" alt="${escHtml(name)}" class="bio-modal-photo-img" />`
    : `<div class="bio-modal-photo-placeholder">🏀</div>`;

  const compositeHtml = coach ? `
    <div class="stat-box bio-modal-composite">
      <div class="stat-label">Composite Seed</div>
      <div class="stat-value">${data?.composite != null ? data.composite.toFixed(1) : '—'}</div>
    </div>` : '';

  // Only ever populated for this player's own coach — see myPlayerContact().
  const phone = myPlayerContact(p);
  const phoneHtml = phone ? `
    <div class="stat-box bio-modal-contact">
      <div class="stat-label">Parent Contact</div>
      <a class="stat-value bio-modal-phone" href="tel:${escHtml(phone.replace(/[^0-9]/g, ''))}"
         title="Call ${escHtml(phone)}">${escHtml(phone)}</a>
    </div>` : '';

  const video = videoUrl(p);
  const videoTileHtml = video
    ? `<button class="rank-row-video-btn player-modal-video-tile" data-action="video" title="Photos &amp; clips">▶<span>VIDEO</span></button>`
    : `<button class="rank-row-video-btn player-modal-video-tile no-tryout" data-action="video" title="Photos &amp; clips">▶<span>MEDIA</span></button>`;

  const noteEntries = Object.entries(data?.notes || {}).filter(([, v]) => v && v.trim());
  const notesHtml = noteEntries.length ? `
    <div class="notes-modal-current-header bio-modal-notes-header">Coach Notes</div>
    <div class="notes-list">
      ${noteEntries.map(([coachName, note]) => `
        <div class="note-item">
          <div class="note-coach-row"><span class="note-coach">${escHtml(displayCoachName(coachName))}</span></div>
          <div class="note-text">${escHtml(note)}</div>
        </div>`).join('')}
    </div>` : '';

  document.getElementById('bio-modal-body').innerHTML = `
    <div class="bio-modal-photo">${photoHtml}</div>
    <div class="stats-grid bio-modal-stats">
      <div class="stat-box">
        <div class="stat-label">Age</div>
        <div class="stat-value">${escHtml(age)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Birthday</div>
        <div class="stat-value bio-modal-birthday">${escHtml(birthday)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Grade</div>
        <div class="stat-value">${escHtml(grade)}</div>
      </div>
      ${compositeHtml}
      ${phoneHtml}
      ${videoTileHtml}
    </div>
    ${badgesHtml}
    ${notesHtml}
  `;

  document.getElementById('bio-modal-body').querySelector('[data-action="video"]')
    ?.addEventListener('click', () => {
      // Close the bio popup first — the media sheet sits above it, and
      // leaving both open stacks two overlays on a phone.
      document.getElementById('modal-bio')?.classList.add('hidden');
      openMediaSheet({ id: p[COL.ID], name: p[COL.NAME] });
    });

  document.getElementById('modal-bio').classList.remove('hidden');
}

// ── Notes modal ───────────────────────────────────────────────────────────────

function openNotesModal(p) {
  const id    = String(p[COL.ID]);
  const coach = getCurrentCoach();
  const data  = live[id] || { notes: {} };
  const entries = Object.entries(data.notes || {}).filter(([, v]) => v && v.trim());

  const currentHtml = entries.length ? `
    <div class="notes-list">
      ${entries.map(([coachName, note]) => `
        <div class="note-item">
          <div class="note-coach-row">
            <span class="note-coach">${escHtml(displayCoachName(coachName))}</span>
            ${coach && coachName === coach.name
              ? `<button class="btn-delete-note" data-coach="${escHtml(coachName)}">Delete</button>`
              : ''}
          </div>
          <div class="note-text">${escHtml(note)}</div>
        </div>`).join('')}
    </div>` : '<div class="coach-panel-locked">No notes yet.</div>';

  // Read-only history from a prior season — never written into this
  // season's data (see PRODUCT_SPEC "Coach identity"), just shown for
  // context on a returning player.
  const prior = p._priorData;
  let priorHtml = '';
  if (prior && (Object.keys(prior.rankings || {}).length || Object.keys(prior.notes || {}).length)) {
    const seasonName = escHtml(getSeason(prior.season).name);
    const priorRankings = Object.entries(prior.rankings || {})
      .map(([coachName, val]) => `<div class="note-item prior-note-item">
          <div class="note-coach-row"><span class="note-coach">${escHtml(displayCoachName(coachName))}</span></div>
          <div class="note-text">Seed: ${parseFloat(val).toFixed(1)}</div>
        </div>`).join('');
    const priorNotes = Object.entries(prior.notes || {})
      .filter(([, v]) => v && v.trim())
      .map(([coachName, note]) => `<div class="note-item prior-note-item">
          <div class="note-coach-row"><span class="note-coach">${escHtml(displayCoachName(coachName))}</span></div>
          <div class="note-text">${escHtml(note)}</div>
        </div>`).join('');
    priorHtml = `
      <div class="notes-modal-prior-header">From ${seasonName} (read-only)</div>
      <div class="notes-list">${priorRankings}${priorNotes}</div>`;
  }

  const body = document.getElementById('notes-modal-body');
  body.innerHTML = `
    <div class="notes-modal-current-header">This Season</div>
    ${currentHtml}
    ${priorHtml}
  `;

  body.querySelectorAll('.btn-delete-note').forEach(btn => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = '…';
      try {
        await deleteNote(id, btn.dataset.coach);
        openNotesModal(p);
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Delete';
        alert('Could not delete note: ' + err.message);
      }
    });
  });

  document.getElementById('modal-notes').classList.remove('hidden');
}

// ── Rankings breakdown modal ───────────────────────────────────────────────────

/**
 * True when a stored ranking key belongs to the coach of `team` — the
 * player's CURRENT-season team. Resolved through the person (so a ranking
 * saved under a historical display name still matches), falling back to the
 * same "Coach X" <-> "Team X" suffix rule used app-wide for a name with no
 * PERSONS entry.
 */
function isTeamCoach(storedName, team) {
  if (!team || team === 'Undrafted') return false;
  const person = personByName(storedName);
  if (person) return teamNameFor(person.id) === team;
  const suffix = s => (s || '').replace(/^(Team|Coach|Director)\s+/, '');
  return suffix(storedName) === suffix(team);
}

function openRankingsModal(id) {
  const data = live[id] || { rankings: {} };
  const display = document.getElementById('rank-composite-display');
  const tbody    = document.getElementById('rank-table-body');
  const footer   = document.getElementById('rank-footer');
  const p = allPlayers.find(pl => String(pl[COL.ID]) === id);
  const team = data.team || p?.[COL.TEAM] || '';

  // The player's own coach this season works closest with the player, so
  // that coach's seed is listed first and emphasized (user's request, 2026-11-14). Display
  // only — the composite is still a plain average; weighting his seed more
  // heavily is a possible future change, not done here.
  const entries = Object.entries(data.rankings || {})
    .map(([coach, val]) => ({
      coach: displayCoachName(coach), val: parseFloat(val), own: isTeamCoach(coach, team),
    }))
    .filter(e => !isNaN(e.val))
    .sort((a, b) => (b.own - a.own) || (b.val - a.val));

  const count = entries.length;
  const composite = count ? entries.reduce((s, e) => s + e.val, 0) / count : null;

  display.textContent = composite !== null
    ? `Composite Seed: ${composite.toFixed(1)}`
    : 'No seeds submitted yet';

  tbody.innerHTML = entries.length
    ? entries.map(e => e.own
        ? `<tr class="rank-row-own-coach" title="Player's coach this season"><td><strong>${escHtml(e.coach)}*</strong></td><td><strong>${e.val.toFixed(1)}</strong></td></tr>`
        : `<tr><td>${escHtml(e.coach)}</td><td>${e.val.toFixed(1)}</td></tr>`).join('')
    : `<tr><td colspan="2" class="no-rankings-msg">No seeds submitted yet.</td></tr>`;

  const footerLines = [`Average of ${count} seed${count !== 1 ? '' : ''}`];
  if (count >= 2) {
    const min = Math.min(...entries.map(e => e.val));
    const max = Math.max(...entries.map(e => e.val));
    footerLines.push(`Range: ${min.toFixed(1)} – ${max.toFixed(1)}`);
  }
  if (entries.some(e => e.own)) footerLines.push('* Player’s coach this season');
  footer.innerHTML = footerLines.map(l => `<div>${l}</div>`).join('');

  document.getElementById('modal-rankings').classList.remove('hidden');
}

// ── Video modal ───────────────────────────────────────────────────────────────

// UNUSED as of 2026-09-21 — every video entry point now opens the media
// gallery/upload sheet instead, which leads with the tryout clip. Kept
// (not deleted) because the modal markup it drives still exists in the
// HTML and a future 'play just the tryout video' path may want it. Delete
// both together if that never materialises.
function openVideoModal(p) {
  const video = videoUrl(p);
  if (!video) return;
  document.getElementById('video-modal-body').innerHTML =
    `<iframe class="profile-video" src="${video}" allowfullscreen allow="autoplay"></iframe>`;
  document.getElementById('modal-video').classList.remove('hidden');
}

function closeVideoModal() {
  document.getElementById('modal-video').classList.add('hidden');
  document.getElementById('video-modal-body').innerHTML = ''; // stop playback
}

// ── Instructions modal (sticky-header "Full Instructions" link) ──────────────
// Longer version of the sticky header's short blurb — same content a coach
// would get pasted into the WhatsApp group, just always available on the
// page instead of scrolled past in a chat history.

function wireInstructionsModal() {
  document.getElementById('btn-instructions')?.addEventListener('click', () => {
    document.getElementById('modal-instructions')?.classList.remove('hidden');
  });
  document.getElementById('btn-instructions-close')?.addEventListener('click', () => {
    document.getElementById('modal-instructions')?.classList.add('hidden');
  });
  document.getElementById('modal-instructions')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden');
  });
}

// ── Modal wiring (close buttons + backdrop click) ─────────────────────────────

function wireModals() {
  const closers = [
    ['modal-bio',      'btn-bio-close'],
    ['modal-notes',    'btn-notes-close'],
    ['modal-rankings', 'btn-rankings-close'],
  ];
  closers.forEach(([modalId, btnId]) => {
    document.getElementById(btnId)?.addEventListener('click', () => {
      document.getElementById(modalId).classList.add('hidden');
    });
    document.getElementById(modalId)?.addEventListener('click', e => {
      if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden');
    });
  });

  document.getElementById('btn-video-close')?.addEventListener('click', closeVideoModal);
  document.getElementById('modal-video')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) closeVideoModal();
  });
}

// ── Leave-page guard for unsaved guest rankings ─────────────────────────────
// In-page links (menu, "← Directory", etc.) get our own prompt, which can
// offer Coach Login. Closing the tab / typing a URL / Back can only get the
// browser's built-in "Leave site?" box — browsers don't allow custom
// buttons there.

let leavingConfirmed = false;

function wireGuestLeaveGuard() {
  window.addEventListener('beforeunload', e => {
    if (leavingConfirmed || !hasUnsavedGuestChanges()) return;
    e.preventDefault();
    e.returnValue = '';
  });

  document.addEventListener('click', e => {
    if (!hasUnsavedGuestChanges()) return;
    const a = e.target.closest?.('a[href]');
    if (!a || a.target === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('tel:') || href.startsWith('mailto:')) return;
    e.preventDefault();
    e.stopPropagation();
    openLeaveModal(a.href);
  }, true);

  const modal = document.getElementById('modal-guest-leave');
  if (!modal) return;
  const close = () => modal.classList.add('hidden');
  document.getElementById('btn-guest-leave-stay')?.addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  document.getElementById('btn-guest-leave-login')?.addEventListener('click', () => {
    if (modal.dataset.href) sessionStorage.setItem(AFTER_LOGIN_KEY, modal.dataset.href);
    close();
    openCoachLogin();
  });
  document.getElementById('btn-guest-leave-discard')?.addEventListener('click', () => {
    guestDraft = {};
    saveGuestDraft();
    leavingConfirmed = true;
    window.location.href = modal.dataset.href || 'directory.html';
  });

  // Backing out of the login box cancels the "save, then go on" plan, so a
  // later ordinary login doesn't unexpectedly whisk them off this page.
  const forgetDestination = () => sessionStorage.removeItem(AFTER_LOGIN_KEY);
  document.getElementById('btn-login-cancel')?.addEventListener('click', forgetDestination);
  document.getElementById('modal-login')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) forgetDestination();
  });
}

function openLeaveModal(href) {
  const modal = document.getElementById('modal-guest-leave');
  if (!modal) { if (confirm('Your rankings are not saved. Leave anyway?')) { leavingConfirmed = true; window.location.href = href; } return; }
  const n = guestChangeCount();
  document.getElementById('guest-leave-count').textContent =
    `${n} player${n === 1 ? '' : 's'}`;
  modal.dataset.href = href;
  modal.classList.remove('hidden');
}

// ── Service worker registration ───────────────────────────────────────────────

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/draft-tool/sw.js');
}

// ── Coach-only gate ────────────────────────────────────────────────────────────
// This page is never shown to a logged-out visitor — rankings and notes are
// for coaches, not public reading. A direct hit on this URL (typed, bookmarked,
// an old shared link) with no session gets a notice and is sent to the
// directory instead of an empty ranking list. The side-menu link on every
// page performs the same check before navigating here at all (see
// side-menu.js) so a logged-out click never even leaves the current page.
// Winter 2026-27 tryouts (2026-12-06): Coach Rankings is PUBLIC — anyone can
// view the list; seed buttons and notes still only render for a logged-in
// coach (rankingMechanismHTML returns '' without one). The old gate is kept
// below behind COACH_ONLY so it can be switched back on with one edit.
// 2026-12-07: guests can now also tap seeds and write notes; those stay in
// this tab only (guestDraft) until they log in — see the guest section up top.
const COACH_ONLY = false;
if (!COACH_ONLY || getCurrentCoach()) {
  init();
} else {
  // Hide the ranking banner and the sort/filter drawer too, not just the row
  // list — a logged-out visitor is being sent away, so the coach-only chrome
  // (which references seeds/notes/Composite Seed) shouldn't flash on screen
  // behind the notice while that happens.
  document.body.classList.add('coach-gate-active');
  document.getElementById('player-list').innerHTML = `
    <div class="coach-gate-notice">
      <p>Coaches must login to view and set player rankings.</p>
      <p class="coach-gate-sub">Taking you to the Player Directory…</p>
    </div>`;
  setTimeout(() => { window.location.href = 'directory.html'; }, 1800);
}
