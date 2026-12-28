export type LockState = 'off' | 'pending' | 'active' | 'paused' | 'failed';
type Lock = Pick<WakeLockSentinel, 'release' | 'released' | 'addEventListener'>;

export function screenLock(request: () => Promise<Lock>, report: (state: LockState) => void) {
  let wanted = false;
  let generation = 0;
  let held: Lock | undefined;

  function invalidate() {
    generation++;
    const previous = held;
    held = undefined;
    void previous?.release().catch(() => {});
  }

  async function acquire() {
    const token = ++generation;
    report('pending');
    try {
      const lock = await request();
      if (token !== generation) {
        await lock.release();
        return;
      }
      if (lock.released) throw new Error('Wake lock released');
      held = lock;
      lock.addEventListener('release', () => {
        if (held !== lock) return;
        held = undefined;
        report('paused');
      }, {once: true});
      report('active');
    } catch {
      if (token !== generation) return;
      wanted = false;
      report('failed');
    }
  }

  function stop() {
    wanted = false;
    invalidate();
    report('off');
  }

  return {
    stop,
    toggle() {
      if (wanted) return stop();
      wanted = true;
      void acquire();
    },
    visibility(visible: boolean) {
      if (!wanted) return;
      if (visible) {
        if (!held) void acquire();
      } else {
        invalidate();
        report('paused');
      }
    },
  };
}
