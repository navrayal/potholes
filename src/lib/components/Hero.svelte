<script lang="ts">
  import { onMount } from 'svelte';
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { Camera, ArrowRight, Sparkle } from 'lucide-svelte';
  import { imageAt, getDisplayLocation, getSizeFromSeverity, daysOnDisplay, type Report } from '$lib/stores';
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

  // The hits stat counts up from zero on first paint
  const hitsShown = tweened(0, { duration: 1200, easing: cubicOut });
  $: hitsShown.set(totalHits);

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
  <div class="mx-auto grid w-full max-w-6xl items-start gap-10 px-5 pb-14 pt-10 sm:px-8 sm:pt-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12 lg:pb-20">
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
          class="inline-flex h-12 w-full items-center justify-center gap-2 border-2 border-ink bg-sign px-6 font-bold uppercase tracking-[0.06em] text-ink shadow-[5px_5px_0_rgb(var(--ink))] transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[rgb(var(--gallery))] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none sm:w-auto"
        >
          <Camera size={18} strokeWidth={2.5} aria-hidden="true" />
          Report a pothole
        </button>
        <a href="#collection" class="group inline-flex h-12 items-center justify-center gap-1.5 font-mono text-sm font-bold uppercase tracking-[0.12em] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign">
          Browse the potholes
          <ArrowRight size={18} strokeWidth={2.5} class="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </a>
      </div>
      {#if !loading && totalHits > 0}
        <p class="mt-10 font-mono text-sm text-ink-3">
          <span class="font-bold tabular-nums text-ink">{Math.round($hitsShown).toLocaleString('en-IN')}</span> hits logged on
          <span class="font-bold tabular-nums text-ink">{exhibitCount}</span> {exhibitCount === '1' ? 'pothole' : 'potholes'} so far
        </p>
      {/if}
    </div>

    <!-- The most-hit pothole, presented as an exhibit tile with two runners-up -->
    <div class="fan-enter" style="animation-delay: 200ms;">
      <div class="grid grid-cols-3 grid-rows-[1.4fr_1fr] gap-3 sm:gap-4">
        {#if featured}
          {@const sizeInfo = getSizeFromSeverity(featured.severity)}
          {@const days = daysOnDisplay(featured.created_at)}
          <button
            type="button"
            on:click={() => onSelect(featured)}
            class="group relative col-span-3 border-2 border-ink text-left shadow-[8px_8px_0_rgb(var(--sign))] transition-transform duration-200 ease-out active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign hover:-translate-y-1"
          >
            <span class="absolute left-0 top-0 z-10 bg-sign px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-ink">#1 most hit</span>
            <img src={imageAt(featured.image_url, 800, 560)} alt="" class="aspect-[10/7] w-full bg-raised object-cover" />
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
          <div class="col-span-3 border-2 border-ink/15 motion-safe:animate-pulse" role="presentation">
            <div class="relative">
              <div class="shimmer aspect-[10/7] w-full bg-raised"></div>
              <div class="absolute inset-x-0 bottom-0 bg-ink/20 px-4 py-3"><div class="shimmer h-5 w-2/3 bg-raised"></div></div>
            </div>
          </div>
        {/if}

        {#each [0, 1] as i}
          {@const item = runnersUp[i] ?? null}
          <svelte:element
            this={item ? 'button' : 'div'}
            type={item ? 'button' : undefined}
            on:click={() => item && onSelect(item)}
            role={item ? undefined : 'presentation'}
            class="group relative border-2 {item ? 'border-ink/15 transition-[border-color,transform] duration-200 hover:border-ink hover:-translate-y-0.5 active:translate-y-0 focus-visible:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign' : 'border-ink/10 motion-safe:animate-pulse'} text-left"
          >
            {#if item}
              <span class="absolute left-0 top-0 z-10 bg-ink px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-gallery">#{i + 2}</span>
              <img src={imageAt(item.image_url, 400, 300)} alt="" class="aspect-[4/3] w-full bg-raised object-cover" />
              <span class="absolute inset-x-0 bottom-0 block bg-ink/85 px-2.5 py-2 backdrop-blur-[2px]">
                <span class="block truncate font-display text-xs font-bold uppercase text-gallery">{getDisplayLocation(item.location)}</span>
                <span class="block font-mono text-[10px] font-bold tabular-nums text-sign">{item.votes.toLocaleString('en-IN')} hits</span>
              </span>
            {:else}
              <div class="shimmer aspect-[4/3] w-full bg-raised"></div>
            {/if}
          </svelte:element>
        {/each}

        <!-- The empty slot on the table: your report goes here -->
        <button
          type="button"
          on:click={onReport}
          class="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-sign/60 bg-sign/5 p-3 text-left transition-colors hover:border-sign hover:bg-sign/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
        >
          <Camera size={20} strokeWidth={2} class="text-sign-ink" aria-hidden="true" />
          <span class="text-center font-mono text-[10px] font-bold uppercase leading-tight tracking-[0.12em] text-sign-ink">Report<br />yours</span>
        </button>
      </div>
    </div>
  </div>
</section>
