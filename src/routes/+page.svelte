<script lang="ts">
  import { onMount } from 'svelte';
  import { browser } from '$app/environment';
  import { Camera } from 'lucide-svelte';
  import SiteHeader from '$lib/components/SiteHeader.svelte';
  import Hero from '$lib/components/Hero.svelte';
  import StatsBand from '$lib/components/StatsBand.svelte';
  import HallOfFame from '$lib/components/HallOfFame.svelte';
  import StateLeaderboard from '$lib/components/StateLeaderboard.svelte';
  import CollectionSection from '$lib/components/CollectionSection.svelte';
  import UploadModal from '$lib/components/UploadModal.svelte';
  import DetailModal from '$lib/components/DetailModal.svelte';
  import Toast from '$lib/components/Toast.svelte';

  import {
    SUPABASE_URL, SUPABASE_ANON_KEY, getDisplayLocation, getSizeFromSeverity, formatHits, imageAt, shareUrl, loadVotedIds, rankStates, sortReports, type Report
  } from '$lib/stores';
  import { fetchAllReports, normalizeRow, sendVote } from '$lib/api';
  import { darkMode, applyTheme } from '$lib/theme';
  import type { PageData } from './$types';

  // origin, plus the pothole a shared link points at (looked up in +page.ts)
  export let data: PageData;

  // Link preview text and image: the shared pothole's own, or the site's
  $: shared = data.shared;
  $: pageTitle = shared
    ? `Pothole at ${getDisplayLocation(shared.location)} | MarkMyPothole`
    : 'MarkMyPothole - Every pothole deserves its moment of fame';
  $: pageDescription = shared
    ? `${getSizeFromSeverity(shared.severity).note} ${formatHits(shared.votes)}.`
    : 'Photograph the potholes you keep hitting, rate how deep they go, and see how many of your neighbours hit them too.';
  // JPEG, since some apps don't show WebP or AVIF previews
  $: pageImage = shared ? imageAt(shared.image_url, 1200, 630).replace('f_auto', 'f_jpg') : `${data.origin}/og.png`;
  $: pageUrl = shared ? shareUrl(data.origin, shared.id) : `${data.origin}/`;
  
  // Persisted preferences
  let localSoundEnabled = true;

  // State
  let localReports: Report[] = [];
  let localLoading = true;
  let localShowUpload = false;
  let localShowMap = false;
  let localSelectedPothole: Report | null = null;
  
  // Load more / pagination
  // The gallery shows the first 9 (three full rows) until "View all" is pressed
  let visibleCount = 9;
  let hasMore = false;
  
  // Vote tracking (prevent double voting)
  let votedIds: Set<string> = new Set();
  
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
  
  // Sort options
  type SortOption = 'recent' | 'votes' | 'severity' | 'oldest' | 'nearest';
  const sortOptions: { value: SortOption; label: string }[] = [
    { value: 'recent', label: 'Newest' },
    { value: 'votes', label: 'Most hit' },
    { value: 'severity', label: 'Deepest' },
    { value: 'nearest', label: 'Nearest' },
    { value: 'oldest', label: 'Longest on display' }
  ];
  let sortBy: SortOption = 'votes';

  // The user's position, for the "Nearest" sort
  let userCoords: { lat: number; lng: number } | null = null;
  let locating = false;

  function requestLocation() {
    if (locating || userCoords) return;
    if (!browser || !navigator.geolocation) {
      showToast('Location unavailable. Showing most hit instead.', 'error');
      sortBy = 'votes';
      return;
    }
    locating = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        userCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        locating = false;
      },
      () => {
        locating = false;
        showToast('Location unavailable. Showing most hit instead.', 'error');
        if (sortBy === 'nearest') sortBy = 'votes';
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  }


  const timeOf = (r: Report) => new Date(r.created_at).getTime();

  // The report that wins a comparison; null when there are none
  function pickBest(list: Report[], beats: (a: Report, b: Report) => boolean): Report | null {
    return list.reduce<Report | null>((best, r) => (!best || beats(r, best) ? r : best), null);
  }

  $: star = pickBest(localReports, (a, b) => a.votes > b.votes);
  $: longest = pickBest(localReports, (a, b) => timeOf(a) < timeOf(b));
  $: deepest = pickBest(localReports, (a, b) => a.severity > b.severity || (a.severity === b.severity && a.votes > b.votes));
  $: newest = pickBest(localReports, (a, b) => timeOf(a) > timeOf(b));
  $: awards = [
    { kind: 'old' as const, data: longest },
    { kind: 'deep' as const, data: deepest },
    { kind: 'new' as const, data: newest }
  ].filter((a): a is { kind: 'old' | 'deep' | 'new'; data: Report } => a.data !== null);

  $: totalHits = localReports.reduce((sum, r) => sum + (r.votes || 0), 0);
  // The three most hit potholes, shown fanned out in the hero
  $: podium = [...localReports].sort((a, b) => b.votes - a.votes).slice(0, 3);

  // Deepest severity on display, for the stats band
  $: deepestLabel = deepest ? getSizeFromSeverity(deepest.severity).label : '';
  $: deepestLevel = deepest ? getSizeFromSeverity(deepest.severity).level : 0;

  // The phone's floating report button hides while the hero (with its own
  // full-width CTA) is on screen, and slides in once it scrolls away
  let heroVisible = true;

  // States ranked by hits, for the leaderboard
  $: states = rankStates(localReports).slice(0, 5);
  $: topStateHits = Math.max(1, states[0]?.hits ?? 0);
  // Only the latest 100 are loaded, so past that the real total is unknown
  $: exhibitCount = localReports.length >= 100 ? '100+' : String(localReports.length);

  // Sorted reports based on selected option
  $: sortedReports = sortReports(localReports, sortBy, userCoords);

  // Ask for the user's position the first time they sort by distance
  $: if (sortBy === 'nearest' && !userCoords) requestLocation();
  
  $: visibleReports = sortedReports.slice(0, visibleCount);
  $: hasMore = sortedReports.length > visibleCount;
  
  function showAll() {
    visibleCount = Infinity;
  }

  // Remember the chosen sort; 'nearest' is never stored or restored, since
  // restoring it would prompt for the location on page load
  function handleSortChange(value: string) {
    sortBy = value as SortOption;
    if (browser && sortBy !== 'nearest') localStorage.setItem('gallerySort', sortBy);
  }
  
  // Keyboard shortcuts
  function handleKeydown(e: KeyboardEvent) {
    // Ignore if typing in input
    if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
    
    switch (e.key.toLowerCase()) {
      case 'm':
        if (!localShowUpload && !localSelectedPothole) {
          localShowMap = !localShowMap;
        }
        break;
      case 'u':
        if (!localSelectedPothole) {
          localShowUpload = !localShowUpload;
        }
        break;
      case 'escape':
        localShowUpload = false;
        localSelectedPothole = null;
        break;
      case 'd':
        if (!localShowUpload && !localSelectedPothole) {
          applyTheme(!$darkMode);
        }
        break;
    }
  }
  
  // Offline caching
  const CACHE_KEY = 'cached_reports';
  
  function cacheReports(reports: Report[]) {
    if (browser) {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        data: reports,
        timestamp: Date.now()
      }));
    }
  }
  
  function loadCachedReports(): Report[] | null {
    if (!browser) return null;
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;
    try {
      const { data } = JSON.parse(cached);
      // Always return cached data for instant UI, fresh data loads in background
      return data;
    } catch {}
    return null;
  }
  
  onMount(() => {
    // Load preferences from localStorage
    if (browser) {
      const savedSound = localStorage.getItem('soundEnabled');
      const savedSort = localStorage.getItem('gallerySort');

      if (savedSound !== null) localSoundEnabled = savedSound === 'true';
      if (savedSort && savedSort !== 'nearest' && sortOptions.some(o => o.value === savedSort)) {
        sortBy = savedSort as SortOption;
      }
      votedIds = loadVotedIds(localStorage.getItem('votedIds'), localStorage.getItem('voteCounts'));

      // Open the upload form straight from a shared report link, then drop
      // the param so a refresh does not reopen it
      const params = new URLSearchParams(window.location.search);
      if (params.get('report') === '1') {
        localShowUpload = true;
        params.delete('report');
        const query = params.toString();
        window.history.replaceState({}, '', window.location.pathname + (query ? `?${query}` : ''));
      }
    }
    
    // Load cached reports first for instant display
    const cached = loadCachedReports();
    if (cached && cached.length > 0) {
      localReports = cached;
      localLoading = false;
    }

    // Check for deep link ID immediately
    if (browser) {
      const params = new URLSearchParams(window.location.search);
      const sharedId = params.get('pothole') || params.get('id');
      if (sharedId) {
        handleDeepLink(sharedId);
      }
    }
    
    loadPotholes();
    
    // Supabase Realtime subscription
    let realtimeChannel: any = null;
    if (SUPABASE_URL && SUPABASE_ANON_KEY) {
      setupRealtime();
    }
    
    async function handleDeepLink(sharedId: string) {
      // Use the copy the server already fetched, then the cached list, then ask the API
      let found = data.shared && String(data.shared.id) === String(sharedId)
        ? data.shared
        : localReports.find(r => String(r.id) === String(sharedId));
      if (found && !localReports.some(r => String(r.id) === String(found?.id))) {
        localReports = [found, ...localReports];
      }

      if (!found) {
        try {
          const res = await fetch(`${SUPABASE_URL}/rest/v1/potholes?id=eq.${encodeURIComponent(sharedId)}&select=id,location,votes,image_url,created_at,severity`, {
            headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
          });
          if (res.ok) {
            const rows = await res.json();
            if (rows && rows.length > 0) {
              found = normalizeRow(rows[0]);
              if (!localReports.some(r => r.id === (found as Report).id)) {
                localReports = [found, ...localReports];
              }
            }
          }
        } catch (err) {
          console.error("[Deep Link] Fetch failed:", err);
        }
      }

      if (found) {
        localSelectedPothole = found;
        window.history.replaceState({}, '', window.location.pathname);
      } else {
        showToast('Shared pothole not found', 'error');
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
    
    async function setupRealtime() {
      try {
        const { createClient } = await import('@supabase/supabase-js');
        const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        
        realtimeChannel = supabase
          .channel('potholes-changes')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'potholes' }, (payload: any) => {
            if (payload.eventType === 'INSERT') {
              const newReport = normalizeRow(payload.new);
              if (!localReports.some(r => r.id === newReport.id)) {
                localReports = [newReport, ...localReports];
                showToast('New pothole reported!', 'info');
              }
            } else if (payload.eventType === 'UPDATE') {
              localReports = localReports.map((r): Report => 
                r.id === payload.new.id ? { ...r, votes: payload.new.votes } : r
              );
            } else if (payload.eventType === 'DELETE') {
              localReports = localReports.filter(r => r.id !== payload.old.id);
            }
          })
          .subscribe();
      } catch (err) {
        console.warn('Realtime subscription failed, falling back to polling:', err);
      }
    }
    
    return () => {
      if (realtimeChannel) realtimeChannel.unsubscribe();
    };
  });

  // Persist preferences
  $: if (browser) {
    localStorage.setItem('soundEnabled', String(localSoundEnabled));
  }
  
  async function loadPotholes() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      localLoading = false;
      return;
    }

    try {
      const reports = await fetchAllReports();
      // A failed request comes back empty; keep whatever the cache already showed
      if (reports.length > 0) {
        localReports = reports;
        // Cache for offline use
        cacheReports(localReports);
      }
    } catch (err) {
      console.error('Error loading potholes:', err);
      showToast('Failed to load reports. Please try again.', 'error');
    } finally {
      localLoading = false;
    }
  }

  
  function saveVotedIds() {
    if (browser) localStorage.setItem('votedIds', JSON.stringify([...votedIds]));
  }

  // Add (or with -1, take back) a vote on the page before the server confirms it
  function bumpVotes(id: string, by: number) {
    // Supabase ids arrive as numbers; compare as strings so the optimistic
    // bump always matches (a failed match silently skipped the count update)
    localReports = localReports.map(r => (String(r.id) === String(id) ? { ...r, votes: r.votes + by } : r));
    if (localSelectedPothole && String(localSelectedPothole.id) === String(id)) {
      localSelectedPothole = { ...localSelectedPothole, votes: localSelectedPothole.votes + by };
    }
  }

  // One vote per pothole per browser
  async function handleVote(id: string) {
    const key = String(id);
    if (votedIds.has(key)) {
      showToast("You've already hit this one. Once is enough.", 'info');
      return;
    }

    votedIds = new Set(votedIds).add(key);
    saveVotedIds();
    bumpVotes(id, 1);

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    const ok = await sendVote(key);

    // The vote did not count, so undo it and let the person try again
    if (!ok) {
      votedIds.delete(key);
      votedIds = new Set(votedIds);
      saveVotedIds();
      bumpVotes(id, -1);
      showToast("Your vote didn't go through. Try again.", 'error');
    }
  }
  
  function handleCreate(newReport: Report) {
    if (localReports.some(r => r.id === newReport.id)) return;
    localReports = [newReport, ...localReports];
    localShowUpload = false;
    showToast('Pothole reported successfully!', 'success');
  }
</script>

<svelte:window on:keydown={handleKeydown} />

<svelte:head>
  <title>{pageTitle}</title>
  <meta name="description" content={pageDescription} />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="MarkMyPothole" />
  <meta property="og:title" content={pageTitle} />
  <meta property="og:description" content={pageDescription} />
  <meta property="og:image" content={pageImage} />
  <meta property="og:url" content={pageUrl} />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<div class="flex min-h-screen flex-col bg-gallery text-ink">
  <SiteHeader onReport={() => localShowUpload = true} />

  <!-- Report button within thumb reach on phones, hidden while the hero CTA is visible -->
  <button
    type="button"
    on:click={() => localShowUpload = true}
    class="fixed inset-x-5 z-30 flex h-14 items-center justify-center gap-2 border-2 border-ink bg-sign font-bold text-ink shadow-[0_6px_0_rgb(var(--ink))] transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[rgb(var(--gallery))] active:translate-y-[2px] active:shadow-none sm:hidden
      {heroVisible ? 'pointer-events-none translate-y-4 opacity-0' : 'translate-y-0 opacity-100'}"
    style="bottom: calc(1rem + env(safe-area-inset-bottom));"
    aria-hidden={heroVisible}
    tabindex={heroVisible ? -1 : 0}
  >
    <Camera size={18} strokeWidth={2} aria-hidden="true" />
    Report a pothole
  </button>

  <main class="flex-1 overflow-x-clip">

    <!-- Hero -->
    <Hero
      {podium}
      totalHits={totalHits}
      {exhibitCount}
      loading={localLoading}
      onReport={() => localShowUpload = true}
      onSelect={(d: Report) => localSelectedPothole = d}
      onVisibleChange={(v: boolean) => heroVisible = v}
    />

    <StatsBand potholes={exhibitCount} hits={totalHits} deepest={deepestLabel} {deepestLevel} bumpiestState={states[0]?.state ?? ''} />

    <!-- All potholes -->
    <CollectionSection
      reports={visibleReports}
      mapReports={localReports}
      loading={localLoading}
      showMap={localShowMap}
      {sortBy}
      {sortOptions}
      {hasMore}
      remaining={sortedReports.length - visibleReports.length}
      {votedIds}
      soundEnabled={localSoundEnabled}
      locating={sortBy === 'nearest' && !userCoords}
      onVote={(id: string | number) => handleVote(String(id))}
      onSelect={(d: Report) => localSelectedPothole = d}
      onReport={() => localShowUpload = true}
      onShowAll={showAll}
      onSortChange={handleSortChange}
      onToggleMap={(v: boolean) => localShowMap = v}
    />

    <!-- Hall of Fame -->
    {#if awards.length > 0}
      <HallOfFame {awards} onSelect={(d: Report) => localSelectedPothole = d} />
    {/if}

    <!-- State leaderboard -->
    {#if states.length >= 2}
      <StateLeaderboard {states} {topStateHits} />
    {/if}
  </main>

  <!-- Extra bottom space on phones keeps the footer above the report button -->
  <footer class="border-t-2 border-ink bg-ink text-sm text-gallery/70">
    <div class="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 pb-28 pt-10 sm:flex-row sm:justify-between sm:px-8 sm:pb-10">
      <div>
        <p class="font-display text-lg font-bold text-gallery">The potholes never close</p>
        <p class="mt-1.5 max-w-lg">Run by residents, not by any government body. All content is crowdsourced. I take no responsibility for image accuracy, authenticity, or ownership.</p>
      </div>
      <p class="font-mono text-[13px] sm:text-right">
        Built with
        {#each [
          { name: 'Svelte', url: 'https://svelte.dev' },
          { name: 'Supabase', url: 'https://supabase.com' },
          { name: 'Cloudinary', url: 'https://cloudinary.com' },
          { name: 'TensorFlow.js', url: 'https://www.tensorflow.org/js' },
          { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org' }
        ] as tech, i}
          {i > 0 ? ', ' : ''}<a href={tech.url} target="_blank" rel="noopener noreferrer" class="underline decoration-sign/60 underline-offset-2 hover:text-gallery">{tech.name}</a>
        {/each}
      </p>
      <p class="font-mono text-[13px] text-gallery/50 sm:w-full sm:text-right">
        <kbd class="text-gallery/80">[M]</kbd> map · <kbd class="text-gallery/80">[U]</kbd> upload · <kbd class="text-gallery/80">[D]</kbd> dark
      </p>
    </div>
  </footer>

  <!-- Modals -->
  {#if localShowUpload}
    <UploadModal 
      onClose={() => localShowUpload = false}
      onCreate={handleCreate}
    />
  {/if}

  {#if localSelectedPothole}
    <DetailModal 
      data={localSelectedPothole}
      onClose={() => localSelectedPothole = null}
      onVote={() => localSelectedPothole && handleVote(localSelectedPothole.id)}
      voted={votedIds.has(String(localSelectedPothole.id))}
      soundEnabled={localSoundEnabled}
    />
  {/if}

  <!-- Toast Notifications -->
  {#each toasts as toast (toast.id)}
    <Toast 
      message={toast.message} 
      type={toast.type} 
      onClose={() => removeToast(toast.id)} 
    />
  {/each}

</div>
