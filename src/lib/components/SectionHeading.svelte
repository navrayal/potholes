<script lang="ts">
  export let eyebrow: string;
  export let title: string;
  export let subtitle = '';
  export let headingId: string;
</script>

<div>
  <p class="font-mono text-xs font-bold uppercase tracking-[0.28em] text-sign-ink">{eyebrow}</p>
  <h2 id={headingId} class="mt-2 font-display text-3xl font-bold uppercase tracking-[-0.02em] sm:text-4xl lg:text-5xl">{title}</h2>
  {#if subtitle}<p class="mt-3 max-w-md text-ink-2">{subtitle}</p>{/if}
</div>
