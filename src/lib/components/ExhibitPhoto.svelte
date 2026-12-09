<script lang="ts">
  import { onMount } from 'svelte';

  export let src: string;
  export let aspect = 'aspect-[4/3]';
  export let lazy = true;

  // Shown when a photo fails to load; the colours match the road and chalk tokens in app.css
  const fallback = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect fill="%231c1d1f" width="400" height="300"/><text fill="%23c9c5bc" font-family="sans-serif" font-size="20" x="50%" y="50%" dominant-baseline="middle" text-anchor="middle">Photo missing</text></svg>';

  let el: HTMLImageElement;
  let loaded = false;

  // Cached images can finish before the load listener attaches
  onMount(() => {
    if (el.complete) loaded = true;
  });
</script>

<img
  bind:this={el}
  {src}
  alt=""
  class="photo {aspect} w-full transition-opacity duration-500 motion-safe:{loaded ? 'opacity-100' : 'opacity-0'}"
  loading={lazy ? 'lazy' : 'eager'}
  on:load={() => loaded = true}
  on:error={(e) => {
    const target = e.target as HTMLImageElement;
    target.onerror = null;
    target.src = fallback;
  }}
/>
