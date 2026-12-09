<script lang="ts">
  import SectionHeading from './SectionHeading.svelte';
  import PodiumCard from './PodiumCard.svelte';
  import { reveal } from '$lib/actions/reveal';
  import type { Award } from '$lib/stores';

  export let awards: Award[];
  export let onSelect: (data: Award['data']) => void = () => {};
</script>

<section class="asphalt" aria-labelledby="fame-heading" use:reveal>
  <div class="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
    <SectionHeading number="03" onDark headingId="fame-heading" title="Hall of Fame" subtitle="Awards nobody asked for, chosen fairly by the numbers" />
    <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {#each awards as award (award.kind)}
        <PodiumCard kind={award.kind} data={award.data} onSelect={onSelect} />
      {/each}
    </div>
  </div>
</section>
