// A book's mechanic: one small set of hooks, all optional. No DOM, no game state.
//
// A new mechanic, from its own file (imported by main.js): addMechanic('duel', { ...hooks }); a chapter or wing picks it with `mechanic: 'duel'`
// (story only: endless has none). Entries merge, like the monster table. An absent hook is skipped, so it costs nothing.
//   roomStart(n)          the room is built; a fresh state for it goes here
//   step(dt)              every simulation step while playing
//   kill(e, src) · hit(e, dmg, src)     an enemy died / took damage · hurt(src): the player lost a heart
//   throw(player)         a throw is due; return true to replace it
//   noise(x, y, loud, kind)             'throw' | 'dash' | 'kill' | 'shhh'; loud is undefined = the listener's default for that kind
//   shhh()                SHHH! was tapped; return true to use up the tap
//   roomEnd(cleared)      cleared = false when the player died
//   leave()               the room is being taken down (next room, or back to the menu): free what roomStart built
//   paintShelf(g, rect)   baked over each shelf
//   drawLit(ctx)          after the lights, before the monsters' warnings
//   canFinish() · throwsOn()            return false to keep the room open / to stop throwing
//   calm()                true = nothing of yours attacks by itself (companions, pops, bursts, ink, zaps, a DASH that hurts); SHHH! still does
//   playerWalls(p, fromX, fromY)        the rects that stop the player (null = the room's own)
//   playerSpeed(x, y) · enemyPace(e)    multiplier on walking speed
//   drawRoom(ctx, floor, id, boxes)     may copy the room's floor to the canvas itself (true = done). boxes = where something lies on it, null = anywhere
//   drawGround(ctx) under all floor things · drawWade(ctx, enemy) after each enemy · wading(x, y) = how deep the player stands in water that slows (0 = dry, 1..3): ripples at the feet · drawHud(ctx, left, top)
//   bigDuel()             true while the room's own duel runs or can be called (the Deputy waits)
//   targets()                           extra things auto-aim may throw at: [{x, y, r}]
//   aimable(e)            false = auto-aim passes this enemy over · aim(from, to) = the throw angle auto-aim should use · placed(player) = move the start spot
//   frozen() · holdSpawns()             true = monsters and their pages stand still · no new ones arrive
//   paintFloor(g)         baked into the floor · drawOver(ctx) right after the monsters
//   ownsStrip()           true = its own line stands under ROOM n/n · goalSpot() = { x, y } of the next thing to do, or null: monsters hit beside it flash softer
//   ruleLine()            true = a second line stands under its own one: the noise bar starts lower
//   hidesTitle()          true = something hangs over ROOM n/n and the noise bar: they are not drawn
//   litToo()              extra figures ({ type, x, y, paint(ctx, e, env) }) that get the moonlit edge in the dark
//   drawMarker(ctx)       the very last thing in the room, over damage numbers, under the HUD
//   drawFloor(ctx)        floor decals · drawTells(ctx) after the lights, under the enemy pages · drawAbove(ctx) after the lights · drawHud(ctx)
export const MECHANICS = {};
export const addMechanic = (id, hooks) => (MECHANICS[id] = { ...MECHANICS[id], ...hooks });

const NONE = Object.freeze({});
/** The running room's mechanic ({} when it has none). */
export let mech = NONE;
export function setMechanic(id) { mech = (id && MECHANICS[id]) || NONE; return mech; }
