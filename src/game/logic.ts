import { randomSymbol, getPayMultiplier } from './symbols';
import type { SymbolType } from './symbols';
import { COLS, ROWS } from './types';
import type { Board, Position, Cluster, CascadeResult } from './types';

export function generateBoard(): Board {
  return Array.from({ length: COLS }, () =>
    Array.from({ length: ROWS }, () => randomSymbol())
  );
}

// BFS flood-fill cluster detection. Wilds (CLAM) extend clusters.
export function detectClusters(board: Board, bet: number): Cluster[] {
  const visited: boolean[][] = Array.from({ length: COLS }, () =>
    Array(ROWS).fill(false)
  );
  const clusters: Cluster[] = [];

  for (let col = 0; col < COLS; col++) {
    for (let row = 0; row < ROWS; row++) {
      const sym = board[col][row];
      if (!sym || sym === 'CLAM' || sym === 'SCATTER' || visited[col][row]) continue;

      // BFS: collect all connected cells of same symbol (+ wilds)
      const queue: Position[] = [{ col, row }];
      const found: Position[] = [];
      visited[col][row] = true;

      while (queue.length > 0) {
        const pos = queue.shift()!;
        found.push(pos);

        const neighbors: Position[] = [
          { col: pos.col - 1, row: pos.row },
          { col: pos.col + 1, row: pos.row },
          { col: pos.col, row: pos.row - 1 },
          { col: pos.col, row: pos.row + 1 },
        ];

        for (const n of neighbors) {
          if (n.col < 0 || n.col >= COLS || n.row < 0 || n.row >= ROWS) continue;
          if (visited[n.col][n.row]) continue;
          const nSym = board[n.col][n.row];
          if (nSym === sym || nSym === 'CLAM') {
            visited[n.col][n.row] = true;
            queue.push(n);
          }
        }
      }

      if (found.length >= 5) {
        const multiplier = getPayMultiplier(sym, found.length);
        clusters.push({
          symbol: sym,
          positions: found,
          size: found.length,
          multiplier,
          winAmount: multiplier * bet,
        });
      }
    }
  }

  return clusters;
}

export function countScatters(board: Board): number {
  let n = 0;
  for (let col = 0; col < COLS; col++)
    for (let row = 0; row < ROWS; row++)
      if (board[col][row] === 'SCATTER') n++;
  return n;
}

// Remove winning positions, apply gravity, fill with new symbols from top
export function cascade(board: Board, clusters: Cluster[]): CascadeResult {
  // Mark which positions to remove
  const remove: boolean[][] = Array.from({ length: COLS }, () =>
    Array(ROWS).fill(false)
  );
  const removedPositions: Position[] = [];

  for (const cluster of clusters) {
    for (const pos of cluster.positions) {
      if (!remove[pos.col][pos.row]) {
        remove[pos.col][pos.row] = true;
        removedPositions.push(pos);
      }
    }
  }

  // Per-column: keep non-removed symbols (bottom stays, top fills)
  const newBoard: Board = Array.from({ length: COLS }, () => Array(ROWS).fill(null));
  const newSymbolsPerCol: (SymbolType | null)[][] = Array.from({ length: COLS }, () => []);

  for (let col = 0; col < COLS; col++) {
    // Collect surviving symbols top→bottom order
    const survivors: SymbolType[] = [];
    for (let row = 0; row < ROWS; row++) {
      const sym = board[col][row];
      if (sym && !remove[col][row]) survivors.push(sym);
    }

    const missing = ROWS - survivors.length;
    const fresh: SymbolType[] = Array.from({ length: missing }, () => randomSymbol());

    // new board: fresh symbols at top, survivors below
    const col_symbols = [...fresh, ...survivors];
    for (let row = 0; row < ROWS; row++) {
      newBoard[col][row] = col_symbols[row];
    }

    newSymbolsPerCol[col] = fresh;
  }

  return { board: newBoard, removedPositions, newSymbolsPerCol };
}
