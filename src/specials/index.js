// The special rooms, one pure module per book (the contract is at the top of src/special-rooms.js). A new room is one import here.
import closing from './nightshift.js';
import bail from './sunken.js';
import candles from './horror.js';
import train from './western.js';
import heart from './conservatory.js';
import clock from './clockwork.js';
import sentence from './unwritten.js';

export const SPECIALS = [closing, bail, candles, train, heart, clock, sentence];
