<script lang="ts">
  import { onMount } from 'svelte';
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { Camera, ArrowRight, Sparkle } from 'lucide-svelte';
  import { imageAt, getDisplayLocation, getSizeFromSeverity, daysOnDisplay, prefersReducedMotion, type Report } from '$lib/stores';
  import Plaque from './Plaque.svelte';

  export let podium: Report[] = [];
  export let totalHits = 0;
  export let exhibitCount = '0';
  export let loading = false;
  export let onReport: () => void = () => {};
  export let onSelect: (data: Report) => void = () => {};
  // Tells the page whether the hero is on screen, so the phone's
  // floating report button only appears once the hero CTA has scrolled away
  export let onVisibleChange: (visible: boolean) => void = () => {};

  // The hits stat counts up from zero on first paint (instantly under reduced motion)
  const hitsShown = tweened(0, { duration: 1200, easing: cubicOut });
  $: hitsShown.set(totalHits, { duration: prefersReducedMotion() ? 0 : 1200 });

  // Featured tile is #1; #2 and #3 sit beside it
  $: featured = podium[0] ?? null;
  $: runnersUp = podium.slice(1, 3);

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

<section bind:this={section} class="border-b-2 border-ink/10">
  <div class="mx-auto grid w-full max-w-6xl gap-10 px-5 pb-14 pt-10 sm:px-8 sm:pt-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12 lg:pb-20">
    <div>
      <p class="font-mono text-xs font-bold uppercase tracking-[0.3em] text-sign-ink">A crowdsourced gallery</p>
      <h1 class="mt-4 font-display text-[clamp(2.6rem,6vw,5rem)] font-bold leading-[1.02] tracking-[-0.025em]">
        Every pothole deserves its moment of
        <span class="relative inline-block">
          <span class="fame-plate relative inline-block -rotate-1 overflow-hidden border-2 border-ink bg-sign px-3 pb-1 text-ink shadow-[5px_5px_0_rgb(var(--ink))]">fame
            <span class="fame-flash pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-white/60" aria-hidden="true"></span>
          </span>
          <Sparkle size={18} strokeWidth={2} class="fame-star absolute -right-3 -top-3 text-sign" fill="currentColor" aria-hidden="true" />
        </span>
      </h1>
      <p class="mt-7 max-w-md text-lg leading-relaxed text-ink-2">
        Photograph the ones you keep hitting, rate how deep they go, and find out how many of your neighbours hit them too.
      </p>
      <div class="mt-9 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-4">
        <button
          type="button"
          on:click={onReport}
          class="inline-flex h-12 w-full items-center justify-center gap-2 border-2 border-ink bg-sign px-6 font-bold text-ink shadow-[5px_5px_0_rgb(var(--ink))] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[rgb(var(--gallery))] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none sm:w-auto"
        >
          <Camera size={18} strokeWidth={2.5} aria-hidden="true" />
          Report a pothole
        </button>
        <a href="#collection" class="group inline-flex h-12 items-center justify-center gap-1.5 font-mono text-sm font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign">
          Browse the potholes
          <ArrowRight size={18} strokeWidth={2.5} class="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </a>
      </div>
      {#if !loading && totalHits > 0}
        <p class="mt-10 font-mono text-sm text-ink-3">
          <span class="font-bold tabular-nums text-ink" aria-hidden="true">{Math.round($hitsShown).toLocaleString('en-IN')}</span>
          <span class="sr-only">{totalHits.toLocaleString('en-IN')}</span> hits logged on
          <span class="font-bold tabular-nums text-ink">{exhibitCount}</span> {exhibitCount === '1' ? 'pothole' : 'potholes'} so far
        </p>
      {/if}
    </div>

    <!-- The most-hit pothole as an exhibit tile, with #2 and #3 below -->
    <div class="fan-enter lg:h-full" style="animation-delay: 200ms;">
      <div class="flex flex-col gap-3 sm:gap-4 lg:gap-7 lg:h-full">
        {#if featured}
          {@const sizeInfo = getSizeFromSeverity(featured.severity)}
          {@const days = daysOnDisplay(featured.created_at)}
          <button
            type="button"
            on:click={() => onSelect(featured)}
            class="group relative border-2 border-ink bg-card text-left shadow-[8px_8px_0_rgb(var(--sign))] transition-transform duration-200 ease-out active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign hover:-translate-y-1 lg:min-h-0 lg:flex lg:flex-1 lg:flex-col"
          >
            <span class="absolute left-0 top-0 z-10 bg-sign px-3 py-1.5 font-mono text-[13px] font-bold text-ink">#1 most hit</span>
            <div class="aspect-[10/7] w-full lg:aspect-auto lg:min-h-0 lg:flex-1">
              <img src={imageAt(featured.image_url, 800, 560)} alt="" class="h-full w-full bg-raised object-cover" />
            </div>
            <Plaque
              code="Exhibit Nº {featured.id}"
              lines={[
                getDisplayLocation(featured.location),
                `Depth ${sizeInfo.level}/8 · ${sizeInfo.label}`,
                `${featured.votes.toLocaleString('en-IN')} hits`,
                days !== null ? `${days.toLocaleString('en-IN')} ${days === 1 ? 'day' : 'days'} on display` : ''
              ]}
            />
          </button>
        {:else}
          <div class="border-2 border-ink/15 motion-safe:animate-pulse" role="presentation">
            <div class="relative">
              <div class="shimmer aspect-[10/7] w-full bg-raised"></div>
              <div class="absolute inset-x-0 bottom-0 bg-ink/20 px-4 py-3"><div class="shimmer h-5 w-2/3 bg-raised"></div></div>
            </div>
          </div>
        {/if}

        <div class="grid grid-cols-2 gap-3 sm:gap-4">
          {#each [0, 1] as i}
            {@const item = runnersUp[i] ?? null}
            <svelte:element
              this={item ? 'button' : 'div'}
              type={item ? 'button' : undefined}
              on:click={() => item && onSelect(item)}
              role={item ? undefined : 'presentation'}
              class="group relative block w-full border-2 border-ink/15 bg-card text-left transition-[border-color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign {item ? 'hover:border-ink hover:-translate-y-0.5 active:translate-y-0' : 'border-ink/10 motion-safe:animate-pulse'}"
            >
              {#if item}
                <div>
                  <img src={imageAt(item.image_url, 400, 300)} alt="" class="block h-36 w-full object-cover sm:h-44" />
                </div>
                <span class="block bg-ink px-3 py-2">
                  <span class="block truncate font-display text-[13px] font-bold text-gallery">{getDisplayLocation(item.location)}</span>
                  <span class="block font-mono text-[13px] font-bold tabular-nums text-sign">{item.votes.toLocaleString('en-IN')} hits</span>
                </span>
                <span class="absolute left-3 top-3 z-10 bg-ink px-2 py-1 font-mono text-[13px] font-bold text-gallery">#{i + 2}</span>
              {:else}
                <div class="shimmer h-40 w-full bg-raised"></div>
                <div class="space-y-1.5 px-3 py-2">
                  <div class="shimmer h-3.5 w-3/4 bg-raised"></div>
                  <div class="shimmer h-3 w-1/3 bg-raised"></div>
                </div>
              {/if}
            </svelte:element>
          {/each}
        </div>
      </div>
    </div>
  </div>
</section>
