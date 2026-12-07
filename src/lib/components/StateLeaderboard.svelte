<script lang="ts">
  import SectionHeading from './SectionHeading.svelte';
  import { reveal } from '$lib/actions/reveal';

  export let states: { state: string; potholes: number; hits: number }[];
  export let topStateHits: number;

  let inview = false;
</script>

<section
  class="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24"
  aria-labelledby="states-heading"
  use:reveal={{ onVisible: () => (inview = true) }}
>
  <div class="flex flex-wrap items-end justify-between gap-6 border-b-2 border-ink/10 pb-6">
    <SectionHeading eyebrow="03 / By region" headingId="states-heading" title="Bumpiest states" subtitle="Ranked by how many times people have hit their potholes" />
  </div>

  <ol class="mt-10 divide-y-2 divide-ink/10 {inview ? 'is-inview' : ''}">
    {#each states as row, i (row.state)}
      <li class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 py-4 sm:gap-6">
        <span
          class="flex h-8 w-8 flex-shrink-0 items-center justify-center border-2 font-mono text-xs font-bold tabular-nums {i < 3 ? 'border-ink bg-sign text-ink' : 'border-ink/15 bg-raised text-ink-2'}"
          aria-hidden="true"
        >{i + 1}</span>
        <div class="min-w-0">
          <span class="block truncate font-display text-base font-bold uppercase tracking-[-0.01em]">{row.state}</span>
          <div class="mt-2 h-2.5 bg-ink/10" aria-hidden="true">
            <div
              class="stat-bar h-full bg-sign"
              style="--w: {Math.max(4, (row.hits / topStateHits) * 100)}%; --bar-delay: {i * 90}ms;"
            ></div>
          </div>
        </div>
        <span class="text-right font-mono text-xs tabular-nums text-ink-2">
          <span class="block font-bold text-ink">{row.hits.toLocaleString('en-IN')}</span>
          <span class="block">{row.potholes} {row.potholes === 1 ? 'pothole' : 'potholes'}</span>
        </span>
      </li>
    {/each}
  </ol>
</section>
