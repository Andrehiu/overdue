// Time scale after Pause: the fight comes back slowly, so a tap on Resume isn't a hit. main.js ramps game.timeScale at 2 per second.
export const RESUME_SCALE = 0.2;
export const TIME_RAMP = 2;
export const rampTime = (scale, dt) => Math.min(1, scale + dt * TIME_RAMP);
