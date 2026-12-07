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

  // The hits stat counts up from zero on first paint
  const hitsShown = tweened(0, { duration: 1200, easing: cubicOut });
  $: hitsShown.set(totalHits);

  // The polaroid stack: #1 in front, #2 and #3 peeking from behind
  const STACK = [
    { pos: 'left-[2%] top-10 w-[36%]', rot: '-7deg', z: 'z-10' },
    { pos: 'right-[2%] top-8 w-[36%]', rot: '6deg', z: 'z-10' },
    { pos: 'left-1/2 top-0 w-[56%] -translate-x-1/2', rot: '2deg', z: 'z-20' }
  ];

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

<section bind:this={section} class="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pb-16 pt-12 sm:px-8 sm:pt-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12 lg:pb-24">
  <div>
    <p class="text-xs font-bold uppercase tracking-[0.22em] text-sign-ink">A crowdsourced gallery</p>
    <h1 class="mt-4 font-display text-[clamp(2.6rem,6.5vw,5.25rem)] font-bold leading-[0.98] tracking-[-0.035em]">
      Every pothole deserves its moment of
      <!-- Set like a road-sign plate -->
      <span class="relative inline-block -rotate-1">
        <span class="relative inline-block rounded-[10px] bg-sign px-3 pb-1 pt-0.5 text-gallery shadow-[0_6px_20px_-6px_rgb(var(--sign)/0.6)] sm:px-4">fame</span>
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

  <!-- The three most hit potholes, stacked like polaroids on a table -->
  <div class="relative isolate mx-auto h-[380px] w-full max-w-[520px] sm:h-[540px]">
    <div class="pointer-events-none absolute left-1/2 top-1/2 h-[120%] w-[120%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(var(--sign)/0.3),rgb(var(--sign)/0.1)_55%,transparent)] blur-2xl dark:bg-[radial-gradient(closest-side,rgb(var(--sign)/0.26),rgb(var(--sign)/0.08)_55%,transparent)]" aria-hidden="true"></div>
    {#each podium.length ? podium : [null, null, null] as item, i}
      {@const pose = STACK[i]}
      <div
        class="fan-item absolute {pose.pos} {pose.z} transition-transform duration-300 ease-out [transform:rotate(var(--rot))] focus-within:[transform:rotate(0deg)_scale(1.03)]"
        style="--rot: {pose.rot};"
      >
        <div class="fan-enter" style="animation-delay: {200 + i * 130}ms;">
          <svelte:element
            this={item ? 'button' : 'div'}
            type={item ? 'button' : undefined}
            on:click={() => item && onSelect(item)}
            role={item ? undefined : 'presentation'}
            class="relative block w-full rounded-[4px] bg-card p-2.5 pb-3 text-left shadow-[0_2px_4px_rgb(var(--shadow)/0.06),0_24px_48px_-16px_rgb(var(--shadow)/0.3)] ring-1 ring-ink/5 transition-transform duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign
              {item ? i === 2 ? 'hover:scale-[1.04] hover:[transform:rotate(0deg)]' : 'hover:z-30 hover:[transform:rotate(0deg)_translateY(-6px)]' : 'motion-safe:animate-pulse'}"
          >
            <!-- Tape corners -->
            <span class="absolute -left-5 -top-2 h-6 w-14 rotate-[-38deg] rounded-sm bg-ink/10 backdrop-blur-[1px]" aria-hidden="true"></span>
            <span class="absolute -right-5 -top-2 h-6 w-14 rotate-[38deg] rounded-sm bg-ink/10 backdrop-blur-[1px]" aria-hidden="true"></span>
            {#if item}
              <div class="relative overflow-hidden rounded-[3px]">
                <img src={imageAt(item.image_url, 580, 640)} alt="" class="aspect-[9/10] w-full bg-raised object-cover" />
              </div>
              <span class="mt-2.5 flex items-baseline justify-between gap-2 px-0.5">
                <span class="min-w-0 truncate font-display text-sm font-semibold tracking-[-0.01em] sm:text-base">{getDisplayLocation(item.location)}</span>
                <span class="flex-shrink-0 text-xs font-semibold tabular-nums text-sign-ink sm:text-sm">#{i + 1} · {item.votes.toLocaleString('en-IN')}</span>
              </span>
            {:else}
              <div class="shimmer aspect-[9/10] w-full rounded-[3px] bg-raised"></div>
              <div class="shimmer mx-0.5 mb-1 mt-3 h-4 w-2/3 rounded bg-raised"></div>
            {/if}
          </svelte:element>
        </div>
      </div>
    {/each}
  </div>
</section>
