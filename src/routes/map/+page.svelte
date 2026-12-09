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

<div class="flex min-h-screen flex-col road-page bg-gallery text-ink">
  <SiteHeader />

  <main class="flex flex-1 flex-col">
    <div class="mx-auto flex w-full max-w-6xl items-baseline justify-between gap-4 px-5 pt-8 sm:px-8">
      <h1 class="text-3xl font-black tracking-[-0.025em] sm:text-4xl">Pothole map</h1>
      <p class="text-[13px] tabular-nums text-ink-3">{reports.length} potholes</p>
    </div>

    <div class="mx-auto w-full max-w-6xl flex-1 px-5 py-6 sm:px-8">
      {#if loading}
        <p class="flex h-[calc(100dvh-10rem)] min-h-[420px] items-center justify-center text-sm text-ink-3" role="status">Loading the map…</p>
      {:else if failed}
        <p class="flex h-[calc(100dvh-10rem)] min-h-[420px] items-center justify-center text-center text-ink-2">Couldn't load the map. Try again later.</p>
      {:else}
        <div class="h-[calc(100dvh-10rem)] min-h-[420px] overflow-hidden rounded-lg border-2 border-ink dark:border-white/15">
          <MapView {reports} />
        </div>
      {/if}
    </div>
  </main>
</div>
