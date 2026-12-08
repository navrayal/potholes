<script lang="ts">
  import { Map as MapIcon } from 'lucide-svelte';
  import MapView from './MapView.svelte';
  import SectionHeading from './SectionHeading.svelte';
  import { reveal } from '$lib/actions/reveal';
  import { stateOf, type Report } from '$lib/stores';

  // A still, non-interactive preview of the full map, with the link on to it
  export let reports: Report[] = [];

  $: reportCount = reports.length;
  $: stateCount = new Set(
    reports.map(r => stateOf(r.location)).filter((s): s is string => s !== null)
  ).size;
</script>

<section class="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16" aria-labelledby="map-teaser-heading" use:reveal>
  <div class="border-b-2 border-ink/10 pb-6">
    <SectionHeading
      eyebrow="02 / The map"
      headingId="map-teaser-heading"
      title="Where they are"
      subtitle="{reportCount} {reportCount === 1 ? 'pothole' : 'potholes'} across {stateCount} {stateCount === 1 ? 'state' : 'states'}."
    />
  </div>

  <div class="relative mt-10">
    <!-- Not interactive on purpose: the page scrolls over it and screen readers skip it -->
    <div class="h-72 pointer-events-none sm:h-96" aria-hidden="true">
      <MapView {reports} interactive={false} />
    </div>
    <a
      href="/map"
      class="absolute bottom-4 right-4 inline-flex h-12 items-center gap-2 border-2 border-ink bg-sign px-5 font-mono text-sm font-bold text-ink shadow-[4px_4px_0_rgb(var(--ink))] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[rgb(var(--gallery))]"
    >
      <MapIcon size={18} strokeWidth={2.5} aria-hidden="true" />
      Open the map
    </a>
  </div>
</section>
