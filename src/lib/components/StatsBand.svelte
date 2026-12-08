<script lang="ts">
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import DepthMeter from './DepthMeter.svelte';
  import { reveal } from '$lib/actions/reveal';
  import { prefersReducedMotion } from '$lib/stores';

  // The stats strip: a piece of asphalt embedded in the gallery — dark in
  // both themes, with the count-up numbers driving on it
  export let oldestOpen: number | null = null;
  export let newThisWeek = 0;
  export let deepest = '';
  export let deepestLevel = 0;
  export let bumpiestState = '';

  // The tweens start at the real values, so the real counts are in the DOM from
  // the first paint; until the reveal, changes apply instantly
  let revealed = false;
  const oldestShown = tweened(oldestOpen ?? 0, { duration: 1100, easing: cubicOut });
  const weeklyShown = tweened(newThisWeek, { duration: 1100, easing: cubicOut });

  function sync(oldestVal: number | null, weeklyVal: number) {
    if (!revealed) {
      oldestShown.set(oldestVal ?? 0, { duration: 0 });
      weeklyShown.set(weeklyVal, { duration: 0 });
    } else {
      const opts = prefersReducedMotion() ? { duration: 0 } : undefined;
      oldestShown.set(oldestVal ?? 0, opts);
      weeklyShown.set(weeklyVal, opts);
    }
  }
  $: sync(oldestOpen, newThisWeek);

  // Count up from zero once the strip scrolls into view; the band is still at
  // opacity 0 at that moment, so the reset is never seen
  function onReveal() {
    revealed = true;
    if (!prefersReducedMotion()) {
      oldestShown.set(0, { duration: 0 });
      weeklyShown.set(0, { duration: 0 });
      oldestShown.set(oldestOpen ?? 0);
      weeklyShown.set(newThisWeek);
    }
  }

  // The number is drawn large with a small unit beside it, so "288 days" stays on one line
  $: oldestNumber = oldestOpen === null ? '—' : Math.round($oldestShown).toLocaleString('en-IN');
  $: oldestSrLabel = oldestOpen === null ? '—' : `${oldestOpen.toLocaleString('en-IN')} ${oldestOpen === 1 ? 'day' : 'days'}`;
</script>

<section
  class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8"
  aria-label="Site statistics"
  use:reveal={{ onVisible: onReveal }}
>
  <div class="asphalt grid grid-cols-2 gap-px border-2 border-ink/20 bg-white/5 shadow-[8px_8px_0_rgb(var(--shadow)/0.12)] lg:grid-cols-4">
    <div class="p-6 sm:p-8">
      <p class="whitespace-nowrap font-display text-3xl font-bold tabular-nums tracking-[-0.02em] text-[#faf7f2] sm:text-5xl" aria-hidden="true">{oldestNumber}{#if oldestOpen !== null}<span class="ml-1.5 text-lg tracking-normal text-[#d6d3d1] sm:text-2xl">{oldestOpen === 1 ? 'day' : 'days'}</span>{/if}</p>
      <span class="sr-only">{oldestSrLabel}</span>
      <p class="mt-2 font-mono text-[13px] font-bold text-[#a8a29e]">Oldest still open</p>
    </div>
    <div class="p-6 sm:p-8">
      <p class="font-display text-3xl font-bold tabular-nums tracking-[-0.02em] text-sign sm:text-5xl" aria-hidden="true">{Math.round($weeklyShown).toLocaleString('en-IN')}</p>
      <span class="sr-only">{newThisWeek.toLocaleString('en-IN')}</span>
      <p class="mt-2 font-mono text-[13px] font-bold text-[#a8a29e]">New this week</p>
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
