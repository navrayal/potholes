<script lang="ts">
  // A section's heading: a mono eyebrow with its number, a heavy title and an italic serif line under it
  export let number: string;
  export let eyebrow = '';
  export let title: string;
  export let subtitle = '';
  export let headingId: string;
</script>

<div>
  <p class="eyebrow text-interstate dark:text-[#5FBF8F]">
    Nº {number}{#if eyebrow}{' · '}{eyebrow}{/if}
  </p>
  <h2 id={headingId} class="mt-3 text-4xl leading-[0.95] sm:text-5xl text-ink">{title}</h2>
  {#if subtitle}
    <p class="mt-2 font-serif text-xl italic sm:text-2xl text-ink-2">{subtitle}</p>
  {/if}
</div>
