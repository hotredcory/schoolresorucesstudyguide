import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseIframeSpec,
  filterGames,
  validateNewGameInput,
  buildGameJsonEntry,
} from './gamesLogic.js';

test('parseIframeSpec extracts local and https src from iframe tags and direct URLs', () => {
  const fromTag = parseIframeSpec(
    '<iframe src="/games/2048.html" title="2048" allowfullscreen></iframe>'
  );
  assert.equal(fromTag.valid, true);
  assert.equal(fromTag.src, '/games/2048.html');

  const fromHttps = parseIframeSpec('https://example.com/arcade/game.html');
  assert.equal(fromHttps.valid, true);
  assert.equal(fromHttps.src, 'https://example.com/arcade/game.html');
});

test('parseIframeSpec rejects dangerous or invalid iframe sources', () => {
  assert.equal(parseIframeSpec('').valid, false);
  assert.equal(parseIframeSpec('javascript:alert(1)').valid, false);
  assert.equal(parseIframeSpec('<iframe src="javascript:alert(1)"></iframe>').valid, false);
  assert.equal(parseIframeSpec('http://insecure.example.com/game').valid, false);
  assert.equal(parseIframeSpec('/games/../secret.html').valid, false);
  assert.equal(parseIframeSpec('//evil.example.com/embed').valid, false);
});

test('filterGames filters accurately by category, query, and favorites', () => {
  const sample = [
    {
      id: '2048',
      title: '2048',
      description: 'Number merging puzzle.',
      category: 'Puzzle',
      tags: ['Puzzle', 'Numbers'],
    },
    {
      id: 'drift-hunter',
      title: 'Drift Hunter',
      description: 'Sideways racing action.',
      category: 'Driving',
      tags: ['Driving', 'Drift'],
    },
  ];

  assert.equal(filterGames(sample, { category: 'All' }).length, 2);
  assert.equal(filterGames(sample, { category: 'Puzzle' }).length, 1);
  assert.equal(filterGames(sample, { query: 'drift' })[0].id, 'drift-hunter');
  assert.equal(filterGames(sample, { query: 'numbers' })[0].id, '2048');
  assert.equal(
    filterGames(sample, { category: 'Favorites', favorites: ['2048'] }).length,
    1
  );
  assert.equal(filterGames(sample, { query: 'nonexistent' }).length, 0);
});

test('validateNewGameInput enforces required fields and builds valid JSON entries', () => {
  const emptyCheck = validateNewGameInput({
    title: '',
    category: '',
    description: '',
    iframe: '',
  });
  assert.equal(emptyCheck.valid, false);
  assert.ok(emptyCheck.errors.title);
  assert.ok(emptyCheck.errors.category);
  assert.ok(emptyCheck.errors.description);
  assert.ok(emptyCheck.errors.iframe);

  const validCheck = validateNewGameInput({
    title: 'Retro Pong',
    category: 'Arcade',
    description: 'Classic two-paddle rally challenge.',
    iframe: '<iframe src="/games/neon-snake.html"></iframe>',
  });
  assert.equal(validCheck.valid, true);
  assert.ok(validCheck.normalized);

  const entry = buildGameJsonEntry(validCheck.normalized, ['retro-pong']);
  assert.equal(entry.id, 'retro-pong-2');
  assert.ok(entry.iframe.includes('src="/games/neon-snake.html"'));
  assert.equal(entry.category, 'Arcade');
});
