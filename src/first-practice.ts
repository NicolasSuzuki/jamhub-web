const key = 'jamhub:first-practice:done';

export function guideFinished(storage?: Pick<Storage, 'getItem'>) {
  try {
    return (storage ?? window.localStorage).getItem(key) === '1';
  } catch {
    return false;
  }
}

export function finishGuide(storage?: Pick<Storage, 'setItem'>) {
  try {
    (storage ?? window.localStorage).setItem(key, '1');
  } catch {
    // React still keeps the guide dismissed for this session.
  }
}

type Track = {id: string; playlists: readonly string[]};

export function isDemoSuggestion(song: Track, examples: readonly Track[]) {
  return examples.some(example => example.id === song.id &&
    example.playlists.some(name => song.playlists.includes(name)));
}
