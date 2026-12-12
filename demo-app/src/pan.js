// Maps a horizontal position to a stereo pan value.
export function positionToPan(x, width) {
  const clamped = Math.min(Math.max(x, 0), width);
  return (clamped / width) * 2 - 1;
}
