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
  <div class="mx-auto w-full max-w-[1440px] px-5 py-12 sm:px-8 sm:py-16">
    <div class="flex flex-wrap items-end justify-between gap-6">
      <SectionHeading number="02" eyebrow="Just in" headingId="collection-heading" title="Fresh off the road" subtitle="The newest reports. Still warm." />
      <a
        href="/potholes"
        class="group inline-flex items-center gap-1.5 font-mono text-sm font-bold text-ink underline underline-offset-4 transition-colors hover:text-cone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
      >
        See all {total} potholes
        <ArrowRight size={18} strokeWidth={2.5} class="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </a>
    </div>

    <div class="mt-10">
      {#if loading}
        <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading potholes">
          {#each Array(6) as _}
            <div class="overflow-hidden border-[1.5px] border-ink/20 bg-card">
              <div class="skeleton-photo shimmer aspect-[4/3]"></div>
              <div class="space-y-2 p-4">
                <div class="skeleton-line shimmer h-3.5 w-1/2"></div>
                <div class="skeleton-line shimmer h-6 w-3/4"></div>
                <div class="skeleton-line shimmer h-4 w-2/3"></div>
              </div>
            </div>
          {/each}
        </div>
      {:else if reports.length === 0}
        <div class="border-[1.5px] border-dashed border-ink/30 bg-card px-6 py-20 text-center">
          <h3 class="font-display text-2xl">No potholes yet</h3>
          <p class="mt-3 text-ink-2">Either the roads are perfect, or nobody has reported one yet</p>
          <button
            type="button"
            on:click={onReport}
            class="mt-8 btn-sign h-12 px-5 text-sm"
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

        <div class="mt-14 flex flex-col items-center gap-3">
          <a
            href="/potholes"
            class="tactile-btn inline-flex items-center gap-2 bg-tar px-7 py-3.5 font-display text-lg text-sign hover:bg-sign hover:text-tar"
          >
            See all {total} potholes
            <ArrowRight size={20} strokeWidth={2.5} aria-hidden="true" />
          </a>
          <p class="font-mono text-xs font-bold uppercase tracking-wider text-ink-3">Showing the {reports.length} newest</p>
        </div>
      {/if}
    </div>
  </div>
</section>
