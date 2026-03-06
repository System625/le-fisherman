<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { GameEngine } from '../game/GameEngine';
  import { gameState } from '../game/state.svelte';
  import { generateBoard, detectClusters, cascade, countScatters } from '../game/logic';
  import BottomUI from './BottomUI.svelte';
  import BonusBuy from './BonusBuy.svelte';
  import WinCelebration from './WinCelebration.svelte';
  import FreeSpinsIntro from './FreeSpinsIntro.svelte';

  let canvasContainer: HTMLDivElement;
  let engine: GameEngine;

  // UI state
  let showBonusBuy = $state(false);
  let showWinCelebration = $state(false);
  let showFreeSpinsIntro = $state(false);
  let celebrationAmount = $state(0);
  let isLoaded = $state(false);
  let loadProgress = $state(0);

  // Auto spin interval
  let autoSpinTimer: ReturnType<typeof setTimeout> | null = null;

  onMount(async () => {
    engine = new GameEngine();

    // Simulate loading progress
    const progressInterval = setInterval(() => {
      loadProgress = Math.min(loadProgress + Math.random() * 25, 90);
    }, 200);

    engine.onLoadProgress = (p) => {
      loadProgress = Math.max(loadProgress, p * 100);
    };

    engine.onReady = () => {
      clearInterval(progressInterval);
      engine.forceResize();
      loadProgress = 100;
      setTimeout(() => {
        isLoaded = true;
        gameState.phase = 'idle';
        const board = generateBoard();
        engine.setBoard(board);
        currentBoard = board;
      }, 300);
    };

    await engine.init(canvasContainer);
  });

  onDestroy(() => {
    engine?.destroy();
    if (autoSpinTimer) clearTimeout(autoSpinTimer);
  });

  let currentBoard = generateBoard();

  // ─── Core game loop ────────────────────────────────────────────────────────
  async function spin() {
    if (gameState.phase !== 'idle' && gameState.phase !== 'freeSpins') return;

    const isFree = gameState.phase === 'freeSpins';

    // Deduct bet (not in free spins)
    if (!isFree) {
      if (gameState.balance < gameState.bet) return;
      gameState.balance -= gameState.bet;
    }

    gameState.phase = 'spinning';
    gameState.lastWin = 0;
    let roundWin = 0;

    console.log('[SPIN] Starting spin, bet:', gameState.bet);

    // Generate new board
    const newBoard = generateBoard();

    console.log('[SPIN] Animating spin...');
    await engine.animateSpin(newBoard, gameState.turboMode);
    console.log('[SPIN] Spin animation done');
    currentBoard = newBoard;

    // Check scatters first (before cascade loop)
    const initialScatters = countScatters(currentBoard);

    // ─── Cascade loop (max 15 cascades as safety net) ─────────────────────
    const MAX_CASCADES = 15;
    let cascadeCount = 0;
    while (cascadeCount < MAX_CASCADES) {
      gameState.phase = 'evaluating';
      const clusters = detectClusters(currentBoard, gameState.bet);
      console.log(`[CASCADE ${cascadeCount}] clusters found:`, clusters.length);

      if (clusters.length === 0) break;

      const winThisRound = clusters.reduce((sum, c) => sum + c.winAmount, 0);
      roundWin += winThisRound;
      gameState.totalWin += winThisRound;
      gameState.lastWin = roundWin;
      console.log(`[CASCADE ${cascadeCount}] win: $${winThisRound.toFixed(2)}, animating clusters...`);

      gameState.phase = 'showingWin';
      await engine.animateWinClusters(clusters, winThisRound, gameState.turboMode);
      console.log(`[CASCADE ${cascadeCount}] win animation done, exploding...`);

      const { board: cascadedBoard, removedPositions, newSymbolsPerCol } = cascade(currentBoard, clusters);
      await engine.animateExplode(removedPositions, gameState.turboMode);
      console.log(`[CASCADE ${cascadeCount}] explode done, cascading...`);

      gameState.phase = 'cascading';
      await engine.animateCascade(cascadedBoard, removedPositions, newSymbolsPerCol, gameState.turboMode);
      console.log(`[CASCADE ${cascadeCount}] cascade done`);
      currentBoard = cascadedBoard;

      cascadeCount++;
    }

    console.log('[SPIN] All cascades done, total win:', roundWin);
    engine.snapAllToBoard(currentBoard);

    // Add winnings to balance
    if (roundWin > 0) {
      gameState.balance += roundWin;

      // Show big win overlay for wins >= 20x bet
      if (roundWin >= gameState.bet * 20) {
        celebrationAmount = roundWin;
        showWinCelebration = true;
      }
    }

    // Check for free spins trigger (3+ scatters on initial reveal)
    if (initialScatters >= 3 && !isFree) {
      const freeSpins = initialScatters === 3 ? 10 : initialScatters === 4 ? 15 : 20;
      gameState.freeSpinsTotal = freeSpins;
      gameState.freeSpinsRemaining = freeSpins;
      gameState.phase = 'freeSpins';
      showFreeSpinsIntro = true;
      return; // wait for intro close
    }

    // Free spins countdown
    if (isFree) {
      gameState.freeSpinsRemaining--;
      if (gameState.freeSpinsRemaining <= 0) {
        gameState.phase = 'idle';
        gameState.freeSpinsRemaining = 0;
        return;
      }
      // Reset phase so the next spin guard passes
      gameState.phase = 'freeSpins';
      setTimeout(() => spin(), gameState.turboMode ? 400 : 800);
      return;
    }

    gameState.phase = 'idle';

    // Auto spin continuation
    if (gameState.isAutoSpin) {
      if (gameState.autoSpinCount > 0) {
        gameState.autoSpinCount--;
        if (gameState.autoSpinCount === 0) {
          gameState.isAutoSpin = false;
          return;
        }
      }
      autoSpinTimer = setTimeout(() => spin(), gameState.turboMode ? 400 : 700);
    }
  }

  // ─── UI Handlers ──────────────────────────────────────────────────────────
  function handleSpin() {
    if (gameState.isAutoSpin) {
      // Stop auto spin
      gameState.isAutoSpin = false;
      gameState.autoSpinCount = 0;
      if (autoSpinTimer) clearTimeout(autoSpinTimer);
      return;
    }
    spin();
  }

  function handleAutoSpin() {
    if (gameState.isAutoSpin) {
      gameState.isAutoSpin = false;
      gameState.autoSpinCount = 0;
      if (autoSpinTimer) clearTimeout(autoSpinTimer);
      return;
    }
    gameState.isAutoSpin = true;
    gameState.autoSpinCount = -1; // -1 = infinite
    if (gameState.phase === 'idle') spin();
  }

  function handleTurboToggle() {
    gameState.turboMode = !gameState.turboMode;
  }

  function handleBonusBuy() {
    if (gameState.phase !== 'idle') return;
    showBonusBuy = true;
  }

  function handleBonusBuyClose() {
    showBonusBuy = false;
  }

  async function handleBonusBuyPurchase(optionId: number) {
    showBonusBuy = false;
    const multipliers = [70, 150, 300];
    const spinCounts = [10, 15, 20];
    const cost = gameState.bet * multipliers[optionId];
    gameState.balance -= cost;
    const freeSpins = spinCounts[optionId];
    gameState.freeSpinsTotal = freeSpins;
    gameState.freeSpinsRemaining = freeSpins;
    gameState.phase = 'freeSpins';
    showFreeSpinsIntro = true;
  }

  function handleFreeSpinsIntroClose() {
    showFreeSpinsIntro = false;
    // Start free spins
    setTimeout(() => spin(), 400);
  }

  function handleWinCelebrationClose() {
    showWinCelebration = false;
  }
</script>

<div class="game-root">
  <!-- PIXI canvas container -->
  <div class="canvas-wrap" bind:this={canvasContainer}></div>

  <!-- Loading screen -->
  {#if !isLoaded}
    <div class="loading-screen">
      <div class="loading-content">
        <div class="loading-logo">LE FISHERMAN</div>
        <div class="loading-sub">HACKSAW GAMING</div>
        <div class="loading-bar-wrap">
          <div class="loading-bar" style="width: {loadProgress}%"></div>
        </div>
        <div class="loading-pct">{Math.floor(loadProgress)}%</div>
      </div>
    </div>
  {/if}

  <!-- Free spins counter (shown during free spins) -->
  {#if gameState.phase === 'freeSpins' && !showFreeSpinsIntro}
    <div class="freespins-badge">
      <span class="fs-label">FREE SPINS</span>
      <span class="fs-count">{gameState.freeSpinsRemaining}</span>
      <span class="fs-total">/ {gameState.freeSpinsTotal}</span>
    </div>
  {/if}

  <!-- Bottom UI -->
  {#if isLoaded}
    <BottomUI
      onSpin={handleSpin}
      onBetChange={() => {}}
      onAutoSpin={handleAutoSpin}
      onBonusBuy={handleBonusBuy}
      onTurboToggle={handleTurboToggle}
    />
  {/if}

  <!-- Modals -->
  {#if showBonusBuy}
    <BonusBuy onClose={handleBonusBuyClose} onBuy={handleBonusBuyPurchase} />
  {/if}

  {#if showWinCelebration}
    <WinCelebration amount={celebrationAmount} onClose={handleWinCelebrationClose} />
  {/if}

  {#if showFreeSpinsIntro}
    <FreeSpinsIntro spins={gameState.freeSpinsTotal} onClose={handleFreeSpinsIntroClose} />
  {/if}
</div>

<style>
  .game-root {
    width: 100vw;
    height: 100vh;
    position: relative;
    overflow: hidden;
  }

  .canvas-wrap {
    position: absolute;
    inset: 0;
    bottom: 80px; /* leave room for UI bar (desktop) */
  }

  @media (max-width: 500px) {
    .canvas-wrap {
      bottom: 70px;
    }
  }

  /* Loading screen */
  .loading-screen {
    position: absolute;
    inset: 0;
    background: linear-gradient(160deg, #0a1628 0%, #050d18 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 500;
  }

  .loading-content {
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .loading-logo {
    font-size: clamp(28px, 5vw, 52px);
    font-weight: 900;
    font-family: Georgia, serif;
    color: #ffd700;
    letter-spacing: 5px;
    text-shadow: 0 0 20px rgba(255, 215, 0, 0.5);
    margin-bottom: 4px;
  }

  .loading-sub {
    font-size: 13px;
    letter-spacing: 4px;
    color: #4a6a8a;
    margin-bottom: 24px;
    font-weight: 600;
  }

  .loading-bar-wrap {
    width: 260px;
    height: 6px;
    background: #0d1f2e;
    border-radius: 3px;
    overflow: hidden;
    border: 1px solid #1a3a5c;
  }

  .loading-bar {
    height: 100%;
    background: linear-gradient(90deg, #10b981, #ffd700);
    border-radius: 3px;
    transition: width 0.2s ease;
    box-shadow: 0 0 8px rgba(16, 185, 129, 0.6);
  }

  .loading-pct {
    font-size: 13px;
    color: #4a6a8a;
    font-family: 'Courier New', monospace;
  }

  /* Free spins badge */
  .freespins-badge {
    position: absolute;
    top: 12px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(16, 185, 129, 0.15);
    border: 1px solid #10b981;
    border-radius: 24px;
    padding: 6px 20px;
    display: flex;
    align-items: center;
    gap: 8px;
    z-index: 100;
    backdrop-filter: blur(4px);
  }

  .fs-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 2px;
    color: #10b981;
    text-transform: uppercase;
  }

  .fs-count {
    font-size: 20px;
    font-weight: 900;
    color: #10b981;
    font-family: 'Courier New', monospace;
    text-shadow: 0 0 10px rgba(16, 185, 129, 0.6);
  }

  .fs-total {
    font-size: 13px;
    color: rgba(16, 185, 129, 0.5);
    font-family: 'Courier New', monospace;
  }
</style>
