<script lang="ts">
  import { onMount } from 'svelte';
  import SiteHeader from '$lib/components/SiteHeader.svelte';
  import MapView from '$lib/components/MapView.svelte';
  import { fetchAllReports } from '$lib/api';
  import type { Report } from '$lib/stores';

  let reports: Report[] = [];
  let loading = true;
  let failed = false;

  onMount(async () => {
    try {
      reports = await fetchAllReports();
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  });
</script>

<svelte:head>
  <title>Map · MarkMyPothole</title>
</svelte:head>

<div class="flex min-h-screen flex-col bg-gallery text-ink">
  <SiteHeader />

  <main class="flex flex-1 flex-col">
    <div class="mx-auto flex w-full max-w-[1440px] items-end justify-between gap-4 px-5 pt-8 sm:px-8">
      <div>
        <p class="eyebrow text-interstate dark:text-[#5FBF8F]">Shaded by count</p>
        <h1 class="mt-1 text-3xl leading-[0.95] sm:text-4xl">Pothole map</h1>
      </div>
      <p class="border-[1.5px] border-tar bg-card px-2.5 py-1 font-mono text-xs font-bold uppercase tabular text-ink dark:border-white/20">{reports.length} potholes</p>
    </div>

    <div class="mx-auto w-full max-w-[1440px] flex-1 px-5 py-6 sm:px-8">
      {#if loading}
        <p class="flex h-[calc(100dvh-11rem)] min-h-[420px] items-center justify-center font-mono text-sm text-ink-3" role="status">Loading the map…</p>
      {:else if failed}
        <p class="flex h-[calc(100dvh-11rem)] min-h-[420px] items-center justify-center text-center text-ink-2">Couldn't load the map. Try again later.</p>
      {:else}
        <div class="h-[calc(100dvh-11rem)] min-h-[420px] overflow-hidden border-[1.5px] border-tar bg-[#E2DDD0] shadow-[4px_4px_0_rgb(var(--tar))]">
          <MapView {reports} />
        </div>
      {/if}
    </div>
  </main>
</div>
