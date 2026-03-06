import type { GamePhase } from './types';

export const gameState = $state({
  phase: 'loading' as GamePhase,
  balance: 5000.00,
  bet: 1.00,
  totalWin: 0,
  lastWin: 0,
  freeSpinsRemaining: 0,
  freeSpinsTotal: 0,
  isAutoSpin: false,
  autoSpinCount: 0,
  turboMode: false,
  scatterCount: 0,
  isBigWin: false,
  bigWinAmount: 0,
  showFreeSpinsIntro: false,
});

export const BET_OPTIONS = [0.20, 0.40, 0.60, 0.80, 1.00, 2.00, 5.00, 10.00, 20.00, 50.00];

export function isPlaying(): boolean {
  return gameState.phase !== 'idle' && gameState.phase !== 'loading';
}
