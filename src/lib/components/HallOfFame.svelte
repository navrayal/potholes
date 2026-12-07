<script lang="ts">
  import PodiumCard from './PodiumCard.svelte';
  import SectionHeading from './SectionHeading.svelte';
  import { reveal } from '$lib/actions/reveal';
  import type { Report } from '$lib/stores';

  export let awards: { kind: 'old' | 'deep' | 'new'; data: Report }[];
  export let onSelect: (data: Report) => void = () => {};
</script>

<section class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 sm:py-16" aria-labelledby="fame-heading" use:reveal>
  <div class="grid gap-8 rounded-[28px] bg-card p-6 ring-1 ring-ink/5 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-14">
    <div>
      <SectionHeading eyebrow="The awards" headingId="fame-heading" title="Hall of Fame" subtitle="Awards nobody asked for, chosen fairly by the numbers" />
    </div>
    <ol class="divide-y divide-ink/5">
      {#each awards as award (award.kind)}
        <li>
          <PodiumCard kind={award.kind} data={award.data} onSelect={onSelect} />
        </li>
      {/each}
    </ol>
  </div>
</section>
