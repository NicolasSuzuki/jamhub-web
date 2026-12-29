export type Timer = {end: number} | {paused: number} | null;

export function remaining(timer: Timer, now: number) {
  if (!timer) return 0;
  return 'paused' in timer ? timer.paused : Math.max(0, timer.end - now);
}

export function changeTimer(timer: Timer, action: 10 | 20 | 30 | 'toggle' | 'extend' | 'stop', now: number): Timer {
  if (action === 'stop') return null;
  if (typeof action === 'number') return {end: now + action * 60000};
  if (!timer) return null;
  const left = remaining(timer, now);
  if (action === 'extend') return {end: now + left + 300000};
  if (!left) return timer;
  return 'paused' in timer ? {end: now + left} : {paused: left};
}

export function clockText(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
}
