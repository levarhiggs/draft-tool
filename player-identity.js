// player-identity.js — cross-season player identity links.
//
// Player IDs are SEASON-SCOPED and deliberately NOT stable across seasons:
// a returning player gets a brand-new ID each cycle, matching how the season
// sheet and Drive media folders are naturally rebuilt. This file is the
// lookup layer that links those per-season IDs to one continuing person.
//
// Keyed by normalized full name (uppercase, single-spaced). Each entry maps
// to the { season, id } pairs that person has held.
//
// GENERATED for Fall 2026 intake by matching the Fall roster against
// _local/players_data.json (the Summer 2026 roster snapshot). 18 of 85 Fall
// players were found to be returning.
//
// KNOWN LIMITATION: matching is by exact name only. Two different players
// with the same name would collide here — the spec calls for a sequence
// suffix to disambiguate. No collision exists in the current data.

// Winter 2026-27 (26.4) added 2026-12-06 from the Winter draft list's
// Summer/Fall columns: 54 returning players linked by name, birth date used
// to confirm spelling variants (Wilpon, Abad/Aman, Ciarrocchi/Siarrocchi,
// Dubuisson/Dbuisson). Keys follow the Winter spelling.
//
export const PLAYER_IDENTITIES = {
  'AKSHAJ SINHA': [
    { season: '26.3', id: '65' },
    { season: '26.4', id: '04' },
  ],
  'AMAAN ABAD': [
    { season: '26.3', id: '88' },
    { season: '26.4', id: '36' },
  ],
  'ANDREW MASCARY': [
    { season: '26.2', id: '55' },
    { season: '26.3', id: '69' },
  ],
  'ANGEL FORERO': [
    { season: '26.2', id: '54' },
    { season: '26.3', id: '29' },
    { season: '26.4', id: '65' },
  ],
  'ATREYU WILPON': [
    { season: '26.3', id: '08' },
    { season: '26.4', id: '53' },
  ],
  'AXEL ALMADA': [
    { season: '26.2', id: '41' },
    { season: '26.3', id: '49' },
    { season: '26.4', id: '80' },
  ],
  'BRAYDEN DUBUISSON': [
    { season: '26.2', id: '15' },
    { season: '26.4', id: '62' },
  ],
  'CAMDEN BRYANT': [
    { season: '26.2', id: '13' },
    { season: '26.3', id: '16' },
  ],
  'CHRISTIAN VILCA': [
    { season: '26.2', id: '77' },
    { season: '26.3', id: '38' },
    { season: '26.4', id: '31' },
  ],
  'CHRISTIAN WILLIAMS': [
    { season: '26.2', id: '76' },
    { season: '26.3', id: '62' },
    { season: '26.4', id: '61' },
  ],
  'CONNOR BANZIN': [
    { season: '26.3', id: '15' },
    { season: '26.4', id: '03' },
  ],
  'CRUZ GRAVIER': [
    { season: '26.2', id: '81' },
    { season: '26.4', id: '46' },
  ],
  'DAVID MARTIN': [
    { season: '26.2', id: '19' },
    { season: '26.3', id: '07' },
    { season: '26.4', id: '10' },
  ],
  'DIONISIO SAMUEL': [
    { season: '26.3', id: '20' },
    { season: '26.4', id: '25' },
  ],
  'DYLAN FRANCIS': [
    { season: '26.3', id: '26' },
    { season: '26.4', id: '58' },
  ],
  'EMERSON FRANTZ': [
    { season: '26.3', id: '32' },
    { season: '26.4', id: '52' },
  ],
  'GABRIEL AVISER': [
    { season: '26.3', id: '44' },
    { season: '26.4', id: '79' },
  ],
  'GABRIEL SILVA': [
    { season: '26.3', id: '39' },
    { season: '26.4', id: '22' },
  ],
  'GAEL VALVERDE-EDMAN': [
    { season: '26.3', id: '30' },
    { season: '26.4', id: '23' },
  ],
  'HUMBERTO ESPINAL': [
    { season: '26.2', id: '24' },
    { season: '26.3', id: '36' },
  ],
  'JACE MCIVER': [
    { season: '26.3', id: '56' },
    { season: '26.4', id: '56' },
  ],
  'JACOB MICHAELSON': [
    { season: '26.3', id: '54' },
    { season: '26.4', id: '67' },
  ],
  'JACOB PEREZ': [
    { season: '26.2', id: '42' },
    { season: '26.3', id: '50' },
    { season: '26.4', id: '41' },
  ],
  'JACOB SACHS': [
    { season: '26.3', id: '18' },
    { season: '26.4', id: '29' },
  ],
  'JACOB ZUCKERMAN': [
    { season: '26.3', id: '83' },
    { season: '26.4', id: '39' },
  ],
  'JAIDEN VASQUEZ': [
    { season: '26.3', id: '28' },
    { season: '26.4', id: '27' },
  ],
  'JAXON PERRY': [
    { season: '26.2', id: '75' },
    { season: '26.3', id: '46' },
    { season: '26.4', id: '81' },
  ],
  'JEMAL BROWN': [
    { season: '26.2', id: '85' },
    { season: '26.4', id: '78' },
  ],
  'KADEN CHARLES': [
    { season: '26.3', id: '31' },
    { season: '26.4', id: '71' },
  ],
  'KADEN ROESSIGER': [
    { season: '26.3', id: '09' },
    { season: '26.4', id: '02' },
  ],
  'KALEB PINA': [
    { season: '26.2', id: '92' },
    { season: '26.3', id: '52' },
  ],
  // Winter list spells him "Keno Turner" (#85, added 2026-12-06).
  'KENO TURNER': [
    { season: '26.2', id: '82' },
    { season: '26.3', id: '85' },
    { season: '26.4', id: '85' },
  ],
  'KENO JAMMIE TURNER': [
    { season: '26.2', id: '82' },
    { season: '26.3', id: '85' },
  ],
  'KEVIN HERNANDEZ': [
    { season: '26.2', id: '78' },
    { season: '26.3', id: '51' },
    { season: '26.4', id: '70' },
  ],
  'KYLAN CRYNES': [
    { season: '26.3', id: '80' },
    { season: '26.4', id: '77' },
  ],
  'LANDON DUBREUZE': [
    { season: '26.2', id: '44' },
    { season: '26.4', id: '84' },
  ],
  'LEVAR HIGGS': [
    { season: '26.2', id: '95' },
    { season: '26.3', id: '12' },
    { season: '26.4', id: '63' },
  ],
  'LIAM SEIDERMAN': [
    { season: '26.3', id: '43' },
    { season: '26.4', id: '17' },
  ],
  'LUCAS FIELDS': [
    { season: '26.3', id: '21' },
    { season: '26.4', id: '13' },
  ],
  'LUCAS YANG': [
    { season: '26.3', id: '22' },
    { season: '26.4', id: '38' },
  ],
  'LUCIANO CIARROCCHI': [
    { season: '26.2', id: '97' },
    { season: '26.4', id: '28' },
  ],
  'MASON PAGAN': [
    { season: '26.3', id: '57' },
    { season: '26.4', id: '05' },
  ],
  'MATHEW SINGH': [
    { season: '26.3', id: '53' },
    { season: '26.4', id: '49' },
  ],
  'MICHAEL SALINAS-BERGER': [
    { season: '26.3', id: '17' },
    { season: '26.4', id: '21' },
  ],
  'MIKHA MORISSET': [
    { season: '26.3', id: '76' },
    { season: '26.4', id: '34' },
  ],
  'NATHANIEL FOSTER': [
    { season: '26.3', id: '75' },
    { season: '26.4', id: '55' },
  ],
  'NAYIB ELNAZRI': [
    { season: '26.3', id: '42' },
    { season: '26.4', id: '37' },
  ],
  'RACHAAD SPENCE': [
    { season: '26.2', id: '31' },
    { season: '26.3', id: '05' },
  ],
  'RAYLAN WILLIAMS': [
    { season: '26.3', id: '72' },
    { season: '26.4', id: '43' },
  ],
  'RICHARD KOKE': [
    { season: '26.3', id: '55' },
    { season: '26.4', id: '74' },
  ],
  'RIVER O\'BRIEN': [
    { season: '26.3', id: '73' },
    { season: '26.4', id: '66' },
  ],
  'RYAN DASHOUSH': [
    { season: '26.2', id: '80' },
    { season: '26.3', id: '86' },
    { season: '26.4', id: '59' },
  ],
  'RYLAN STEPHENSON': [
    { season: '26.3', id: '34' },
    { season: '26.4', id: '73' },
  ],
  'SAMUEL TORRES': [
    { season: '26.2', id: '65' },
    { season: '26.3', id: '67' },
  ],
  'SATHWIKSEYON KOSURI': [
    { season: '26.3', id: '27' },
    { season: '26.4', id: '75' },
  ],
  'SAWYER AZCARATE': [
    { season: '26.3', id: '06' },
    { season: '26.4', id: '01' },
  ],
  'SEBASTIAN FERNANDEZ': [
    { season: '26.2', id: '1' },
    { season: '26.3', id: '01' },
    { season: '26.4', id: '32' },
  ],
  'SEBASTIAN GUTIERREZ': [
    { season: '26.2', id: '25' },
    { season: '26.3', id: '61' },
    { season: '26.4', id: '54' },
  ],
  'SKYLER HERMAN': [
    { season: '26.3', id: '04' },
    { season: '26.4', id: '07' },
  ],
  'TROY MONTGOMERY': [
    { season: '26.3', id: '58' },
    { season: '26.4', id: '42' },
  ],
  'TYLAN DILEK': [
    { season: '26.3', id: '84' },
    { season: '26.4', id: '76' },
  ],
  'ZACHARY SIMMONS': [
    { season: '26.2', id: '83' },
    { season: '26.4', id: '72' },
  ],
};

/** Normalize a display name into the PLAYER_IDENTITIES key form. */
export function identityKey(name) {
  return String(name || '').toUpperCase().split(/\s+/).filter(Boolean).join(' ');
}

/** All { season, id } pairs for a player name, or [] if not tracked. */
export function identityFor(name) {
  return PLAYER_IDENTITIES[identityKey(name)] || [];
}

/**
 * Seasons this player appeared in BEFORE the given one.
 * Used by the directory to show a returning-player badge.
 */
export function priorSeasons(name, currentCode) {
  return identityFor(name).filter(e => e.season < currentCode);
}

/** True when the player appeared in any earlier season. */
export function isReturning(name, currentCode) {
  return priorSeasons(name, currentCode).length > 0;
}
