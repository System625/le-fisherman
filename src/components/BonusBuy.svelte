<script lang="ts">
  import { gameState } from '../game/state.svelte';

  let { onClose, onBuy }: { onClose: () => void; onBuy: (option: number) => void } = $props();

  const options = [
    {
      id: 0,
      name: 'Fishy Business',
      description: 'Guaranteed Free Spins trigger. Start with 10 Free Spins.',
      multiplier: 70,
      rtp: '96.3%',
      color: '#10b981',
      icon: '🎣',
    },
    {
      id: 1,
      name: 'Bonus Bounty',
      description: 'Enhanced Free Spins with boosted multipliers. Start with 15 Free Spins.',
      multiplier: 150,
      rtp: '96.3%',
      color: '#f59e0b',
      icon: '🏆',
      featured: true,
    },
    {
      id: 2,
      name: 'Max Catch',
      description: 'Maximum 20 Free Spins with premium multipliers and Golden Square start.',
      multiplier: 300,
      rtp: '96.3%',
      color: '#8b5cf6',
      icon: '💎',
    },
  ];

  function handleBuy(option: typeof options[0]) {
    const cost = gameState.bet * option.multiplier;
    if (gameState.balance >= cost) {
      onBuy(option.id);
    }
  }
</script>

<div class="overlay" onclick={onClose} onkeydown={(e) => e.key === 'Escape' && onClose()} role="dialog" aria-modal="true" tabindex="-1">
  <div class="modal" onclick={(e) => e.stopPropagation()} role="document">
    <div class="modal-header">
      <div class="header-icon">💰</div>
      <h2>Bonus Buy</h2>
      <p class="subtitle">Skip to the exciting part</p>
      <button class="close-btn" onclick={onClose}>✕</button>
    </div>

    <div class="options">
      {#each options as option}
        {@const cost = gameState.bet * option.multiplier}
        {@const canAfford = gameState.balance >= cost}
        <div class="option-card" class:featured={option.featured} style="--accent: {option.color}">
          {#if option.featured}
            <div class="featured-badge">BEST VALUE</div>
          {/if}
          <div class="option-icon">{option.icon}</div>
          <h3 class="option-name">{option.name}</h3>
          <p class="option-desc">{option.description}</p>
          <div class="option-cost">
            <span class="cost-label">Cost</span>
            <span class="cost-value">${cost.toFixed(2)}</span>
            <span class="cost-mult">{option.multiplier}× BET</span>
          </div>
          <div class="option-rtp">RTP {option.rtp}</div>
          <button
            class="buy-btn"
            onclick={() => handleBuy(option)}
            disabled={!canAfford}
          >
            {canAfford ? 'BUY NOW' : 'INSUFFICIENT BALANCE'}
          </button>
        </div>
      {/each}
    </div>

    <p class="disclaimer">
      Bonus Buy is available for players who are permitted to use this feature.
      This feature instantly triggers the bonus round at the specified cost.
    </p>
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.75);
    z-index: 200;
    display: flex;
    align-items: center;
    justify-content: center;
    backdrop-filter: blur(4px);
    animation: fadeIn 0.2s ease;
  }

  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  .modal {
    background: linear-gradient(160deg, #0d1f30 0%, #081420 100%);
    border: 1px solid #1a3a5c;
    border-radius: 20px;
    padding: 28px;
    max-width: 700px;
    width: 92vw;
    max-height: 85vh;
    overflow-y: auto;
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255,215,0,0.1);
    animation: slideUp 0.25s ease;
  }

  @keyframes slideUp {
    from { transform: translateY(24px); opacity: 0; }
    to { transform: translateY(0); opacity: 1; }
  }

  .modal-header {
    text-align: center;
    margin-bottom: 24px;
    position: relative;
  }

  .header-icon {
    font-size: 36px;
    margin-bottom: 8px;
  }

  h2 {
    color: #ffd700;
    font-size: 26px;
    font-weight: 900;
    letter-spacing: 2px;
    margin: 0 0 4px;
  }

  .subtitle {
    color: #4a6a8a;
    font-size: 13px;
    letter-spacing: 1px;
    margin: 0;
  }

  .close-btn {
    position: absolute;
    top: 0;
    right: 0;
    background: none;
    border: 1px solid #1a3a5c;
    border-radius: 8px;
    color: #4a6a8a;
    font-size: 16px;
    width: 32px;
    height: 32px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.15s;
  }

  .close-btn:hover {
    border-color: #4a6a8a;
    color: #e0e8f0;
  }

  .options {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    margin-bottom: 20px;
  }

  @media (max-width: 560px) {
    .options { grid-template-columns: 1fr; }
  }

  .option-card {
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 14px;
    padding: 18px 14px;
    text-align: center;
    position: relative;
    transition: border-color 0.2s, background 0.2s;
  }

  .option-card:hover {
    border-color: var(--accent);
    background: rgba(255, 255, 255, 0.05);
  }

  .option-card.featured {
    border-color: var(--accent);
    background: rgba(245, 158, 11, 0.07);
    box-shadow: 0 0 24px rgba(245, 158, 11, 0.15);
  }

  .featured-badge {
    position: absolute;
    top: -10px;
    left: 50%;
    transform: translateX(-50%);
    background: #f59e0b;
    color: #000;
    font-size: 9px;
    font-weight: 900;
    letter-spacing: 1.5px;
    padding: 3px 10px;
    border-radius: 20px;
    white-space: nowrap;
  }

  .option-icon {
    font-size: 32px;
    margin-bottom: 10px;
  }

  .option-name {
    color: var(--accent);
    font-size: 14px;
    font-weight: 800;
    letter-spacing: 1px;
    margin: 0 0 8px;
  }

  .option-desc {
    color: #4a6a8a;
    font-size: 11px;
    line-height: 1.5;
    margin: 0 0 14px;
  }

  .option-cost {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-bottom: 6px;
    gap: 2px;
  }

  .cost-label {
    font-size: 10px;
    color: #4a6a8a;
    letter-spacing: 1px;
    text-transform: uppercase;
  }

  .cost-value {
    font-size: 22px;
    font-weight: 900;
    color: #e0e8f0;
    font-family: 'Courier New', monospace;
  }

  .cost-mult {
    font-size: 11px;
    color: var(--accent);
    opacity: 0.8;
  }

  .option-rtp {
    font-size: 10px;
    color: #4a6a8a;
    margin-bottom: 14px;
  }

  .buy-btn {
    width: 100%;
    padding: 10px 0;
    background: var(--accent);
    border: none;
    border-radius: 8px;
    color: #000;
    font-size: 12px;
    font-weight: 900;
    letter-spacing: 1px;
    cursor: pointer;
    transition: filter 0.15s, transform 0.1s;
  }

  .buy-btn:hover:not(:disabled) {
    filter: brightness(1.15);
    transform: translateY(-1px);
  }

  .buy-btn:active:not(:disabled) {
    transform: translateY(0);
  }

  .buy-btn:disabled {
    background: #1a3a5c;
    color: #4a6a8a;
    cursor: not-allowed;
  }

  .disclaimer {
    font-size: 10px;
    color: #2a4a6a;
    text-align: center;
    line-height: 1.5;
  }
</style>
