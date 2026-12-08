<script lang="ts">
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import DepthMeter from './DepthMeter.svelte';
  import { reveal } from '$lib/actions/reveal';
  import { prefersReducedMotion } from '$lib/stores';

  // The stats strip: a piece of asphalt embedded in the gallery — dark in
  // both themes, with the count-up numbers driving on it
  export let potholes = '0';
  export let hits = 0;
  export let deepest = '';
  export let deepestLevel = 0;
  export let bumpiestState = '';

  function potholeCount(p: string): number {
    return parseInt(p, 10) || 0;
  }

  $: potholeTarget = potholeCount(potholes);

  // The tweens start at the real values, so the real counts are in the DOM from
  // the first paint; until the reveal, changes apply instantly
  let revealed = false;
  const hitsShown = tweened(hits, { duration: 1100, easing: cubicOut });
  const potholesShown = tweened(potholeCount(potholes), { duration: 1100, easing: cubicOut });

  function sync(hitsVal: number, potholeVal: number) {
    if (!revealed) {
      hitsShown.set(hitsVal, { duration: 0 });
      potholesShown.set(potholeVal, { duration: 0 });
    } else {
      const opts = prefersReducedMotion() ? { duration: 0 } : undefined;
      hitsShown.set(hitsVal, opts);
      potholesShown.set(potholeVal, opts);
    }
  }
  $: sync(hits, potholeTarget);

  // Count up from zero once the strip scrolls into view; the band is still at
  // opacity 0 at that moment, so the reset is never seen
  function onReveal() {
    revealed = true;
    if (!prefersReducedMotion()) {
      hitsShown.set(0, { duration: 0 });
      potholesShown.set(0, { duration: 0 });
      hitsShown.set(hits);
      potholesShown.set(potholeTarget);
    }
  }

  $: potholesLabel = `${Math.round($potholesShown).toLocaleString('en-IN')}${potholes.endsWith('+') && $potholesShown >= potholeTarget ? '+' : ''}`;
  $: potholesSrLabel = `${potholeTarget.toLocaleString('en-IN')}${potholes.endsWith('+') ? '+' : ''}`;
</script>

<section
  class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8"
  aria-label="Collection statistics"
  use:reveal={{ onVisible: onReveal }}
>
  <div class="asphalt grid grid-cols-2 gap-px border-2 border-ink/20 bg-white/5 shadow-[8px_8px_0_rgb(var(--shadow)/0.12)] lg:grid-cols-4">
    <div class="p-6 sm:p-8">
      <p class="font-display text-3xl font-bold tabular-nums tracking-[-0.02em] text-[#faf7f2] sm:text-5xl" aria-hidden="true">{potholesLabel}</p>
      <span class="sr-only">{potholesSrLabel}</span>
      <p class="mt-2 font-mono text-[13px] font-bold text-[#a8a29e]">Potholes on display</p>
    </div>
    <div class="p-6 sm:p-8">
      <p class="font-display text-3xl font-bold tabular-nums tracking-[-0.02em] text-sign sm:text-5xl" aria-hidden="true">{Math.round($hitsShown).toLocaleString('en-IN')}</p>
      <span class="sr-only">{hits.toLocaleString('en-IN')}</span>
      <p class="mt-2 font-mono text-[13px] font-bold text-[#a8a29e]">Hits logged</p>
    </div>
    <div class="p-6 sm:p-8">
      <p class="font-display text-xl font-bold leading-tight tracking-[-0.02em] text-[#faf7f2] sm:text-3xl">{deepest || '—'}</p>
      {#if deepestLevel > 0}
        <div class="mt-3" role="img" aria-label="Depth {deepestLevel} of 8">
          <DepthMeter level={deepestLevel} size="lg" />
        </div>
      {/if}
      <p class="mt-2 font-mono text-[13px] font-bold text-[#a8a29e]">Deepest so far</p>
    </div>
    <div class="p-6 sm:p-8">
      <p class="font-display text-xl font-bold leading-tight tracking-[-0.02em] text-[#faf7f2] sm:text-3xl">{bumpiestState || '—'}</p>
      <p class="mt-2 font-mono text-[13px] font-bold text-[#a8a29e]">Bumpiest state</p>
    </div>
  </div>
</section>
