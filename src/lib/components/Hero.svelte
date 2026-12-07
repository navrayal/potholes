<script lang="ts">
  import { onMount } from 'svelte';
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { Camera, ArrowRight } from 'lucide-svelte';
  import { imageAt, getDisplayLocation, type Report } from '$lib/stores';

  export let podium: Report[] = [];
  export let totalHits = 0;
  export let exhibitCount = '0';
  export let loading = false;
  export let onReport: () => void = () => {};
  export let onSelect: (data: Report) => void = () => {};
  // Tells the page whether the hero is on screen, so the phone's
  // floating report button only appears once the hero CTA has scrolled away
  export let onVisibleChange: (visible: boolean) => void = () => {};

  const FAN = [
    { x: '0%', r: '-2deg', z: 30 },
    { x: '-44%', r: '-8deg', z: 20 },
    { x: '44%', r: '7deg', z: 10 }
  ];

  // The hits stat counts up from zero on first paint
  const hitsShown = tweened(0, { duration: 1200, easing: cubicOut });
  $: hitsShown.set(totalHits);

  let section: HTMLElement;

  onMount(() => {
    const observer = new IntersectionObserver(
      (entries) => onVisibleChange(entries[0]?.isIntersecting ?? true),
      { rootMargin: '-80px 0px 0px 0px' }
    );
    observer.observe(section);
    return () => observer.disconnect();
  });
</script>

<section bind:this={section} class="mx-auto grid w-full max-w-6xl items-center gap-8 px-5 pb-16 pt-12 sm:px-8 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10 lg:pb-24">
  <div>
    <p class="text-xs font-bold uppercase tracking-[0.22em] text-sign-ink">A crowdsourced gallery</p>
    <h1 class="mt-3 font-display text-[2.75rem] font-bold leading-[1] tracking-[-0.035em] sm:text-[4.25rem]">
      Every pothole deserves its moment of
      <span class="relative inline-block">
        fame
        <svg class="squiggle absolute -bottom-2 left-0 h-3 w-full text-sign sm:-bottom-3 sm:h-4" viewBox="0 0 120 14" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <path pathLength="100" d="M2 9C22 3 38 13 60 7S100 3 118 8" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
        </svg>
      </span>
    </h1>
    <p class="mt-7 max-w-md text-lg leading-relaxed text-ink-2">
      Photograph the ones you keep hitting, rate how deep they go, and find out how many of your neighbours hit them too.
    </p>
    <div class="mt-9 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-4">
      <button
        type="button"
        on:click={onReport}
        class="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 font-semibold text-gallery transition-colors hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign focus-visible:ring-offset-2 sm:w-auto"
      >
        <Camera size={18} strokeWidth={2} aria-hidden="true" />
        Report a pothole
      </button>
      <a href="#collection" class="group inline-flex h-12 items-center justify-center gap-1.5 font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign">
        Browse the potholes
        <ArrowRight size={18} strokeWidth={2} class="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </a>
    </div>
    {#if !loading && totalHits > 0}
      <p class="mt-10 text-sm text-ink-3">
        <span class="font-semibold tabular-nums text-ink">{Math.round($hitsShown).toLocaleString('en-IN')}</span> hits logged on
        <span class="font-semibold tabular-nums text-ink">{exhibitCount}</span> {exhibitCount === '1' ? 'pothole' : 'potholes'} so far
      </p>
    {/if}
  </div>

  <!-- The three most hit potholes, fanned out like photos on a table -->
  <div class="fan-deck relative isolate mx-auto h-[300px] w-full max-w-[560px] sm:h-[460px]">
    <div class="pointer-events-none absolute left-1/2 top-1/2 h-[130%] w-[130%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(var(--sign)/0.32),rgb(var(--sign)/0.1)_55%,transparent)] blur-2xl dark:bg-[radial-gradient(closest-side,rgb(var(--sign)/0.28),rgb(var(--sign)/0.08)_55%,transparent)]" aria-hidden="true"></div>
    {#each podium.length ? podium : [null, null, null] as item, i}
      {@const pose = FAN[i]}
      <div
        class="fan-item absolute left-1/2 top-1/2 w-[48%] max-w-[290px] transition-transform duration-300 ease-out [transform:translate(-50%,-50%)_translateX(var(--x))_rotate(var(--r))] [z-index:var(--z)] sm:w-[56%]"
        style="--x: {pose.x}; --r: {pose.r}; --z: {pose.z};"
      >
        <div class="fan-enter" style="animation-delay: {200 + i * 130}ms;">
          <svelte:element
            this={item ? 'button' : 'div'}
            type={item ? 'button' : undefined}
            on:click={() => item && onSelect(item)}
            role={item ? undefined : 'presentation'}
            class="block w-full rounded-[20px] bg-card p-2 text-left shadow-[0_2px_4px_rgb(var(--shadow)/0.04),0_24px_48px_-16px_rgb(var(--shadow)/0.28)] ring-1 ring-ink/5 transition-transform duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign
              {item ? 'hover:-translate-y-1 hover:scale-[1.06] focus-visible:-translate-y-1 focus-visible:scale-[1.06]' : 'motion-safe:animate-pulse'}"
          >
            {#if item}
              <div class="relative overflow-hidden rounded-[14px]">
                <img src={imageAt(item.image_url, 580, 700)} alt="" class="aspect-[5/6] w-full bg-raised object-cover" />
                <span class="absolute left-2.5 top-2.5 rounded-full bg-card/95 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm">#{i + 1} most hit</span>
              </div>
              <span class="flex flex-col gap-0.5 px-2 pb-1.5 pt-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                <span class="truncate font-display text-base font-semibold sm:text-lg tracking-[-0.01em]">{getDisplayLocation(item.location)}</span>
                <span class="flex-shrink-0 text-sm font-semibold tabular-nums text-sign-ink">{item.votes.toLocaleString('en-IN')} hits</span>
              </span>
            {:else}
              <div class="shimmer aspect-[5/6] rounded-[14px] bg-raised"></div>
              <div class="shimmer mx-2 mb-1.5 mt-3 h-5 w-2/3 rounded bg-raised"></div>
            {/if}
          </svelte:element>
        </div>
      </div>
    {/each}
  </div>
</section>
