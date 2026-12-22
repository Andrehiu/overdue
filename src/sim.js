// What main.js lends to the simulation code moved out of it (enemies.js, bosses.js and the rest), so those files never import main.js.
// main.js fills it at load: hurtPlayer, damageEnemy, killEnemy, banner, tickStatus, metrics(), discover(codexId).
export const sim = {};
