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

<section class="mx-auto w-full max-w-[1440px] px-5 py-12 sm:px-8 sm:py-16" aria-labelledby="map-teaser-heading" use:reveal>
  <SectionHeading
    number="03"
    eyebrow="On the map"
    headingId="map-teaser-heading"
    title="Where they are"
    subtitle="{reportCount} {reportCount === 1 ? 'pothole' : 'potholes'} across {stateCount} {stateCount === 1 ? 'state' : 'states'}."
  />

  <div class="relative mt-10 overflow-hidden border-[1.5px] border-tar bg-[#E2DDD0] shadow-[4px_4px_0_rgb(var(--tar))]">
    <!-- Not interactive on purpose: the page scrolls over it and screen readers skip it -->
    <div class="pointer-events-none h-72 sm:h-96" aria-hidden="true">
      <MapView {reports} interactive={false} />
    </div>
    <!-- Top corner on phones, so it doesn't cover the map credit in the bottom corner -->
    <a
      href="/map"
      class="btn-sign absolute right-4 top-4 h-11 px-4 text-sm hover:bg-tar hover:text-sign sm:bottom-4 sm:top-auto sm:h-12 sm:px-5"
    >
      <MapIcon size={18} strokeWidth={2.5} aria-hidden="true" />
      Open the map
    </a>
  </div>
</section>
