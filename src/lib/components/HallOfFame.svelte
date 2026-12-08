<script lang="ts">
  import SectionHeading from './SectionHeading.svelte';
  import PodiumCard from './PodiumCard.svelte';
  import { reveal } from '$lib/actions/reveal';
  import type { Award } from '$lib/stores';

  export let awards: Award[];
  export let onSelect: (data: Award['data']) => void = () => {};
</script>

<section class="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16" aria-labelledby="fame-heading" use:reveal>
  <div class="flex flex-wrap items-end justify-between gap-6 border-b-2 border-ink/10 pb-6">
    <SectionHeading eyebrow="03 / The awards" headingId="fame-heading" title="Hall of Fame" subtitle="Awards nobody asked for, chosen fairly by the numbers" />
  </div>
  <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
    {#each awards as award (award.kind)}
      <PodiumCard kind={award.kind} data={award.data} onSelect={onSelect} />
    {/each}
  </div>
</section>
