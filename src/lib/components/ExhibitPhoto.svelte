<script lang="ts">
  export let src: string;
  export let aspect = 'aspect-[4/3]';
  export let lazy = true;

  const fallback = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect fill="%23e9e5db" width="400" height="300"/><text fill="%23736d63" font-family="sans-serif" font-size="20" x="50%" y="50%" dominant-baseline="middle" text-anchor="middle">Photo missing</text></svg>';
</script>

<img
  {src}
  alt=""
  class="{aspect} w-full bg-raised object-cover"
  loading={lazy ? 'lazy' : 'eager'}
  on:error={(e) => {
    const target = e.target as HTMLImageElement;
    target.onerror = null;
    target.src = fallback;
  }}
/>
