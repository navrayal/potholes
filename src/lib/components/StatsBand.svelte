<script lang="ts">
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { Hourglass, CalendarPlus, ArrowDownToLine, MapPin } from 'lucide-svelte';
  import { reveal } from '$lib/actions/reveal';
  import { prefersReducedMotion } from '$lib/stores';

  // Four matching cards: a mono label and a small ink badge on top, one big value, one line under it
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
  class="mx-auto w-full max-w-[1440px] px-5 py-14 sm:px-8"
  aria-label="Site statistics"
  use:reveal={{ onVisible: onReveal }}
>
  <!-- Two by two on phones, so the four cards fit about one screen -->
  <div class="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
    {#each [
      { label: 'Oldest still open', icon: Hourglass },
      { label: 'New this week', icon: CalendarPlus },
      { label: 'Deepest so far', icon: ArrowDownToLine },
      { label: 'Bumpiest state', icon: MapPin }
    ] as card, i}
      <div class="tactile-card flex flex-col p-4 [container-type:inline-size] sm:p-5">
        <div class="flex items-start justify-between gap-2 sm:gap-3">
          <p class="font-mono text-xs font-bold uppercase tracking-wider text-ink-3">{card.label}</p>
          <!-- Small ink badge, the same on every card -->
          <span class="hidden h-7 w-7 flex-none items-center justify-center border-[1.5px] border-tar bg-tar text-sign min-[400px]:flex" aria-hidden="true">
            <svelte:component this={card.icon} size={14} strokeWidth={2.5} />
          </span>
        </div>

        <div class="mt-3 flex min-h-[2.5rem] items-end sm:mt-4 sm:min-h-[3.25rem]">
          {#if i === 0}
            <p class="whitespace-nowrap font-display text-[2.5rem] sm:text-[3.25rem] leading-none tabular-nums text-ink" aria-hidden="true">{oldestNumber}{#if oldestOpen !== null}<span class="ml-1 font-mono text-base font-bold sm:ml-1.5 sm:text-lg">{oldestOpen === 1 ? 'day' : 'days'}</span>{/if}</p>
            <span class="sr-only">{oldestSrLabel}</span>
          {:else if i === 1}
            <p class="font-display text-[2.5rem] sm:text-[3.25rem] leading-none tabular-nums text-ink" aria-hidden="true">{Math.round($weeklyShown).toLocaleString('en-IN')}</p>
            <span class="sr-only">{newThisWeek.toLocaleString('en-IN')}</span>
          {:else if i === 2}
            <p class="whitespace-nowrap font-display text-[2.5rem] sm:text-[3.25rem] leading-none text-void">{deepestLevel > 0 ? deepestLevel : '—'}{#if deepestLevel > 0}<span class="ml-1 font-mono text-base font-bold sm:text-lg">of 8</span>{/if}</p>
          {:else}
            <!-- Long single-word states shrink to fit the card instead of being cut off -->
            <p class="font-display text-[min(2.6rem,12cqi)] leading-[0.95] text-cone">{bumpiestState || '—'}</p>
          {/if}
        </div>

        <p class="mt-2 font-serif text-lg italic leading-snug text-ink-2 sm:mt-3">
          {#if i === 0}and nobody has filled it
          {:else if i === 1}reported in the last 7 days
          {:else if i === 2}{deepest || 'no reports yet'}
          {:else}{bumpiestState ? 'most hits of any state' : 'no reports yet'}{/if}
        </p>
      </div>
    {/each}
  </div>
</section>
