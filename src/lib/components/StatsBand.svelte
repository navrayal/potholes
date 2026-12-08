<script lang="ts">
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import DepthMeter from './DepthMeter.svelte';
  import { reveal } from '$lib/actions/reveal';

  // The stats strip: a piece of asphalt embedded in the gallery — dark in
  // both themes, with the count-up numbers driving on it
  export let potholes = '0';
  export let hits = 0;
  export let deepest = '';
  export let deepestLevel = 0;
  export let bumpiestState = '';

  // Numbers count up once the strip scrolls into view
  let inview = false;
  const hitsShown = tweened(0, { duration: 1100, easing: cubicOut });
  const potholesShown = tweened(0, { duration: 1100, easing: cubicOut });
  $: potholeTarget = parseInt(potholes, 10) || 0;
  $: if (inview) {
    hitsShown.set(hits);
    potholesShown.set(potholeTarget);
  }
  $: potholesLabel = `${Math.round($potholesShown).toLocaleString('en-IN')}${potholes.endsWith('+') && $potholesShown >= potholeTarget ? '+' : ''}`;
</script>

<section
  class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8"
  aria-label="Collection statistics"
  use:reveal={{ onVisible: () => (inview = true) }}
>
  <div class="asphalt grid grid-cols-2 gap-px border-2 border-ink/20 bg-white/5 shadow-[8px_8px_0_rgb(var(--shadow)/0.12)] lg:grid-cols-4">
    <div class="p-6 sm:p-8">
      <p class="font-display text-3xl font-bold tabular-nums tracking-[-0.02em] text-[#faf7f2] sm:text-5xl">{potholesLabel}</p>
      <p class="mt-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#a8a29e]">Potholes on display</p>
    </div>
    <div class="p-6 sm:p-8">
      <p class="font-display text-3xl font-bold tabular-nums tracking-[-0.02em] text-sign sm:text-5xl">{Math.round($hitsShown).toLocaleString('en-IN')}</p>
      <p class="mt-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#a8a29e]">Hits logged</p>
    </div>
    <div class="p-6 sm:p-8">
      <p class="font-display text-xl font-bold leading-tight tracking-[-0.02em] text-[#faf7f2] sm:text-3xl">{deepest || '—'}</p>
      {#if deepestLevel > 0}
        <div class="mt-3" role="img" aria-label="Depth {deepestLevel} of 8">
          <DepthMeter level={deepestLevel} size="lg" />
        </div>
      {/if}
      <p class="mt-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#a8a29e]">Deepest so far</p>
    </div>
    <div class="p-6 sm:p-8">
      <p class="font-display text-xl font-bold leading-tight tracking-[-0.02em] text-[#faf7f2] sm:text-3xl">{bumpiestState || '—'}</p>
      <p class="mt-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#a8a29e]">Bumpiest state</p>
    </div>
  </div>
</section>
