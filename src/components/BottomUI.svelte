<script lang="ts">
  import { gameState, BET_OPTIONS, isPlaying } from '../game/state.svelte';

  let {
    onSpin,
    onBetChange,
    onAutoSpin,
    onBonusBuy,
    onTurboToggle,
  }: {
    onSpin: () => void;
    onBetChange: (bet: number) => void;
    onAutoSpin: () => void;
    onBonusBuy: () => void;
    onTurboToggle: () => void;
  } = $props();

  let betIndex = $state(BET_OPTIONS.indexOf(gameState.bet));

  function decreaseBet() {
    if (betIndex > 0) {
      betIndex--;
      gameState.bet = BET_OPTIONS[betIndex];
      onBetChange(gameState.bet);
    }
  }

  function increaseBet() {
    if (betIndex < BET_OPTIONS.length - 1) {
      betIndex++;
      gameState.bet = BET_OPTIONS[betIndex];
      onBetChange(gameState.bet);
    }
  }

  function handleSpin() {
    if (!isPlaying()) onSpin();
  }

  const playing = $derived(isPlaying());
</script>

<div class="ui-bar">
  <!-- Balance -->
  <div class="ui-section balance-section">
    <span class="ui-label">BALANCE</span>
    <span class="ui-value">${gameState.balance.toFixed(2)}</span>
  </div>

  <!-- Bet controls -->
  <div class="ui-section bet-section">
    <span class="ui-label">BET</span>
    <div class="bet-controls">
      <button class="bet-btn" onclick={decreaseBet} disabled={playing || betIndex === 0}>−</button>
      <span class="bet-value">${gameState.bet.toFixed(2)}</span>
      <button class="bet-btn" onclick={increaseBet} disabled={playing || betIndex === BET_OPTIONS.length - 1}>+</button>
    </div>
  </div>

  <!-- Spin button -->
  <div class="ui-section spin-section">
    <button
      class="spin-btn"
      class:spinning={playing}
      onclick={handleSpin}
      disabled={playing && !gameState.isAutoSpin}
    >
      {#if gameState.isAutoSpin}
        <span class="spin-icon stop-icon">⏹</span>
        <span class="spin-label">STOP</span>
      {:else if playing}
        <span class="spin-icon spinning-icon">⟳</span>
      {:else}
        <span class="spin-icon">▶</span>
        <span class="spin-label">SPIN</span>
      {/if}
    </button>
  </div>

  <!-- Win display -->
  <div class="ui-section win-section">
    <span class="ui-label">WIN</span>
    <span class="ui-value win-value" class:has-win={gameState.lastWin > 0}>
      ${gameState.lastWin.toFixed(2)}
    </span>
  </div>

  <!-- Extra controls -->
  <div class="ui-section extras-section">
    <!-- Turbo -->
    <button
      class="icon-btn"
      class:active={gameState.turboMode}
      onclick={onTurboToggle}
      title="Turbo Mode"
    >
      ⚡
    </button>
    <!-- Auto spin -->
    <button
      class="icon-btn"
      class:active={gameState.isAutoSpin}
      onclick={onAutoSpin}
      disabled={playing && !gameState.isAutoSpin}
      title="Auto Spin"
    >
      ↻
    </button>
    <!-- Bonus buy -->
    <button
      class="icon-btn bonus-btn"
      onclick={onBonusBuy}
      disabled={playing}
      title="Bonus Buy"
    >
      💰
    </button>
  </div>
</div>

<style>
  .ui-bar {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    height: 80px;
    background: linear-gradient(180deg, #0d1f2e 0%, #081420 100%);
    border-top: 2px solid #1a3a5c;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0;
    padding: 0 16px;
    z-index: 100;
    box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.6);
  }

  .ui-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 0 20px;
    border-right: 1px solid rgba(255, 255, 255, 0.06);
    height: 100%;
  }

  .ui-section:last-child {
    border-right: none;
  }

  .spin-section {
    border-right: none;
    border-left: none;
    padding: 0 28px;
  }

  .ui-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 2px;
    color: #4a6a8a;
    margin-bottom: 4px;
    text-transform: uppercase;
  }

  .ui-value {
    font-size: 18px;
    font-weight: 700;
    color: #e0e8f0;
    font-family: 'Courier New', monospace;
    letter-spacing: 1px;
  }

  .win-value {
    color: #6a8a6a;
    transition: color 0.3s;
  }
  .win-value.has-win {
    color: #ffd700;
    text-shadow: 0 0 10px rgba(255, 215, 0, 0.6);
  }

  /* Bet controls */
  .bet-controls {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .bet-btn {
    width: 28px;
    height: 28px;
    background: #1a3a5c;
    border: 1px solid #2a5a8c;
    border-radius: 6px;
    color: #a0c0e0;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    padding: 0;
    transition: background 0.15s, transform 0.1s;
  }

  .bet-btn:hover:not(:disabled) {
    background: #2a5a8c;
    color: #ffffff;
  }

  .bet-btn:active:not(:disabled) {
    transform: scale(0.92);
  }

  .bet-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .bet-value {
    font-size: 16px;
    font-weight: 700;
    color: #e0e8f0;
    font-family: 'Courier New', monospace;
    min-width: 52px;
    text-align: center;
  }

  /* Spin button */
  .spin-btn {
    width: 70px;
    height: 70px;
    border-radius: 50%;
    border: 3px solid #c8860a;
    background: radial-gradient(circle at 40% 35%, #f0c040, #c8860a 60%, #8b5a00 100%);
    color: #fff;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    transition: transform 0.1s, box-shadow 0.15s, filter 0.15s;
    box-shadow: 0 0 20px rgba(200, 134, 10, 0.5), 0 4px 12px rgba(0, 0, 0, 0.5);
    position: relative;
  }

  .spin-btn::before {
    content: '';
    position: absolute;
    top: 4px;
    left: 8px;
    width: 50%;
    height: 35%;
    background: rgba(255, 255, 255, 0.25);
    border-radius: 50%;
    transform: rotate(-30deg);
  }

  .spin-btn:hover:not(:disabled) {
    transform: scale(1.06);
    box-shadow: 0 0 30px rgba(200, 134, 10, 0.7), 0 6px 16px rgba(0, 0, 0, 0.5);
    filter: brightness(1.1);
  }

  .spin-btn:active:not(:disabled) {
    transform: scale(0.95);
    box-shadow: 0 0 12px rgba(200, 134, 10, 0.4);
  }

  .spin-btn.spinning {
    background: radial-gradient(circle at 40% 35%, #4a8af0, #2a5ab0 60%, #1a3a80 100%);
    border-color: #4a8af0;
    box-shadow: 0 0 20px rgba(74, 138, 240, 0.5), 0 4px 12px rgba(0, 0, 0, 0.5);
    cursor: not-allowed;
  }

  .spin-btn:disabled {
    cursor: not-allowed;
  }

  .spin-icon {
    font-size: 22px;
    line-height: 1;
  }

  .spin-label {
    font-size: 9px;
    font-weight: 900;
    letter-spacing: 1px;
  }

  .spinning-icon {
    display: inline-block;
    animation: rotate 0.8s linear infinite;
  }

  @keyframes rotate {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }

  /* Extra icon buttons */
  .extras-section {
    flex-direction: row;
    gap: 8px;
    padding: 0 16px;
  }

  .icon-btn {
    width: 38px;
    height: 38px;
    background: #0d1f30;
    border: 1px solid #1a3a5c;
    border-radius: 8px;
    color: #4a6a8a;
    font-size: 16px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.15s;
  }

  .icon-btn:hover:not(:disabled) {
    background: #1a3a5c;
    color: #a0c8e8;
    border-color: #2a5a8c;
  }

  .icon-btn.active {
    background: #1a3a5c;
    border-color: #4a8af0;
    color: #80c0ff;
    box-shadow: 0 0 8px rgba(74, 138, 240, 0.4);
  }

  .icon-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .bonus-btn:not(:disabled):hover {
    border-color: #ffd700;
    color: #ffd700;
    box-shadow: 0 0 8px rgba(255, 215, 0, 0.3);
  }

  .balance-section { min-width: 120px; }
  .win-section     { min-width: 100px; }

  @media (max-width: 500px) {
    .ui-bar { padding: 0 6px; gap: 0; height: 70px; }
    .ui-section { padding: 0 8px; }
    .balance-section { display: none; }
    .win-section { min-width: 72px; }
    .bet-value { min-width: 40px; font-size: 14px; }
    .ui-value { font-size: 14px; }
    .spin-btn { width: 54px; height: 54px; }
    .extras-section { gap: 4px; padding: 0 4px; }
    .icon-btn { width: 30px; height: 30px; font-size: 13px; }
    .ui-label { font-size: 9px; }
  }

  @media (max-width: 380px) {
    .ui-bar { padding: 0 4px; }
    .extras-section { gap: 2px; padding: 0 2px; }
    .icon-btn { width: 26px; height: 26px; font-size: 12px; }
    .spin-section { padding: 0 8px; }
    .bet-controls { gap: 6px; }
    .bet-btn { width: 24px; height: 24px; font-size: 15px; }
  }
</style>
