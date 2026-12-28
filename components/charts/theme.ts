export const COLORS = {
  btc: '#DB6A00', gold: '#806000', tbill: '#008A70', eur: '#6B45B5',
  /** Idle dollars are the baseline: ink, always dashed. */
  idle: '#35524E',
  in: '#1F6FD1', out: '#C8412B', ink: '#12302C', quiet: '#55706B', line: '#D3E0DC', rest: '#B9CBC6',
} as const;

/** Both groups hold bitcoin, so both wear its orange, light and dark. */
export const HOLDER_COLORS = { etf: '#DB6A00', companies: '#7A3300' } as const;
