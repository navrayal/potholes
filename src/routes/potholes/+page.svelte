<script lang="ts">
  import { onMount, onDestroy, tick } from 'svelte';
  import { browser } from '$app/environment';
  import { ChevronDown } from 'lucide-svelte';
  import SiteHeader from '$lib/components/SiteHeader.svelte';
  import ReportCard from '$lib/components/ReportCard.svelte';
  import DetailModal from '$lib/components/DetailModal.svelte';
  import Toast from '$lib/components/Toast.svelte';
  import { SUPABASE_URL, SUPABASE_ANON_KEY, loadVotedIds, getVoterId, type Report } from '$lib/stores';
  import { fetchReportPage, sendVote, PAGE_SIZE, type PageSort } from '$lib/api';

  const sortOptions: { value: PageSort; label: string }[] = [
    { value: 'recent', label: 'Newest' },
    { value: 'votes', label: 'Most hit' },
    { value: 'severity', label: 'Deepest' },
    { value: 'oldest', label: 'Longest on display' }
  ];
  let sortBy: PageSort = 'votes';

  // The register, loaded PAGE_SIZE rows at a time
  let items: Report[] = [];
  let loadingMore = false;
  let endReached = false;
  let loadError = false;
  // Bumped on every sort change so responses from an older sort are ignored
  let requestSeq = 0;

  let sentinel: HTMLDivElement;
  let observer: IntersectionObserver | null = null;

  // Vote tracking (prevent double voting), shared with the home page
  let votedIds: Set<string> = new Set();
  let selected: Report | null = null;
  let soundEnabled = true;

  // Toast notifications
  let toasts: { id: number; message: string; type: 'success' | 'error' | 'info' }[] = [];
  let toastId = 0;

  function showToast(message: string, type: 'success' | 'error' | 'info' = 'info') {
    const id = ++toastId;
    toasts = [...toasts, { id, message, type }];
  }

  function removeToast(id: number) {
    toasts = toasts.filter(t => t.id !== id);
  }

  async function loadNext() {
    if (loadingMore || endReached || loadError) return;
    const seq = requestSeq;
    loadingMore = true;
    loadError = false;
    try {
      // Keep fetching while the sentinel is still within reach of the viewport
      while (seq === requestSeq && !endReached && !loadError) {
        let page: Report[];
        try {
          page = await fetchReportPage(sortBy, items.length);
        } catch {
          loadError = true;
          break;
        }
        if (seq !== requestSeq) return;
        const seen = new Set(items.map(r => String(r.id)));
        items = [...items, ...page.filter(r => !seen.has(String(r.id)))];
        // Let Svelte render the new cards before measuring where the sentinel is
        await tick();
        if (seq !== requestSeq) return;
        if (page.length < PAGE_SIZE) {
          endReached = true;
          break;
        }
        if (!sentinel || sentinel.getBoundingClientRect().top > window.innerHeight + 600) break;
      }
    } finally {
      if (seq === requestSeq) {
        loadingMore = false;
        // Re-arm the observer so it fires a fresh initial callback; without this
        // it can stay silent while the sentinel remains intersecting across batches
        if (observer && sentinel && !endReached && !loadError) {
          observer.unobserve(sentinel);
          observer.observe(sentinel);
        }
      }
    }
  }

  // Start over from the top in the current sort order
  async function resetList() {
    requestSeq++;
    // Jump to the top instantly (the global smooth scroll would animate and
    // land mid-page once the list collapses), before clearing the items
    if (browser) window.scrollTo({ top: 0, behavior: 'instant' });
    items = [];
    endReached = false;
    loadError = false;
    loadingMore = false;
    // Let the empty list render so the first load measures the sentinel at the top
    await tick();
    loadNext();
  }

  function handleSortChange(value: string) {
    const next = value as PageSort;
    if (next === sortBy || !sortOptions.some(o => o.value === next)) return;
    sortBy = next;
    resetList();
  }

  function retry() {
    loadError = false;
    loadNext();
  }

  function saveVotedIds() {
    if (browser) localStorage.setItem('votedIds', JSON.stringify([...votedIds]));
  }

  // Add (or with -1, take back) a vote on the page before the server confirms it
  function bumpVotes(id: string | number, by: number) {
    const key = String(id);
    items = items.map(r => (String(r.id) === key ? { ...r, votes: r.votes + by } : r));
    if (selected && String(selected.id) === key) {
      selected = { ...selected, votes: selected.votes + by };
    }
  }

  // One vote per pothole per browser
  async function handleVote(id: string | number) {
    const key = String(id);
    if (votedIds.has(key)) {
      showToast("You've already hit this one. Once is enough.", 'info');
      return;
    }

    votedIds = new Set(votedIds).add(key);
    saveVotedIds();
    bumpVotes(id, 1);

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    const result = await sendVote(key, getVoterId(localStorage));
    if (result === 'counted') return;

    // Not counted: take the hit back off the total
    bumpVotes(id, -1);
    // Already counted for this browser, so the button stays marked as voted
    if (result === 'already') {
      showToast("You've already hit this one. Once is enough.", 'info');
      return;
    }
    // Limited or failed, so unmark it and let the person try again later
    votedIds.delete(key);
    votedIds = new Set(votedIds);
    saveVotedIds();
    showToast(
      result === 'limited'
        ? 'Lots of hits from your network on this one today. Try again tomorrow.'
        : "Your vote didn't go through. Try again.",
      'error'
    );
  }

  onMount(() => {
    if (browser) {
      const savedSound = localStorage.getItem('soundEnabled');
      if (savedSound !== null) soundEnabled = savedSound === 'true';
      votedIds = loadVotedIds(localStorage.getItem('votedIds'), localStorage.getItem('voteCounts'));
    }
    observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) loadNext();
      },
      { rootMargin: '600px' }
    );
    observer.observe(sentinel);
    resetList();
  });

  onDestroy(() => {
    observer?.disconnect();
  });
</script>

<svelte:head>
  <title>All potholes · MarkMyPothole</title>
</svelte:head>

<div class="flex min-h-screen flex-col road-page bg-gallery text-ink">
  <SiteHeader />

  <main class="flex-1">
    <!-- Page intro -->
    <div class="mx-auto w-full max-w-6xl px-5 pt-12 sm:px-8 sm:pt-16">
      <p class="text-xs font-bold uppercase tracking-[0.28em] text-sign-ink">The register</p>
      <h1 class="mt-2 text-4xl font-black tracking-[-0.025em] sm:text-5xl">All potholes</h1>
      <p class="mt-3 max-w-md text-ink-2">Every pothole reported so far. Scroll to keep going.</p>
    </div>

    <!-- Sticky toolbar under the header -->
    <div class="sticky top-16 z-20 mt-8 border-b-2 border-ink/15 bg-gallery/90 backdrop-blur">
      <div class="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-5 sm:px-8">
        <div class="flex items-center gap-2">
          <label for="register-sort" class="text-sm font-semibold text-ink-2">Sort by</label>
          <span class="relative inline-flex">
            <select
              id="register-sort"
              value={sortBy}
              on:change={e => handleSortChange(e.currentTarget.value)}
              class="h-9 appearance-none rounded-md border-2 border-ink/15 bg-card pl-3 pr-8 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
            >
              {#each sortOptions as option (option.value)}
                <option value={option.value}>{option.label}</option>
              {/each}
            </select>
            <ChevronDown size={16} aria-hidden="true" class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-2" />
          </span>
        </div>
        <p class="text-[13px] tabular-nums text-ink-3">Showing {items.length}</p>
      </div>
    </div>

    <!-- The register -->
    <div class="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8">
      <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {#each items as p (p.id)}
          <ReportCard
            data={p}
            onVote={() => handleVote(p.id)}
            voted={votedIds.has(String(p.id))}
            onSelect={(d: Report) => selected = d}
            {soundEnabled}
          />
        {/each}
        {#if loadingMore}
          {#each Array(3) as _}
            <div class="overflow-hidden rounded-lg border-2 border-ink/15 bg-card dark:border-white/10" aria-hidden="true">
              <div class="skeleton-photo shimmer aspect-[4/3]"></div>
            </div>
          {/each}
        {/if}
      </div>
      {#if loadingMore}
        <p class="sr-only" role="status">Loading more potholes</p>
      {/if}

      {#if loadError}
        <div class="mt-12 text-center">
          <p class="text-2xl font-extrabold tracking-[-0.02em]">Couldn't load more.</p>
          <button
            type="button"
            on:click={retry}
            class="mt-6 inline-flex h-11 items-center gap-2 rounded-md border-2 border-ink bg-card px-5 text-sm font-bold text-ink shadow-[4px_4px_0_rgb(var(--ink))] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
          >
            Try again
          </button>
        </div>
      {:else if endReached}
        <p class="mt-12 text-center text-[13px] text-ink-3">That's every pothole. For now.</p>
      {/if}

      <!-- Watched for infinite scroll -->
      <div bind:this={sentinel} aria-hidden="true"></div>
    </div>
  </main>

  {#if selected}
    <DetailModal
      data={selected}
      onClose={() => selected = null}
      onVote={() => selected && handleVote(selected.id)}
      voted={votedIds.has(String(selected.id))}
      {soundEnabled}
    />
  {/if}

  {#each toasts as toast (toast.id)}
    <Toast
      message={toast.message}
      type={toast.type}
      onClose={() => removeToast(toast.id)}
    />
  {/each}
</div>
