<script lang="ts">
  let { spins, onClose }: { spins: number; onClose: () => void } = $props();

  let visible = $state(false);
  $effect(() => {
    requestAnimationFrame(() => (visible = true));
  });
</script>

<div class="overlay" onclick={onClose} onkeydown={(e) => e.key === 'Escape' && onClose()} role="dialog" aria-modal="true" tabindex="-1">
  <div class="modal" class:visible>
    <div class="icon">🎣</div>
    <div class="sub">BONUS ROUND</div>
    <h2>FREE SPINS!</h2>
    <div class="spins-count">{spins}</div>
    <div class="spins-label">FREE SPINS AWARDED</div>
    <p class="desc">
      All wins during Free Spins are enhanced.<br />
      Golden Squares stay active throughout the bonus!
    </p>
    <button class="start-btn" onclick={onClose}>START SPINNING!</button>
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 250;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.8);
    backdrop-filter: blur(6px);
  }

  .modal {
    background: linear-gradient(160deg, #0d2a1e 0%, #081510 100%);
    border: 2px solid #10b981;
    border-radius: 24px;
    padding: 40px 48px;
    text-align: center;
    box-shadow: 0 0 60px rgba(16, 185, 129, 0.3), 0 24px 80px rgba(0, 0, 0, 0.8);
    transform: scale(0.7) translateY(40px);
    opacity: 0;
    transition: transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s ease;
    max-width: 420px;
    width: 90vw;
  }

  .modal.visible {
    transform: scale(1) translateY(0);
    opacity: 1;
  }

  .icon {
    font-size: 52px;
    margin-bottom: 8px;
    animation: wobble 1.2s ease-in-out infinite;
  }

  @keyframes wobble {
    0%, 100% { transform: rotate(-8deg); }
    50% { transform: rotate(8deg); }
  }

  .sub {
    font-size: 11px;
    letter-spacing: 4px;
    color: #10b981;
    font-weight: 700;
    margin-bottom: 4px;
  }

  h2 {
    font-size: 36px;
    font-weight: 900;
    color: #ffd700;
    letter-spacing: 3px;
    margin: 0 0 16px;
    text-shadow: 0 0 20px rgba(255, 215, 0, 0.6);
    font-family: Georgia, serif;
  }

  .spins-count {
    font-size: 80px;
    font-weight: 900;
    color: #10b981;
    line-height: 1;
    text-shadow: 0 0 30px rgba(16, 185, 129, 0.7);
    font-family: 'Courier New', monospace;
  }

  .spins-label {
    font-size: 12px;
    letter-spacing: 3px;
    color: #10b981;
    margin-bottom: 20px;
    opacity: 0.8;
  }

  .desc {
    color: #4a8a6a;
    font-size: 13px;
    line-height: 1.6;
    margin: 0 0 28px;
  }

  .start-btn {
    background: linear-gradient(135deg, #10b981, #059669);
    border: none;
    border-radius: 12px;
    color: #fff;
    font-size: 16px;
    font-weight: 900;
    letter-spacing: 2px;
    padding: 14px 40px;
    cursor: pointer;
    transition: filter 0.15s, transform 0.1s;
    box-shadow: 0 4px 20px rgba(16, 185, 129, 0.4);
  }

  .start-btn:hover {
    filter: brightness(1.15);
    transform: translateY(-2px);
  }

  .start-btn:active {
    transform: translateY(0);
  }
</style>
