/**
 * Local storage persistence for player preferences, saved favorites, and custom iframe games.
 */

const KEYS = {
  favorites: 'novaarcade_favorites_v1',
  customGames: 'novaarcade_custom_games_v1',
  player: 'novaarcade_player_v1',
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function loadFavorites() {
  const arr = readJson(KEYS.favorites, []);
  return new Set(Array.isArray(arr) ? arr : []);
}

export function saveFavorites(favSet) {
  writeJson(KEYS.favorites, Array.from(favSet));
}

export function loadCustomGames() {
  const arr = readJson(KEYS.customGames, []);
  return Array.isArray(arr) ? arr : [];
}

export function saveCustomGames(games) {
  writeJson(KEYS.customGames, games);
}

export function loadPlayer() {
  const p = readJson(KEYS.player, null);
  return p && typeof p.name === 'string' && p.name.trim() ? p : null;
}

export function savePlayer(player) {
  if (!player) {
    try {
      localStorage.removeItem(KEYS.player);
    } catch {
      // Ignore
    }
    return;
  }
  writeJson(KEYS.player, player);
}
