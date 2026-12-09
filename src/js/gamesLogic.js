/**
 * Pure catalog, iframe parsing, filtering, and validation logic for NovaArcade.
 * Decoupled from the DOM so it can be unit-tested directly.
 */

export const ALLOWED_CATEGORIES = [
  'All',
  'Arcade',
  'Puzzle',
  'Action',
  'Sports',
  'Strategy',
  'Driving',
];

/**
 * Safely extracts and validates an iframe source URL from either an
 * `<iframe src="..."></iframe>` snippet or a direct URL string.
 * Only permits root-relative paths ("/...") or HTTPS URLs.
 *
 * @param {string} rawInput
 * @returns {{ valid: boolean, src: string, error: string }}
 */
export function parseIframeSpec(rawInput) {
  if (typeof rawInput !== 'string') {
    return { valid: false, src: '', error: 'Provide an iframe embed snippet or game URL.' };
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, src: '', error: 'Iframe embed code or URL is required.' };
  }

  let candidate = trimmed;

  if (trimmed.toLowerCase().includes('<iframe')) {
    const srcMatch = trimmed.match(/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
    if (!srcMatch) {
      return { valid: false, src: '', error: 'Iframe tag is missing a valid src attribute.' };
    }
    candidate = (srcMatch[1] || srcMatch[2] || srcMatch[3] || '').trim();
  }

  if (!candidate) {
    return { valid: false, src: '', error: 'Iframe source URL cannot be empty.' };
  }

  // Block protocol-relative URLs and dangerous schemes
  if (candidate.startsWith('//')) {
    return { valid: false, src: '', error: 'Use a full https:// URL or a local /games/ path.' };
  }

  if (candidate.startsWith('/')) {
    // Disallow path traversal or whitespace/control chars
    if (candidate.includes('..') || /[\s<>"'`]/.test(candidate)) {
      return { valid: false, src: '', error: 'Local game path contains invalid characters.' };
    }
    return { valid: true, src: candidate, error: '' };
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        src: '',
        error: 'External game embeds must use https:// for security.',
      };
    }
    return { valid: true, src: parsed.toString(), error: '' };
  } catch {
    return {
      valid: false,
      src: '',
      error: 'Enter a valid https:// URL, /games/... path, or <iframe> tag.',
    };
  }
}

/**
 * @typedef {Object} GameRecord
 * @property {string} id
 * @property {string} title
 * @property {string} description
 * @property {string} category
 * @property {string[]} [tags]
 * @property {boolean} [trending]
 * @property {string} [thumbnail]
 * @property {string} [controls]
 * @property {string} [iframe]
 */

/**
 * @typedef {Object} NormalizedGameInput
 * @property {string} title
 * @property {string} category
 * @property {string} description
 * @property {string} controls
 * @property {string} src
 */

/**
 * Filters the games catalog by active category, search query, and favorites.
 *
 * @param {GameRecord[]} games
 * @param {{ category?: string, query?: string, favorites?: Set<string> | string[] }} [options]
 * @returns {GameRecord[]}
 */
export function filterGames(games, options = {}) {
  if (!Array.isArray(games)) return [];
  const category = (options.category || 'All').trim();
  const query = (options.query || '').trim().toLowerCase();
  const favSet = options.favorites instanceof Set
    ? options.favorites
    : new Set(Array.isArray(options.favorites) ? options.favorites : []);

  return games.filter((game) => {
    if (!game || typeof game !== 'object') return false;

    if (category === 'Favorites') {
      if (!favSet.has(game.id)) return false;
    } else if (category && category !== 'All') {
      if ((game.category || '').toLowerCase() !== category.toLowerCase()) {
        return false;
      }
    }

    if (!query) return true;

    const haystack = [
      game.title || '',
      game.description || '',
      game.category || '',
      ...(Array.isArray(game.tags) ? game.tags : []),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });
}

/**
 * Generates a URL-safe slug ID from a game title.
 *
 * @param {string} title
 * @returns {string}
 */
export function slugifyTitle(title) {
  return String(title || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'custom-game';
}

/**
 * Validates user-submitted game fields before adding to the catalog.
 *
 * @param {{ title?: string, category?: string, description?: string, iframe?: string, controls?: string }} input
 * @returns {{ valid: boolean, errors: Record<string, string>, normalized: NormalizedGameInput | null }}
 */
export function validateNewGameInput(input) {
  const errors = {};
  const title = String(input?.title || '').trim();
  const category = String(input?.category || '').trim();
  const description = String(input?.description || '').trim();
  const controls = String(input?.controls || '').trim();
  const iframeSpec = parseIframeSpec(input?.iframe || '');

  if (title.length < 2) {
    errors.title = 'Enter a game title (at least 2 characters).';
  } else if (title.length > 48) {
    errors.title = 'Keep the game title under 48 characters.';
  }

  const validCats = ALLOWED_CATEGORIES.filter((c) => c !== 'All');
  if (!validCats.includes(category)) {
    errors.category = 'Select a valid game category.';
  }

  if (description.length < 10) {
    errors.description = 'Add a short description (at least 10 characters).';
  } else if (description.length > 180) {
    errors.description = 'Keep the description under 180 characters.';
  }

  if (!iframeSpec.valid) {
    errors.iframe = iframeSpec.error;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, normalized: null };
  }

  return {
    valid: true,
    errors: {},
    normalized: {
      title,
      category,
      description,
      controls: controls || 'Use keyboard or mouse inside the game frame',
      src: iframeSpec.src,
    },
  };
}

/**
 * Builds a clean games.json record from validated game input.
 *
 * @param {{ title: string, category: string, description: string, controls: string, src: string }} normalized
 * @param {string[]} existingIds
 */
export function buildGameJsonEntry(normalized, existingIds = []) {
  const baseId = slugifyTitle(normalized.title);
  let id = baseId;
  let suffix = 2;
  const taken = new Set(existingIds);
  while (taken.has(id)) {
    id = `${baseId}-${suffix++}`;
  }

  const safeTitle = normalized.title.replace(/"/g, '&quot;');
  const iframe = `<iframe src="${normalized.src}" title="${safeTitle}" allow="fullscreen" allowfullscreen></iframe>`;

  return {
    id,
    title: normalized.title,
    description: normalized.description,
    category: normalized.category,
    tags: [normalized.category, 'Custom', 'Web'],
    trending: false,
    thumbnail: '',
    controls: normalized.controls,
    iframe,
    custom: true,
  };
}
