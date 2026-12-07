<script lang="ts">
  import { Camera, LayoutGrid, Map as MapIcon } from 'lucide-svelte';
  import ReportCard from './ReportCard.svelte';
  import MapView from './MapView.svelte';
  import SectionHeading from './SectionHeading.svelte';
  import type { Report } from '$lib/stores';

  export let reports: Report[] = [];
  // The map shows everything loaded, not just the paginated grid slice
  export let mapReports: Report[] = [];
  export let loading = false;
  export let showMap = false;
  export let sortBy = 'recent';
  export let sortOptions: { value: string; label: string }[] = [];
  export let hasMore = false;
  export let remaining = 0;
  export let votedIds: Set<string> = new Set();
  export let soundEnabled = true;

  export let onVote: (id: string | number) => void = () => {};
  export let onSelect: (data: Report) => void = () => {};
  export let onReport: () => void = () => {};
  export let onLoadMore: () => void = () => {};
  export let onSortChange: (value: string) => void = () => {};
  export let onToggleMap: (show: boolean) => void = () => {};
</script>

<section id="collection" class="scroll-mt-16" aria-labelledby="collection-heading">
  <div class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
    <div class="flex flex-wrap items-end justify-between gap-6">
      <div>
        <SectionHeading eyebrow="The collection" headingId="collection-heading" title="All potholes" subtitle="Every one was found the hard way, by someone driving over it" />
      </div>
      <div class="flex flex-wrap gap-2">
        {#if !showMap}
          <div class="flex flex-wrap rounded-full bg-raised p-1" role="group" aria-label="Sort potholes">
            {#each sortOptions as option (option.value)}
              <button
                type="button"
                on:click={() => onSortChange(option.value)}
                aria-pressed={sortBy === option.value}
                class="h-9 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign
                  {sortBy === option.value ? 'bg-card text-ink shadow-[0_1px_3px_rgb(var(--shadow)/0.12)]' : 'text-ink-2 hover:text-ink'}"
              >
                {option.label}
              </button>
            {/each}
          </div>
        {/if}
        <div class="flex rounded-full bg-raised p-1" role="group" aria-label="View">
          {#each [{ map: false, label: 'Grid', icon: LayoutGrid }, { map: true, label: 'Map', icon: MapIcon }] as view}
            <button
              type="button"
              on:click={() => onToggleMap(view.map)}
              aria-pressed={showMap === view.map}
              class="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign
                {showMap === view.map ? 'bg-card text-ink shadow-[0_1px_3px_rgb(var(--shadow)/0.12)]' : 'text-ink-2 hover:text-ink'}"
            >
              <svelte:component this={view.icon} size={16} strokeWidth={2} aria-hidden="true" />
              {view.label}
            </button>
          {/each}
        </div>
      </div>
    </div>

    <div class="mt-10">
      {#if showMap}
        <div class="h-[70vh] overflow-hidden rounded-[28px] ring-1 ring-ink/5">
          <MapView reports={mapReports.length ? mapReports : reports} />
        </div>
      {:else if loading}
        <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-5" role="status" aria-label="Loading potholes">
          {#each Array(6) as _}
            <div class="rounded-[20px] bg-card p-2 ring-1 ring-ink/5">
              <div class="shimmer aspect-[4/3] rounded-[14px] bg-raised"></div>
              <div class="space-y-3 p-3">
                <div class="shimmer h-5 w-2/3 rounded bg-raised"></div>
                <div class="shimmer h-10 rounded bg-raised"></div>
              </div>
            </div>
          {/each}
        </div>
      {:else if reports.length === 0}
        <div class="rounded-[28px] border-2 border-dashed border-ink/10 px-6 py-20 text-center">
          <h3 class="font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">No potholes yet</h3>
          <p class="mt-3 text-ink-2">Either the roads are perfect, or nobody has reported one yet</p>
          <button
            type="button"
            on:click={onReport}
            class="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-gallery transition-colors hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign focus-visible:ring-offset-2"
          >
            <Camera size={18} strokeWidth={2} aria-hidden="true" />
            Report the first one
          </button>
        </div>
      {:else}
        <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-5">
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

        {#if hasMore}
          <div class="mt-14 text-center">
            <button
              type="button"
              on:click={onLoadMore}
              class="h-12 rounded-full bg-card px-6 font-semibold ring-1 ring-ink/10 transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
            >
              Show more <span class="font-normal text-ink-3 tabular-nums">({remaining} left)</span>
            </button>
          </div>
        {/if}
      {/if}
    </div>
  </div>
</section>
