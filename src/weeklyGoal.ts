const key = 'jamhub:v1:weeklyGoal';
type GoalStorage = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function parseGoal(value: string | null) {
  return value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null;
}

export function loadGoal(storage: GoalStorage = () => window.localStorage) {
  try {
    return {goal: parseGoal(storage().getItem(key)), error: ''};
  } catch {
    return {goal: null, error: 'Não foi possível ler a meta neste navegador.'};
  }
}

export function saveGoal(goal: number | null, storage: GoalStorage = () => window.localStorage) {
  try {
    if (goal === null) storage().removeItem(key);
    else storage().setItem(key, String(goal));
    return true;
  } catch {
    return false;
  }
}
