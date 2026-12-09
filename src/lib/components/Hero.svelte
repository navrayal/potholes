<script lang="ts">
  import { onMount } from 'svelte';
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { Camera, ArrowRight, TriangleAlert } from 'lucide-svelte';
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

<section bind:this={section} class="asphalt text-white">
  <div class="mx-auto grid w-full max-w-6xl gap-10 px-5 py-12 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center lg:gap-14 lg:py-16">
    <div>
      <p class="sign-tag px-3 py-1.5">
        <TriangleAlert size={16} strokeWidth={2.5} aria-hidden="true" />
        Road works ahead. Forever.
      </p>
      <!-- Condensed signage type; "fame." hangs on its own tilted road sign -->
      <h1 class="mt-6 font-display text-[clamp(3rem,5.4vw,5.6rem)] font-black uppercase leading-[0.88] tracking-[0.005em] text-white">
        <span class="block">Every pothole</span>
        <span class="block">deserves its</span>
        <span class="block">moment of</span>
        <span class="mt-3 inline-block -rotate-2 rounded-lg border-[3px] border-tar bg-sign px-4 pb-1 pt-2 text-tar shadow-[6px_6px_0_rgb(var(--tar))] outline outline-[3px] outline-sign/40">fame.</span>
      </h1>
      <p class="mt-8 max-w-md text-xl leading-relaxed text-chalk">
        Snap the crater on your street, pin it on the map, and let India vote for the worst.
      </p>
      <div class="mt-9 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-4">
        <button
          type="button"
          on:click={onReport}
          class="btn-sign h-12 w-full px-6 active:translate-y-[1px] sm:w-auto"
        >
          <Camera size={18} strokeWidth={2.5} aria-hidden="true" />
          Report a pothole
        </button>
        <a href="#collection" class="group inline-flex h-12 items-center justify-center gap-1.5 rounded-md border-2 border-white px-6 font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign">
          Browse the potholes
          <ArrowRight size={18} strokeWidth={2.5} class="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </a>
      </div>
      {#if !loading && totalHits > 0}
        <p class="mt-8 text-[15px] text-chalk">
          <span class="font-display text-3xl font-extrabold tabular-nums text-sign" aria-hidden="true">{Math.round($hitsShown).toLocaleString('en-IN')}</span>
          <span class="sr-only">{totalHits.toLocaleString('en-IN')}</span> hits logged on
          <span class="font-display text-3xl font-extrabold tabular-nums text-sign">{exhibitCount}</span> {exhibitCount === '1' ? 'pothole' : 'potholes'} so far
        </p>
      {/if}
    </div>

    <!-- The most-hit pothole as an exhibit tile, with #2 and #3 below -->
    <div>
      <div class="flex flex-col gap-4">
        {#if featured}
          {@const sizeInfo = getSizeFromSeverity(featured.severity)}
          {@const days = daysOnDisplay(featured.created_at)}
          <button
            type="button"
            on:click={() => onSelect(featured)}
            class="group relative block w-full overflow-hidden rounded-lg border-4 border-sign text-left transition-transform duration-200 ease-out hover:-translate-y-1 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
          >
            <span class="sign-tag absolute left-3 top-3 z-10">Most hit in India</span>
            <div class="aspect-[16/9] w-full">
              <img src={imageAt(featured.image_url, 800, 560)} alt="" class="photo h-full w-full" />
            </div>
            <Plaque
              code="Exhibit Nº {featured.id}"
              note={sizeInfo.note}
              lines={[
                getDisplayLocation(featured.location),
                `Depth ${sizeInfo.level}/8`,
                sizeInfo.name,
                `${featured.votes.toLocaleString('en-IN')} hits`,
                days !== null ? `${days.toLocaleString('en-IN')} ${days === 1 ? 'day' : 'days'} on display` : ''
              ]}
            />
          </button>
        {:else}
          <!-- Same shape as the featured tile, so nothing jumps when it loads -->
          <div class="overflow-hidden rounded-lg border-4 border-sign/40" role="presentation">
            <div class="skeleton-photo shimmer aspect-[16/9]"></div>
            <div class="space-y-2 bg-card px-4 py-3">
              <div class="skeleton-line shimmer h-3.5 w-1/3"></div>
              <div class="skeleton-line shimmer h-6 w-2/3"></div>
              <div class="skeleton-line shimmer h-4 w-1/2"></div>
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
              class="group relative block w-full overflow-hidden rounded-md border-2 border-white/20 bg-road text-left transition-[border-color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign {item ? 'hover:border-sign hover:-translate-y-0.5 active:translate-y-0' : ''}"
            >
              {#if item}
                <div>
                  <img src={imageAt(item.image_url, 400, 240)} alt="" class="photo block h-24 w-full sm:h-28" />
                </div>
                <!-- Name and hits on separate lines, so the place name has room -->
                <span class="block bg-tar px-3 py-2">
                  <span class="block truncate text-sm font-bold text-white">{getDisplayLocation(item.location)}</span>
                  <span class="block text-sm font-extrabold tabular-nums text-sign">{item.votes.toLocaleString('en-IN')} hits</span>
                </span>
                <span class="absolute left-2 top-2 z-10 rounded bg-sign px-2 py-0.5 text-[13px] font-extrabold text-tar">#{i + 2}</span>
              {:else}
                <div class="skeleton-photo shimmer h-24 sm:h-28"></div>
                <div class="space-y-2 bg-tar px-3 py-2.5">
                  <div class="skeleton-line h-3.5 w-2/3 bg-white/10"></div>
                  <div class="skeleton-line h-3.5 w-1/3 bg-sign/30"></div>
                </div>
              {/if}
            </svelte:element>
          {/each}
        </div>
      </div>
    </div>
  </div>
</section>
