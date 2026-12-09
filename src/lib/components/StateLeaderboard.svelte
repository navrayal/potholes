<script lang="ts">
  import SectionHeading from './SectionHeading.svelte';
  import { reveal } from '$lib/actions/reveal';

  export let states: { state: string; potholes: number; hits: number }[];
</script>

<section
  class="mx-auto w-full max-w-[1440px] px-5 py-12 sm:px-8 sm:py-16"
  aria-labelledby="states-heading"
  use:reveal
>
  <div class="flex flex-wrap items-start gap-10">
    <div class="min-w-0 flex-1 basis-80">
      <SectionHeading number="04" eyebrow="Leaderboard" headingId="states-heading" title="Bumpiest states" subtitle="Ranked by how many times people have hit their potholes" />
    </div>

    <ol class="tactile-card min-w-0 flex-[1_1_520px] px-4 py-1 sm:px-6">
      {#each states as row, i (row.state)}
        <li class="flex items-center gap-3 border-b border-ink/15 py-3.5 last:border-0">
          <span class="w-8 flex-none font-mono text-sm font-bold tabular text-ink-3" aria-hidden="true">0{i + 1}</span>
          <span class="min-w-0 flex-1">
            <span class="block truncate font-display text-lg sm:text-xl">{row.state}</span>
            <span class="block font-mono text-xs uppercase tracking-wider text-ink-3">{row.potholes} {row.potholes === 1 ? 'pothole' : 'potholes'}</span>
          </span>
          <span class="flex-none text-right">
            <span class="font-mono text-3xl font-bold leading-none tabular text-cone">{row.hits.toLocaleString('en-IN')}</span>
            <span class="ml-1 font-mono text-xs uppercase text-ink-3">{row.hits === 1 ? 'hit' : 'hits'}</span>
          </span>
        </li>
      {/each}
    </ol>
  </div>
</section>
