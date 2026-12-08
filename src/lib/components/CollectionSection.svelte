<script lang="ts">
  import { Camera, ChevronDown, LayoutGrid, Map as MapIcon } from 'lucide-svelte';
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
  export let onShowAll: () => void = () => {};
  export let onSortChange: (value: string) => void = () => {};
  export let onToggleMap: (show: boolean) => void = () => {};
  // True while the browser is fixing the user's position for the "Nearest" sort
  export let locating = false;
</script>

<section id="collection" class="scroll-mt-16" aria-labelledby="collection-heading">
  <div class="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
    <div class="border-b-2 border-ink/10 pb-6">
      <SectionHeading eyebrow="01 / The register" headingId="collection-heading" title="All potholes" subtitle="Every one was found the hard way, by someone driving over it" />
      <!-- Toolbar line: sort filters on the left, Grid/Map on the right -->
      <div class="mt-6 flex flex-wrap items-center justify-between gap-2">
        {#if !showMap}
          <div class="flex items-center gap-2">
            <label for="sort-by" class="text-sm font-semibold text-ink-2">Sort by</label>
            <span class="relative inline-flex">
              <select
                id="sort-by"
                value={sortBy}
                on:change={e => onSortChange(e.currentTarget.value)}
                class="h-9 appearance-none rounded-none border-2 border-ink/15 bg-card pl-3 pr-8 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
              >
                {#each sortOptions as option (option.value)}
                  <option value={option.value}>{option.label}</option>
                {/each}
              </select>
              <ChevronDown size={16} aria-hidden="true" class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-2" />
            </span>
          </div>
        {/if}
        <div class="ml-auto flex border-2 border-ink/15" role="group" aria-label="View">
        {#each [{ map: false, label: 'Grid', icon: LayoutGrid }, { map: true, label: 'Map', icon: MapIcon }] as view}
          <button
            type="button"
            on:click={() => onToggleMap(view.map)}
            aria-pressed={showMap === view.map}
            class="flex h-9 items-center gap-1.5 border-r-2 border-ink/15 px-3.5 font-mono text-sm font-bold transition-colors last:border-r-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign
              {showMap === view.map ? 'bg-ink text-gallery' : 'text-ink-2 hover:text-ink'}"
          >
            <svelte:component this={view.icon} size={14} strokeWidth={2.5} aria-hidden="true" />
            {view.label}
          </button>
        {/each}
        </div>
      </div>
    </div>

    <div class="mt-10">
      {#if locating}
        <p class="mb-6 font-mono text-[13px] font-bold text-sign-ink" role="status">Fixing your position…</p>
      {/if}
      {#if showMap}
        <div class="h-[70vh] border-2 border-ink/15">
          <MapView reports={mapReports.length ? mapReports : reports} />
        </div>
      {:else if loading}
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

        {#if hasMore}
          <div class="mt-14 text-center">
            <button
              type="button"
              on:click={onShowAll}
              class="inline-flex h-12 items-center gap-2 border-2 border-ink bg-card px-5 font-mono text-sm font-bold text-ink shadow-[4px_4px_0_rgb(var(--ink))] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
            >
              View all
              <span class="font-normal tabular-nums opacity-60">({remaining} more)</span>
            </button>
          </div>
        {/if}
      {/if}
    </div>
  </div>
</section>
