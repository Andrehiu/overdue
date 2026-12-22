// All seven books have a cover and chapter pictures (src/book-art.js), drawn on a stub canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
const { calls, ctx, reset } = stubCanvas();
const { BOOK_ART } = await import('../src/book-art.js');
const S = await import('../src/art/shelf.js');
const { BOOKS } = await import('../src/books.js');

test('seven books: the shelf lists them from books.js, and books 3-7 bring a cover and five pictures', () => {
  assert.deepEqual(S.BOOKS.map((b) => [b.id, b.name, b.rule, b.color]), BOOKS.map((b) => [b.id, b.name, b.rule, b.spine]));
  assert.deepEqual(Object.keys(BOOK_ART), BOOKS.slice(2).map((b) => b.id));
  for (const [id, art] of Object.entries(BOOK_ART)) {
    assert.equal(Object.keys(art.pictures).length, 5, id);
    const g = ctx(); reset(); S.drawCover(g, id, 150); for (const p of Object.keys(art.pictures)) S.drawPicture(g, p, 120, 80);
    assert.equal(g.depth, 0, id); assert.equal(calls.nan, 0, id);
  }
});
