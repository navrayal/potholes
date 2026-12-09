<script lang="ts">
  import { onMount } from 'svelte';
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { ArrowDown, Camera, Shield } from 'lucide-svelte';
  import DepthScale from './DepthScale.svelte';
  import { countByLevel, prefersReducedMotion, type Report } from '$lib/stores';

  export let reports: Report[] = [];
  export let totalHits = 0;
  export let exhibitCount = '0';
  export let loading = false;
  export let onReport: () => void = () => {};
  // Tells the page whether the hero is on screen, so the phone's
  // floating report button only appears once the hero CTA has scrolled away
  export let onVisibleChange: (visible: boolean) => void = () => {};

  // The hits stat counts up from zero on first paint (instantly under reduced motion)
  const hitsShown = tweened(0, { duration: 1200, easing: cubicOut });
  $: hitsShown.set(totalHits, { duration: prefersReducedMotion() ? 0 : 1200 });

  $: blackHoles = countByLevel(reports)[8] ?? 0;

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

<!-- Fills the first screen under the header, so the next section starts below the fold -->
<section bind:this={section} class="flex min-h-[calc(100dvh-60px)] flex-col border-b-[1.5px] border-edge">
  <div class="mx-auto grid w-full max-w-[1440px] flex-1 lg:grid-cols-12">
    <div class="flex flex-col justify-between gap-8 border-b-[1.5px] border-edge px-5 py-8 sm:px-8 lg:col-span-5 lg:border-b-0 lg:border-r-[1.5px] lg:py-12">
      <p class="inline-flex items-center gap-1.5 self-start border-[1.5px] border-tar bg-interstate px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#FAF8F3]">
        <Shield size={13} strokeWidth={2} aria-hidden="true" />
        Pothole archive{#if !loading}{' · '}{exhibitCount} on file{/if}
      </p>

      <div>
        <h1 class="text-[2.6rem] leading-[0.98] tracking-tight text-ink sm:text-5xl xl:text-[3.4rem]">
          Every pothole deserves
          <span class="mt-1 block font-serif text-[3.2rem] normal-case italic leading-[0.96] tracking-normal sm:text-[3.6rem] xl:text-[4rem]">
            <!-- The yellow marker stroke follows the words onto every line they wrap to -->
            <span class="marker">its moment of fame.</span>
          </span>
        </h1>

        <p class="mt-4 max-w-md font-medium leading-relaxed text-ink/80">
          Snap the crater on your street, pin it on the map, and let India vote for the worst.
        </p>

        <div class="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            on:click={onReport}
            class="tactile-btn inline-flex items-center gap-2 bg-tar px-5 py-2.5 text-sm font-extrabold text-sign hover:bg-sign hover:text-tar"
          >
            <Camera size={16} strokeWidth={2.5} aria-hidden="true" />
            Report a pothole
          </button>
          <a
            href="#hall-of-fame"
            class="tactile-btn inline-flex items-center gap-1.5 bg-card px-4 py-2.5 text-sm font-bold text-ink hover:bg-interstate hover:text-[#FAF8F3]"
          >
            See the Hall of Fame
            <ArrowDown size={16} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
      </div>

      <!-- Live numbers -->
      <dl class="grid grid-cols-3 divide-x-[1.5px] divide-edge border-[1.5px] border-edge bg-card">
        <div class="px-3 py-2">
          <dt class="font-mono text-xs font-bold uppercase tracking-wider text-ink-3">Potholes</dt>
          <dd class="font-mono text-xl font-bold tabular text-ink">{loading ? '…' : exhibitCount}</dd>
        </div>
        <div class="px-3 py-2">
          <dt class="font-mono text-xs font-bold uppercase tracking-wider text-ink-3">Hits</dt>
          <dd class="font-mono text-xl font-bold tabular text-cone">
            <span aria-hidden="true">{loading ? '…' : Math.round($hitsShown).toLocaleString('en-IN')}</span>
            {#if !loading}<span class="sr-only">{totalHits.toLocaleString('en-IN')}</span>{/if}
          </dd>
        </div>
        <div class="px-3 py-2">
          <dt class="font-mono text-xs font-bold uppercase tracking-wider text-ink-3">Black holes</dt>
          <dd class="font-mono text-xl font-bold tabular text-void">{loading ? '…' : blackHoles.toLocaleString('en-IN')}</dd>
        </div>
      </dl>
    </div>

    <!-- The cross-section, with a test drive -->
    <div class="bg-card/50 px-5 py-6 sm:px-8 lg:col-span-7 lg:py-8">
      <DepthScale {reports} />
    </div>
  </div>
</section>

<style>
  .marker {
    background-image: linear-gradient(transparent 68%, rgb(var(--sign)) 68%, rgb(var(--sign)) 90%, transparent 90%);
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
</style>
