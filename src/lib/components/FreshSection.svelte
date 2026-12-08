<script lang="ts">
  import { ArrowRight, Camera } from 'lucide-svelte';
  import ReportCard from './ReportCard.svelte';
  import SectionHeading from './SectionHeading.svelte';
  import type { Report } from '$lib/stores';

  // The newest reports on the front page, with the link on to the full register
  export let reports: Report[] = [];
  export let total = '0';
  export let loading = false;
  export let votedIds: Set<string> = new Set();
  export let soundEnabled = true;
  export let onVote: (id: string | number) => void = () => {};
  export let onSelect: (data: Report) => void = () => {};
  export let onReport: () => void = () => {};
</script>

<section id="collection" class="scroll-mt-16" aria-labelledby="collection-heading">
  <div class="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
    <div class="border-b-2 border-ink/10 pb-6">
      <SectionHeading eyebrow="01 / Just reported" headingId="collection-heading" title="Fresh off the road" subtitle="The newest reports. Still warm." />
    </div>

    <div class="mt-10">
      {#if loading}
        <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading potholes">
          {#each Array(6) as _}
            <div class="border-2 border-ink/10 bg-card">
              <div class="relative">
                <div class="shimmer aspect-[4/5] w-full bg-raised"></div>
                <div class="absolute inset-x-0 bottom-0 bg-ink/20 px-3 py-2"><div class="shimmer h-4 w-2/3 bg-raised"></div></div>
              </div>
              <div class="flex items-center justify-between px-3 py-2.5">
                <div class="shimmer h-6 w-1/3 bg-raised"></div>
                <div class="shimmer h-8 w-14 bg-raised"></div>
              </div>
            </div>
          {/each}
        </div>
      {:else if reports.length === 0}
        <div class="border-2 border-dashed border-ink/20 px-6 py-20 text-center">
          <h3 class="font-display text-2xl font-bold tracking-[-0.02em]">No potholes yet</h3>
          <p class="mt-3 text-ink-2">Either the roads are perfect, or nobody has reported one yet</p>
          <button
            type="button"
            on:click={onReport}
            class="mt-8 inline-flex h-12 items-center gap-2 border-2 border-ink bg-sign px-5 font-mono text-sm font-bold text-ink shadow-[4px_4px_0_rgb(var(--ink))] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[rgb(var(--gallery))]"
          >
            <Camera size={18} strokeWidth={2.5} aria-hidden="true" />
            Report the first one
          </button>
        </div>
      {:else}
        <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {#each reports as p (p.id)}
            <ReportCard
              data={p}
              onVote={() => onVote(p.id)}
              voted={votedIds.has(String(p.id))}
              onSelect={onSelect}
              {soundEnabled}
            />
          {/each}
        </div>

        <div class="mt-14 text-center">
          <a
            href="/potholes"
            class="inline-flex h-12 items-center gap-2 border-2 border-ink bg-card px-5 font-mono text-sm font-bold text-ink shadow-[4px_4px_0_rgb(var(--ink))] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
          >
            See all {total} potholes
            <ArrowRight size={18} strokeWidth={2.5} aria-hidden="true" />
          </a>
        </div>
      {/if}
    </div>
  </div>
</section>
