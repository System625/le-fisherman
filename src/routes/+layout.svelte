<script lang="ts">
  let { children } = $props();
</script>

{@render children()}

<style>
  :global(*, *::before, *::after) {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  :global(body) {
    background: #050d18;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
    user-select: none;
  }

  :global(button) {
    font-family: inherit;
  }

  :global(canvas) {
    display: block;
  }
</style>
