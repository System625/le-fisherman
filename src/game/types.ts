import type { SymbolType } from './symbols';

export const COLS = 6;
export const ROWS = 6;

// board[col][row], col 0=left, row 0=top
export type Board = (SymbolType | null)[][];

export interface Position {
  col: number;
  row: number;
}

export interface Cluster {
  symbol: SymbolType;
  positions: Position[];
  size: number;
  multiplier: number;
  winAmount: number;
}

export type GamePhase =
  | 'loading'
  | 'idle'
  | 'spinning'
  | 'evaluating'
  | 'showingWin'
  | 'cascading'
  | 'freeSpins'
  | 'bonusBuy';

export interface SpinResult {
  board: Board;
  clusters: Cluster[];
  totalWin: number;
  scatterCount: number;
  triggersFreeSpins: boolean;
}

export interface CascadeResult {
  board: Board;
  removedPositions: Position[];
  newSymbolsPerCol: (SymbolType | null)[][];
}
