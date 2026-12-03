export interface SpeedState {
  index: number;
  score: number;
  correct: number;
  combo: number;
  bestCombo: number;
  lastCorrect: boolean | null;
}

export const initialSpeedState: SpeedState = {
  index: 0,
  score: 0,
  correct: 0,
  combo: 0,
  bestCombo: 0,
  lastCorrect: null,
};

/** Multiplicateur de combo : ×1, puis ×2 à partir de 3 bonnes réponses d'affilée, ×3 à partir de 6. */
export function comboMultiplier(combo: number): number {
  return 1 + Math.min(2, Math.floor(combo / 3));
}

export function answerSpeed(state: SpeedState, expected: boolean, given: boolean): SpeedState {
  const ok = expected === given;
  const combo = ok ? state.combo + 1 : 0;
  return {
    index: state.index + 1,
    score: ok ? state.score + 10 * comboMultiplier(state.combo) : state.score,
    correct: ok ? state.correct + 1 : state.correct,
    combo,
    bestCombo: Math.max(state.bestCombo, combo),
    lastCorrect: ok,
  };
}
