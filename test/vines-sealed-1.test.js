// Vines never seal the room: part 1 of 3 of the room shapes (the check is in vines-sealed.mjs).
import test from 'node:test';
import { sealed } from './vines-sealed.mjs';

test('never sealed (1 of 3): every cell walkers could reach is still reachable, on these room shapes', () => sealed(0, 3));
