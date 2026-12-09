<script lang="ts">
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { Hourglass, CalendarPlus, ArrowDownToLine, MapPin } from 'lucide-svelte';
  import { reveal } from '$lib/actions/reveal';
  import { prefersReducedMotion } from '$lib/stores';

  // Four matching asphalt cards: label and a small warning sign on top, one big value, one line under it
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
  <!-- Two by two on phones, so the four cards fit about one screen -->
  <div class="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
    {#each [
      { label: 'Oldest still open', icon: Hourglass },
      { label: 'New this week', icon: CalendarPlus },
      { label: 'Deepest so far', icon: ArrowDownToLine },
      { label: 'Bumpiest state', icon: MapPin }
    ] as card, i}
      <div class="road-board flex flex-col p-4 [container-type:inline-size] sm:p-5">
        <div class="flex items-start justify-between gap-2 sm:gap-3">
          <p class="text-sm font-bold sm:text-base">{card.label}</p>
          <!-- Small warning-sign badge, the same on every card -->
          <span class="relative hidden h-9 w-9 flex-none items-center justify-center min-[400px]:flex" aria-hidden="true">
            <span class="sign-diamond absolute h-[26px] w-[26px] rounded-[3px]"></span>
            <svelte:component this={card.icon} size={14} strokeWidth={2.5} class="relative text-tar" />
          </span>
        </div>

        <div class="mt-3 flex min-h-[2.5rem] items-end sm:mt-4 sm:min-h-[3.25rem]">
          {#if i === 0}
            <p class="whitespace-nowrap font-display text-[2.5rem] font-black sm:text-[3.25rem] leading-none tabular-nums text-sign" aria-hidden="true">{oldestNumber}{#if oldestOpen !== null}<span class="ml-1 text-xl font-extrabold sm:ml-1.5 sm:text-2xl">{oldestOpen === 1 ? 'day' : 'days'}</span>{/if}</p>
            <span class="sr-only">{oldestSrLabel}</span>
          {:else if i === 1}
            <p class="font-display text-[2.5rem] font-black sm:text-[3.25rem] leading-none tabular-nums text-sign" aria-hidden="true">{Math.round($weeklyShown).toLocaleString('en-IN')}</p>
            <span class="sr-only">{newThisWeek.toLocaleString('en-IN')}</span>
          {:else if i === 2}
            <p class="whitespace-nowrap font-display text-[2.5rem] font-black sm:text-[3.25rem] leading-none text-sign">{deepestLevel > 0 ? deepestLevel : '—'}{#if deepestLevel > 0}<span class="ml-1 text-xl font-extrabold sm:text-2xl">of 8</span>{/if}</p>
          {:else}
            <!-- Long single-word states shrink to fit the card instead of being cut off -->
            <p class="font-display text-[min(3.25rem,15cqi)] font-black uppercase leading-[0.95] text-sign">{bumpiestState || '—'}</p>
          {/if}
        </div>

        <p class="mt-2 text-[13px] leading-snug text-chalk sm:mt-3 sm:text-[15px]">
          {#if i === 0}and nobody has filled it
          {:else if i === 1}reported in the last 7 days
          {:else if i === 2}{deepest || 'no reports yet'}
          {:else}{bumpiestState ? 'most hits of any state' : 'no reports yet'}{/if}
        </p>
      </div>
    {/each}
  </div>
</section>
