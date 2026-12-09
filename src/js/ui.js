/**
 * Accessible, DOM-safe rendering helpers for NovaArcade.
 * Constructs elements via createElement/textContent to avoid raw HTML injection.
 */

import { parseIframeSpec } from './gamesLogic.js';

function createSvgIcon(pathD, className = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', className);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', pathD);
  svg.appendChild(path);
  return svg;
}

function createFallbackCover(game) {
  const fallback = document.createElement('div');
  fallback.className = 'card-cover-fallback';

  const badge = document.createElement('span');
  badge.className = 'card-cover-fallback-cat';
  badge.textContent = game.category || 'Arcade';

  const heading = document.createElement('strong');
  heading.className = 'card-cover-fallback-title';
  heading.textContent = game.title;

  fallback.append(badge, heading);
  return fallback;
}

/**
 * Renders the category filter buttons in the hero area.
 */
export function renderCategoryBar(container, categories, activeCategory, favoriteCount, onSelect) {
  container.replaceChildren();
  const list = favoriteCount > 0 ? [...categories, 'Favorites'] : [...categories];

  for (const cat of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `category-tab${activeCategory === cat ? ' is-active' : ''}`;
    btn.setAttribute('aria-pressed', String(activeCategory === cat));
    btn.textContent = cat === 'Favorites' ? `Favorites (${favoriteCount})` : cat;
    btn.addEventListener('click', () => onSelect(cat));
    container.appendChild(btn);
  }
}

/**
 * Builds a single game card matching the NovaArcade visual design.
 */
export function createGameCard(game, isFavorite, handlers) {
  const article = document.createElement('article');
  article.className = 'game-card';
  article.dataset.gameId = game.id;

  // Media wrapper
  const media = document.createElement('div');
  media.className = 'card-media';

  if (game.thumbnail) {
    const img = document.createElement('img');
    img.src = game.thumbnail;
    img.alt = `${game.title} game cover`;
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.className = 'card-thumb';
    img.addEventListener('error', () => {
      img.replaceWith(createFallbackCover(game));
    });
    media.appendChild(img);
  } else {
    media.appendChild(createFallbackCover(game));
  }

  if (game.trending) {
    const hot = document.createElement('span');
    hot.className = 'hot-badge';
    hot.textContent = 'HOT';
    media.appendChild(hot);
  }

  // Favorite icon button on cover top-right
  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = `card-fav-btn${isFavorite ? ' is-fav' : ''}`;
  favBtn.setAttribute('aria-label', isFavorite ? `Remove ${game.title} from favorites` : `Save ${game.title} to favorites`);
  favBtn.setAttribute('aria-pressed', String(isFavorite));
  favBtn.appendChild(
    createSvgIcon(
      'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
      'icon-heart'
    )
  );
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handlers.onToggleFavorite(game.id);
  });
  media.appendChild(favBtn);

  // Body
  const body = document.createElement('div');
  body.className = 'card-body';

  const title = document.createElement('h3');
  title.className = 'card-title';
  title.textContent = game.title;

  const desc = document.createElement('p');
  desc.className = 'card-desc';
  desc.textContent = game.description;

  const footer = document.createElement('div');
  footer.className = 'card-footer';

  // Clean unboxed metadata row with typographic separators
  const meta = document.createElement('div');
  meta.className = 'card-meta';
  const tags = Array.isArray(game.tags) && game.tags.length ? game.tags.slice(0, 3) : [game.category];
  tags.forEach((tag, idx) => {
    const span = document.createElement('span');
    span.textContent = tag;
    meta.appendChild(span);
    if (idx < tags.length - 1) {
      const sep = document.createElement('span');
      sep.setAttribute('aria-hidden', 'true');
      sep.className = 'meta-sep';
      sep.textContent = '·';
      meta.appendChild(sep);
    }
  });

  const playBtn = document.createElement('button');
  playBtn.type = 'button';
  playBtn.className = 'card-play-btn';
  playBtn.setAttribute('aria-label', `Play ${game.title}`);
  playBtn.textContent = 'Play Now';
  playBtn.addEventListener('click', () => handlers.onPlay(game));

  footer.append(meta, playBtn);
  body.append(title, desc, footer);

  // Allow clicking the media cover directly to launch as well
  const mediaTrigger = document.createElement('button');
  mediaTrigger.type = 'button';
  mediaTrigger.className = 'card-media-trigger';
  mediaTrigger.setAttribute('aria-label', `Launch ${game.title}`);
  mediaTrigger.addEventListener('click', () => handlers.onPlay(game));
  media.insertBefore(mediaTrigger, favBtn);

  article.append(media, body);
  return article;
}

/**
 * Safely mounts a game's iframe from its JSON `iframe` definition into the player stage.
 */
export function mountGameIframe(stageEl, game) {
  stageEl.replaceChildren();
  const spec = parseIframeSpec(game.iframe || '');

  if (!spec.valid) {
    const errBox = document.createElement('div');
    errBox.className = 'player-error';
    const heading = document.createElement('h3');
    heading.textContent = 'Unable to load game embed';
    const msg = document.createElement('p');
    msg.textContent = spec.error;
    errBox.append(heading, msg);
    stageEl.appendChild(errBox);
    return null;
  }

  const iframe = document.createElement('iframe');
  iframe.src = spec.src;
  iframe.title = `${game.title} game frame`;
  iframe.className = 'game-iframe';
  iframe.allow = 'fullscreen; autoplay; gamepad';
  if (spec.src.startsWith('https://')) {
    iframe.setAttribute(
      'sandbox',
      'allow-scripts allow-pointer-lock allow-forms allow-popups'
    );
  }
  iframe.referrerPolicy = 'no-referrer';
  stageEl.appendChild(iframe);
  return iframe;
}
