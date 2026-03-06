<script lang="ts">
  let { amount, onClose }: { amount: number; onClose: () => void } = $props();

  // Animate the counter up
  let displayed = $state(0);
  let tier = $derived(
    amount >= 100 ? 'mega' : amount >= 50 ? 'super' : amount >= 20 ? 'big' : 'win'
  );

  const labels: Record<string, string> = {
    mega: 'MEGA WIN!',
    super: 'SUPER WIN!',
    big: 'BIG WIN!',
    win: 'WIN!',
  };

  $effect(() => {
    let start = 0;
    const duration = Math.min(2500, 1000 + amount * 20);
    const startTime = performance.now();

    function step(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out
      const eased = 1 - Math.pow(1 - progress, 3);
      displayed = amount * eased;
      if (progress < 1) requestAnimationFrame(step);
      else displayed = amount;
    }

    requestAnimationFrame(step);

    // Auto-close after 4s
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  });
</script>

<div class="overlay" onclick={onClose} onkeydown={(e) => e.key === 'Escape' && onClose()} role="dialog" aria-modal="true" tabindex="-1">
  <div class="celebration" class:mega={tier === 'mega'} class:super-win={tier === 'super'} class:big={tier === 'big'}>

    <!-- Coin rain particles (CSS only) -->
    <div class="coins">
      {#each Array(18) as _, i}
        <div class="coin" style="--delay: {(i * 0.18).toFixed(2)}s; --x: {(Math.random() * 100).toFixed(1)}%; --duration: {(1.2 + Math.random() * 1.4).toFixed(2)}s">💰</div>
      {/each}
    </div>

    <div class="content">
      <div class="win-label">{labels[tier]}</div>
      <div class="win-amount">${displayed.toFixed(2)}</div>
      <div class="click-hint">Tap anywhere to continue</div>
    </div>
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 300;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(2px);
    cursor: pointer;
  }

  .celebration {
    position: relative;
    text-align: center;
    animation: popIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    overflow: hidden;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  @keyframes popIn {
    from { transform: scale(0.4); opacity: 0; }
    to { transform: scale(1); opacity: 1; }
  }

  .content {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  .win-label {
    font-size: clamp(32px, 7vw, 72px);
    font-weight: 900;
    font-family: Georgia, serif;
    color: #ffd700;
    letter-spacing: 4px;
    text-shadow:
      0 0 20px rgba(255, 215, 0, 0.8),
      0 0 60px rgba(255, 215, 0, 0.4),
      0 4px 12px rgba(0, 0, 0, 0.8);
    animation: pulse 0.6s ease-in-out infinite alternate;
  }

  .mega .win-label { color: #ff6060; text-shadow: 0 0 30px rgba(255,96,96,0.9), 0 0 80px rgba(255,96,96,0.5); }
  .super-win .win-label { color: #c084fc; text-shadow: 0 0 30px rgba(192,132,252,0.9), 0 0 80px rgba(192,132,252,0.5); }
  .big .win-label { color: #fb923c; text-shadow: 0 0 30px rgba(251,146,60,0.9), 0 0 80px rgba(251,146,60,0.5); }

  @keyframes pulse {
    from { transform: scale(1); }
    to { transform: scale(1.05); }
  }

  .win-amount {
    font-size: clamp(40px, 9vw, 96px);
    font-weight: 900;
    font-family: 'Courier New', monospace;
    color: #ffffff;
    text-shadow:
      0 0 30px rgba(255, 255, 255, 0.6),
      0 4px 20px rgba(0, 0, 0, 0.9);
    animation: countUp 0.1s ease;
  }

  .click-hint {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.4);
    letter-spacing: 2px;
    text-transform: uppercase;
    animation: blink 1.4s ease-in-out infinite;
  }

  @keyframes blink {
    0%, 100% { opacity: 0.4; }
    50% { opacity: 0.9; }
  }

  /* Coin rain */
  .coins {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 1;
    overflow: hidden;
  }

  .coin {
    position: absolute;
    top: -40px;
    left: var(--x);
    font-size: 22px;
    animation: fall var(--duration) var(--delay) ease-in infinite;
    opacity: 0;
  }

  @keyframes fall {
    0%   { transform: translateY(0) rotate(0deg); opacity: 1; }
    80%  { opacity: 1; }
    100% { transform: translateY(110vh) rotate(720deg); opacity: 0; }
  }
</style>
