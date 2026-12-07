<script lang="ts">
  import SectionHeading from './SectionHeading.svelte';
  import { reveal } from '$lib/actions/reveal';

  export let states: { state: string; potholes: number; hits: number }[];
  export let topStateHits: number;

  let inview = false;
</script>

<section
  class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 sm:py-16"
  aria-labelledby="states-heading"
  use:reveal={{ onVisible: () => (inview = true) }}
>
  <div class="grid gap-8 rounded-[28px] bg-card p-6 ring-1 ring-ink/5 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-14">
    <div>
      <SectionHeading eyebrow="By region" headingId="states-heading" title="Bumpiest states" subtitle="Ranked by how many times people have hit their potholes" />
    </div>
    <ol class="space-y-6 self-center {inview ? 'is-inview' : ''}">
      {#each states as row, i (row.state)}
        <li>
          <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span class="flex items-baseline gap-3">
              <span
                class="flex h-7 w-7 flex-shrink-0 items-center justify-center self-center rounded-full text-sm font-bold tabular-nums {i < 3 ? 'bg-sign text-gallery' : 'bg-raised text-ink-2'}"
                aria-hidden="true"
              >{i + 1}</span>
              <span class="font-display text-xl font-semibold tracking-[-0.015em]">{row.state}</span>
            </span>
            <span class="pl-8 text-sm tabular-nums text-ink-2 sm:pl-0">
              <span class="font-semibold text-ink">{row.hits.toLocaleString('en-IN')}</span> {row.hits === 1 ? 'hit' : 'hits'}
              · {row.potholes} {row.potholes === 1 ? 'pothole' : 'potholes'}
            </span>
          </div>
          <div class="ml-10 mt-2.5 h-2 overflow-hidden rounded-full bg-ink/5" aria-hidden="true">
            <div
              class="stat-bar h-full rounded-full bg-sign"
              style="--w: {Math.max(4, (row.hits / topStateHits) * 100)}%; --bar-delay: {i * 90}ms;"
            ></div>
          </div>
        </li>
      {/each}
    </ol>
  </div>
</section>
