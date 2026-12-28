type Track = {musicMetadata?: {durationMs?: number | null} | null};

export function planRoda(songs: readonly Track[], targetMin: number, gapSec: number, breaksMin: number) {
  if (![targetMin, gapSec, breaksMin].every(Number.isSafeInteger) ||
      targetMin <= 0 || gapSec < 0 || breaksMin < 0) return null;

  let musicMs = 0, unknown = 0;
  for (const song of songs) {
    const ms = song.musicMetadata?.durationMs;
    if (ms && Number.isFinite(ms) && ms > 0) musicMs += ms;
    else unknown++;
  }
  const gaps = Math.max(0, songs.length - 1);
  const totalSec = Math.round(musicMs / 1000) + gaps * gapSec + breaksMin * 60;
  return {totalSec, balanceSec: targetMin * 60 - totalSec, unknown};
}
