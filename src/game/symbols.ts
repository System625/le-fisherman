export const SYMBOL_TYPES = [
  '10', 'J', 'Q', 'K', 'A',
  'HAT', 'LURE', 'BAIT', 'ANCHOR',
  'MARLIN', 'CLAM', 'SCATTER',
] as const;

export type SymbolType = (typeof SYMBOL_TYPES)[number];

export interface SymbolConfig {
  color: number;
  borderColor: number;
  textColor: number;
  label: string;
  tier: number;
  weight: number;
  emoji: string;
}

export const SYMBOL_CONFIG: Record<SymbolType, SymbolConfig> = {
  '10':     { color: 0x1e2d3d, borderColor: 0x4a6080, textColor: 0xa0b4c8, label: '10',      tier: 0, weight: 14, emoji: '🔟' },
  'J':      { color: 0x1e2d3d, borderColor: 0x4a6080, textColor: 0xa0b4c8, label: 'J',        tier: 0, weight: 14, emoji: 'J' },
  'Q':      { color: 0x1e2d3d, borderColor: 0x5a6880, textColor: 0xb0c4d8, label: 'Q',        tier: 0, weight: 13, emoji: 'Q' },
  'K':      { color: 0x1e2d3d, borderColor: 0x5a6880, textColor: 0xb0c4d8, label: 'K',        tier: 0, weight: 13, emoji: 'K' },
  'A':      { color: 0x1e2d3d, borderColor: 0x6a7890, textColor: 0xc0d4e8, label: 'A',        tier: 0, weight: 12, emoji: 'A' },
  'HAT':    { color: 0x2d1a00, borderColor: 0xf59e0b, textColor: 0xfde68a, label: 'Hat',      tier: 1, weight: 9,  emoji: '🎩' },
  'LURE':   { color: 0x2d1a00, borderColor: 0xfbbf24, textColor: 0xfef3c7, label: 'Lure',     tier: 1, weight: 9,  emoji: '🪝' },
  'BAIT':   { color: 0x2d0000, borderColor: 0xef4444, textColor: 0xfecaca, label: 'Bait',     tier: 2, weight: 6,  emoji: '🐛' },
  'ANCHOR': { color: 0x2d0000, borderColor: 0xdc2626, textColor: 0xfca5a5, label: 'Anchor',   tier: 2, weight: 6,  emoji: '⚓' },
  'MARLIN': { color: 0x1a0a2e, borderColor: 0x8b5cf6, textColor: 0xddd6fe, label: 'Marlin',   tier: 3, weight: 3,  emoji: '🐟' },
  'CLAM':   { color: 0x2d0a1e, borderColor: 0xec4899, textColor: 0xfce7f3, label: 'WILD',     tier: 4, weight: 2,  emoji: '🐚' },
  'SCATTER':{ color: 0x002d1a, borderColor: 0x10b981, textColor: 0xd1fae5, label: 'SCATTER',  tier: 5, weight: 2,  emoji: '⭐' },
};

// Paytable: multiplier of bet for cluster sizes 5,6,7,8+,10+,12+
export const PAYTABLE: Partial<Record<SymbolType, [number, number, number, number, number, number]>> = {
  '10':    [0.10, 0.20, 0.30, 0.50, 2.00, 10.00],
  'J':     [0.10, 0.20, 0.30, 0.50, 2.00, 10.00],
  'Q':     [0.10, 0.20, 0.30, 0.50, 2.00, 10.00],
  'K':     [0.10, 0.20, 0.30, 0.50, 2.00, 10.00],
  'A':     [0.10, 0.20, 0.30, 0.50, 2.00, 10.00],
  'HAT':   [0.30, 0.50, 0.70, 1.00, 5.00, 25.00],
  'LURE':  [0.30, 0.50, 0.70, 1.00, 5.00, 25.00],
  'BAIT':  [0.50, 1.00, 1.50, 2.50, 10.00, 50.00],
  'ANCHOR':[0.50, 1.00, 1.50, 2.50, 10.00, 50.00],
  'MARLIN':[1.00, 1.50, 2.00, 5.00, 20.00, 100.00],
};

export function getPayMultiplier(symbol: SymbolType, count: number): number {
  const pay = PAYTABLE[symbol];
  if (!pay) return 0;
  if (count >= 12) return pay[5];
  if (count >= 10) return pay[4];
  if (count >= 8)  return pay[3];
  if (count >= 7)  return pay[2];
  if (count >= 6)  return pay[1];
  if (count >= 5)  return pay[0];
  return 0;
}

export const WEIGHTED_POOL: SymbolType[] = SYMBOL_TYPES.flatMap(
  (s) => Array(SYMBOL_CONFIG[s].weight).fill(s)
);

export function randomSymbol(): SymbolType {
  return WEIGHTED_POOL[Math.floor(Math.random() * WEIGHTED_POOL.length)];
}
