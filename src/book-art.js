// The covers and chapter pictures of books 3 to 7, handed to the bookshelf (src/art/shelf.js) from their art files.
// Books 1 and 2 are drawn by the shelf itself. Picture ids become wing ids when a book's wings are added (src/story.js).
import { registerArt } from './art/shelf.js';
import * as horror from './art/horror.js';
import { WESTERN_ART } from './art/western.js';
import { CONSERVATORY_ART } from './art/conservatory.js';
import { CLOCKWORK_ART } from './art/clockwork.js';
import { UNWRITTEN_ART } from './art/unwritten.js';

const HORROR_IDS = ['lightslow', 'childrenscorner', 'longcorridor', 'bait', 'author'];   // in horror.CHAPTERS order
const HORROR_ART = { cover: (g, w, h) => horror.drawCover(g, 0, 0, w, h), pictures: Object.fromEntries(HORROR_IDS.map((id, i) => [id, (g) => horror.drawChapter(g, i, 0, 0, 120, 80)])) };

export const BOOK_ART = { horror: HORROR_ART, western: WESTERN_ART, conservatory: CONSERVATORY_ART, clockwork: CLOCKWORK_ART, unwritten: UNWRITTEN_ART };
for (const [id, art] of Object.entries(BOOK_ART)) registerArt(id, art);
