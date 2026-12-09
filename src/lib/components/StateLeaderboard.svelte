<script lang="ts">
  import SectionHeading from './SectionHeading.svelte';
  import { reveal } from '$lib/actions/reveal';

  export let states: { state: string; potholes: number; hits: number }[];
</script>

<section
  class="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16"
  aria-labelledby="states-heading"
  use:reveal
>
  <div class="flex flex-wrap items-start gap-10">
    <div class="min-w-0 flex-1 basis-80">
      <SectionHeading number="04" headingId="states-heading" title="Bumpiest states" subtitle="Ranked by how many times people have hit their potholes" />
    </div>

    <!-- An asphalt highway board, dark in both themes -->
    <ol class="road-board min-w-0 flex-[1_1_520px] px-4 py-2 sm:px-7 sm:py-3">
      {#each states as row, i (row.state)}
        <li class="flex items-center gap-3 border-b-2 border-road-line py-3.5 last:border-0">
          <span class="w-5 flex-none text-base sm:w-7 text-chalk" aria-hidden="true">{i + 1}</span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-lg font-extrabold sm:text-xl">{row.state}</span>
            <span class="block text-[13px] text-chalk">{row.potholes} {row.potholes === 1 ? 'pothole' : 'potholes'}</span>
          </span>
          <span class="flex-none text-right">
            <span class="font-display text-4xl font-black leading-none tabular-nums text-sign">{row.hits.toLocaleString('en-IN')}</span>
            <span class="ml-1 text-sm text-chalk">{row.hits === 1 ? 'hit' : 'hits'}</span>
          </span>
        </li>
      {/each}
    </ol>
  </div>
</section>
