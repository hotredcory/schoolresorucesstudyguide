/**
 * NovaArcade main application script (pure ES module JavaScript).
 * Loads games from /data/games.json, handles search/filtering, iframe playback,
 * custom game additions with JSON export, and local player profile.
 */

import {
  ALLOWED_CATEGORIES,
  filterGames,
  validateNewGameInput,
  buildGameJsonEntry,
} from './js/gamesLogic.js';
import {
  loadFavorites,
  saveFavorites,
  loadCustomGames,
  saveCustomGames,
  loadPlayer,
  savePlayer,
} from './js/storage.js';
import {
  renderCategoryBar,
  createGameCard,
  mountGameIframe,
} from './js/ui.js';

const state = {
  categories: [...ALLOWED_CATEGORIES],
  baseGames: [],
  customGames: loadCustomGames(),
  favorites: loadFavorites(),
  player: loadPlayer(),
  activeCategory: 'All',
  query: '',
  activeGame: null,
  loading: true,
  loadError: '',
};

// DOM References
const els = {
  searchInput: document.getElementById('gameSearch'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  categoryBar: document.getElementById('categoryBar'),
  trendingSection: document.getElementById('trendingSection'),
  trendingGrid: document.getElementById('trendingGrid'),
  catalogSection: document.getElementById('catalogSection'),
  catalogHeading: document.getElementById('catalogHeading'),
  catalogCount: document.getElementById('catalogCount'),
  catalogGrid: document.getElementById('catalogGrid'),
  emptyState: document.getElementById('emptyState'),
  emptyMessage: document.getElementById('emptyMessage'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  loadingState: document.getElementById('loadingState'),
  errorState: document.getElementById('errorState'),
  errorMessage: document.getElementById('errorMessage'),
  retryLoadBtn: document.getElementById('retryLoadBtn'),
  footerCount: document.getElementById('footerCount'),
  requestBtn: document.getElementById('requestGameBtn'),
  footerAddBtn: document.getElementById('footerAddBtn'),
  signInBtn: document.getElementById('signInBtn'),

  // Player modal
  playerModal: document.getElementById('playerModal'),
  playerTitle: document.getElementById('playerTitle'),
  playerCategory: document.getElementById('playerCategory'),
  playerControls: document.getElementById('playerControls'),
  playerStage: document.getElementById('playerStage'),
  playerFavBtn: document.getElementById('playerFavBtn'),
  playerRestartBtn: document.getElementById('playerRestartBtn'),
  playerFullscreenBtn: document.getElementById('playerFullscreenBtn'),
  playerCloseBtn: document.getElementById('playerCloseBtn'),

  // Request / Add Game modal
  requestModal: document.getElementById('requestModal'),
  requestForm: document.getElementById('requestForm'),
  reqTitle: document.getElementById('reqTitle'),
  reqCategory: document.getElementById('reqCategory'),
  reqDesc: document.getElementById('reqDesc'),
  reqIframe: document.getElementById('reqIframe'),
  reqControls: document.getElementById('reqControls'),
  reqErrorTitle: document.getElementById('reqErrorTitle'),
  reqErrorCategory: document.getElementById('reqErrorCategory'),
  reqErrorDesc: document.getElementById('reqErrorDesc'),
  reqErrorIframe: document.getElementById('reqErrorIframe'),
  reqSuccessBox: document.getElementById('reqSuccessBox'),
  reqJsonPreview: document.getElementById('reqJsonPreview'),
  copyJsonBtn: document.getElementById('copyJsonBtn'),
  requestCloseBtn: document.getElementById('requestCloseBtn'),

  // Sign In modal
  signInModal: document.getElementById('signInModal'),
  signInForm: document.getElementById('signInForm'),
  playerNameInput: document.getElementById('playerNameInput'),
  signInError: document.getElementById('signInError'),
  signedInPanel: document.getElementById('signedInPanel'),
  signedInName: document.getElementById('signedInName'),
  signedInStats: document.getElementById('signedInStats'),
  signOutBtn: document.getElementById('signOutBtn'),
  signInCloseBtn: document.getElementById('signInCloseBtn'),
};

function getAllGames() {
  return [...state.baseGames, ...state.customGames];
}

function updateHeaderAuth() {
  if (state.player) {
    els.signInBtn.textContent = state.player.name;
    els.signInBtn.setAttribute('aria-label', `Player profile: ${state.player.name}`);
  } else {
    els.signInBtn.textContent = 'Sign In';
    els.signInBtn.setAttribute('aria-label', 'Sign in to local player profile');
  }
}

function updatePlayerFavButton() {
  if (!state.activeGame) return;
  const fav = state.favorites.has(state.activeGame.id);
  els.playerFavBtn.textContent = fav ? 'Favorited' : 'Favorite';
  els.playerFavBtn.classList.toggle('is-active', fav);
  els.playerFavBtn.setAttribute('aria-pressed', String(fav));
}

function toggleFavorite(gameId) {
  if (state.favorites.has(gameId)) {
    state.favorites.delete(gameId);
  } else {
    state.favorites.add(gameId);
  }
  saveFavorites(state.favorites);
  if (state.activeCategory === 'Favorites' && state.favorites.size === 0) {
    state.activeCategory = 'All';
  }
  updatePlayerFavButton();
  renderCatalog();
}

function openGamePlayer(game) {
  state.activeGame = game;
  els.playerTitle.textContent = game.title;
  els.playerCategory.textContent = game.category;
  els.playerControls.textContent = game.controls || 'Use keyboard or mouse inside the frame';
  updatePlayerFavButton();
  mountGameIframe(els.playerStage, game);
  if (!els.playerModal.open) {
    els.playerModal.showModal();
  }
}

function closeGamePlayer() {
  state.activeGame = null;
  els.playerStage.replaceChildren();
  if (els.playerModal.open) {
    els.playerModal.close();
  }
}

function renderCatalog() {
  const allGames = getAllGames();

  // Loading & Error states
  els.loadingState.hidden = !state.loading;
  els.errorState.hidden = !state.loadError;

  if (state.loading) {
    els.trendingSection.hidden = true;
    els.catalogSection.hidden = true;
    els.emptyState.hidden = true;
    return;
  }

  if (state.loadError) {
    els.errorMessage.textContent = state.loadError;
    els.trendingSection.hidden = true;
    els.catalogSection.hidden = true;
    els.emptyState.hidden = true;
    return;
  }

  // Render category tabs
  renderCategoryBar(
    els.categoryBar,
    state.categories,
    state.activeCategory,
    state.favorites.size,
    (cat) => {
      state.activeCategory = cat;
      renderCatalog();
    }
  );

  els.clearSearchBtn.hidden = !state.query;
  els.footerCount.textContent = `${allGames.length} playable games in games.json`;

  const cardHandlers = {
    onPlay: openGamePlayer,
    onToggleFavorite: toggleFavorite,
  };

  const isDefaultView = state.activeCategory === 'All' && !state.query.trim();

  if (isDefaultView) {
    const trending = allGames.filter((g) => g.trending);
    const others = allGames.filter((g) => !g.trending);

    els.emptyState.hidden = true;
    els.trendingSection.hidden = trending.length === 0;
    els.trendingGrid.replaceChildren(
      ...trending.map((g) => createGameCard(g, state.favorites.has(g.id), cardHandlers))
    );

    els.catalogSection.hidden = others.length === 0;
    els.catalogHeading.textContent = 'More Games';
    els.catalogCount.textContent = `${others.length} titles`;
    els.catalogGrid.replaceChildren(
      ...others.map((g) => createGameCard(g, state.favorites.has(g.id), cardHandlers))
    );
    return;
  }

  // Filtered or searched view
  els.trendingSection.hidden = true;
  const filtered = filterGames(allGames, {
    category: state.activeCategory,
    query: state.query,
    favorites: state.favorites,
  });

  if (filtered.length === 0) {
    els.catalogSection.hidden = true;
    els.emptyState.hidden = false;
    els.emptyMessage.textContent = state.query.trim()
      ? `No games matched "${state.query.trim()}" in ${state.activeCategory}.`
      : `No games found in ${state.activeCategory}.`;
    return;
  }

  els.emptyState.hidden = true;
  els.catalogSection.hidden = false;
  els.catalogHeading.textContent = state.query.trim()
    ? `Search Results`
    : state.activeCategory === 'Favorites'
      ? 'Saved Favorites'
      : `${state.activeCategory} Games`;
  els.catalogCount.textContent = `${filtered.length} ${filtered.length === 1 ? 'title' : 'titles'}`;
  els.catalogGrid.replaceChildren(
    ...filtered.map((g) => createGameCard(g, state.favorites.has(g.id), cardHandlers))
  );
}

async function fetchGamesCatalog() {
  state.loading = true;
  state.loadError = '';
  renderCatalog();

  try {
    const res = await fetch('/data/games.json', { cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(`Could not load games.json (HTTP ${res.status}).`);
    }
    const data = await res.json();
    if (!data || !Array.isArray(data.games)) {
      throw new Error('games.json is missing a valid "games" array.');
    }
    if (Array.isArray(data.categories) && data.categories.length > 0) {
      state.categories = data.categories;
    }
    state.baseGames = data.games;
    state.loading = false;
    renderCatalog();
  } catch (err) {
    state.loading = false;
    state.loadError = err instanceof Error ? err.message : 'Failed to load games catalog.';
    renderCatalog();
  }
}

// --- Request / Add Game Modal ---
function clearRequestErrors() {
  els.reqErrorTitle.textContent = '';
  els.reqErrorCategory.textContent = '';
  els.reqErrorDesc.textContent = '';
  els.reqErrorIframe.textContent = '';
}

function openRequestModal() {
  clearRequestErrors();
  els.reqSuccessBox.hidden = true;
  els.requestForm.reset();
  if (!els.requestModal.open) {
    els.requestModal.showModal();
  }
}

function handleRequestSubmit(e) {
  e.preventDefault();
  clearRequestErrors();

  const check = validateNewGameInput({
    title: els.reqTitle.value,
    category: els.reqCategory.value,
    description: els.reqDesc.value,
    iframe: els.reqIframe.value,
    controls: els.reqControls.value,
  });

  if (!check.valid) {
    els.reqErrorTitle.textContent = check.errors.title || '';
    els.reqErrorCategory.textContent = check.errors.category || '';
    els.reqErrorDesc.textContent = check.errors.description || '';
    els.reqErrorIframe.textContent = check.errors.iframe || '';
    return;
  }

  const existingIds = getAllGames().map((g) => g.id);
  const newEntry = buildGameJsonEntry(check.normalized, existingIds);

  state.customGames = [newEntry, ...state.customGames];
  saveCustomGames(state.customGames);

  // Show JSON snippet matching games.json schema
  const exportable = { ...newEntry };
  delete exportable.custom;
  els.reqJsonPreview.textContent = JSON.stringify(exportable, null, 2);
  els.reqSuccessBox.hidden = false;
  els.copyJsonBtn.textContent = 'Copy JSON';
  els.reqSuccessBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  state.activeCategory = 'All';
  state.query = '';
  els.searchInput.value = '';
  renderCatalog();
}

// --- Local Sign In Modal ---
function openSignInModal() {
  els.signInError.textContent = '';
  if (state.player) {
    els.signInForm.hidden = true;
    els.signedInPanel.hidden = false;
    els.signedInName.textContent = state.player.name;
    els.signedInStats.textContent = `${state.favorites.size} saved favorites · ${state.customGames.length} custom games`;
  } else {
    els.signInForm.hidden = false;
    els.signedInPanel.hidden = true;
    els.playerNameInput.value = '';
  }
  if (!els.signInModal.open) {
    els.signInModal.showModal();
  }
}

function handleSignInSubmit(e) {
  e.preventDefault();
  const handle = els.playerNameInput.value.trim();
  if (handle.length < 2) {
    els.signInError.textContent = 'Enter a player name of at least 2 characters.';
    return;
  }
  if (handle.length > 20) {
    els.signInError.textContent = 'Player name must be 20 characters or fewer.';
    return;
  }
  state.player = { name: handle };
  savePlayer(state.player);
  updateHeaderAuth();
  els.signInModal.close();
}

// --- Event Listeners ---
els.searchInput.addEventListener('input', (e) => {
  state.query = e.target.value;
  renderCatalog();
});

els.clearSearchBtn.addEventListener('click', () => {
  state.query = '';
  els.searchInput.value = '';
  els.searchInput.focus();
  renderCatalog();
});

els.resetFiltersBtn.addEventListener('click', () => {
  state.query = '';
  state.activeCategory = 'All';
  els.searchInput.value = '';
  renderCatalog();
});

els.retryLoadBtn.addEventListener('click', fetchGamesCatalog);

// Player modal controls
els.playerCloseBtn.addEventListener('click', closeGamePlayer);
els.playerModal.addEventListener('cancel', (e) => {
  e.preventDefault();
  closeGamePlayer();
});
els.playerModal.addEventListener('click', (e) => {
  if (e.target === els.playerModal) closeGamePlayer();
});
els.playerFavBtn.addEventListener('click', () => {
  if (state.activeGame) toggleFavorite(state.activeGame.id);
});
els.playerRestartBtn.addEventListener('click', () => {
  if (state.activeGame) mountGameIframe(els.playerStage, state.activeGame);
});
els.playerFullscreenBtn.addEventListener('click', () => {
  const iframe = els.playerStage.querySelector('iframe');
  if (iframe && iframe.requestFullscreen) {
    iframe.requestFullscreen().catch(() => {});
  }
});

// Request game modal controls
els.requestBtn.addEventListener('click', openRequestModal);
els.footerAddBtn.addEventListener('click', openRequestModal);
els.requestForm.addEventListener('submit', handleRequestSubmit);
els.requestCloseBtn.addEventListener('click', () => els.requestModal.close());
els.requestModal.addEventListener('click', (e) => {
  if (e.target === els.requestModal) els.requestModal.close();
});
els.copyJsonBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(els.reqJsonPreview.textContent || '');
    els.copyJsonBtn.textContent = 'Copied!';
  } catch {
    els.copyJsonBtn.textContent = 'Select & Copy';
  }
});

// Sign In modal controls
els.signInBtn.addEventListener('click', openSignInModal);
els.signInForm.addEventListener('submit', handleSignInSubmit);
els.signOutBtn.addEventListener('click', () => {
  state.player = null;
  savePlayer(null);
  updateHeaderAuth();
  els.signInModal.close();
});
els.signInCloseBtn.addEventListener('click', () => els.signInModal.close());
els.signInModal.addEventListener('click', (e) => {
  if (e.target === els.signInModal) els.signInModal.close();
});

// Initialize
updateHeaderAuth();
fetchGamesCatalog();
