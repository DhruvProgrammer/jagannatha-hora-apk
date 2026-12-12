import { playHit } from "./sound.js";

const WIDTH = 640;
export function onBrickHit(audio, brick) {
  return playHit(audio, brick.x, WIDTH);
}
