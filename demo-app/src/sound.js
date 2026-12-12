import { positionToPan } from "./pan.js";

export function playHit(audio, x, width) {
  const pan = positionToPan(x, width);
  return audio.play({ pan, gain: 0.8 });
}
