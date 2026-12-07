<script lang="ts">
  import { onMount } from 'svelte';
  import { browser } from '$app/environment';
  import { Camera } from 'lucide-svelte';
  import ModeToggle from '$lib/components/ModeToggle.svelte';
  import Hero from '$lib/components/Hero.svelte';
  import Ticker from '$lib/components/Ticker.svelte';
  import StatsBand from '$lib/components/StatsBand.svelte';
  import HallOfFame from '$lib/components/HallOfFame.svelte';
  import StateLeaderboard from '$lib/components/StateLeaderboard.svelte';
  import CollectionSection from '$lib/components/CollectionSection.svelte';
  import UploadModal from '$lib/components/UploadModal.svelte';
  import DetailModal from '$lib/components/DetailModal.svelte';
  import Toast from '$lib/components/Toast.svelte';
  import Logo from '$lib/components/Logo.svelte';

  import { 
    SUPABASE_URL, SUPABASE_ANON_KEY, getDisplayLocation, getSizeFromSeverity, formatHits, imageAt, shareUrl, loadVotedIds, rankStates, type Report
  } from '$lib/stores';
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

  // Light or dark theme; app.html applies the saved one before first paint
  let isDark = false;

  function setTheme(dark: boolean) {
    isDark = dark;
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#12100e' : '#faf7f2');
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }
  
  // State
  let localReports: Report[] = [];
  let localLoading = true;
  let localShowUpload = false;
  let localShowMap = false;
  let localSelectedPothole: Report | null = null;
  
  // Load more / pagination
  let visibleCount = 10;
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
  type SortOption = 'recent' | 'votes' | 'severity' | 'oldest';
  const sortOptions: { value: SortOption; label: string }[] = [
    { value: 'recent', label: 'Newest' },
    { value: 'votes', label: 'Most hit' },
    { value: 'severity', label: 'Deepest' },
    { value: 'oldest', label: 'Longest on display' }
  ];
  let sortBy: SortOption = 'recent';


  // Analytics tracking
  function trackEvent(event: string, data?: Record<string, any>) {
    console.log(`[Analytics] ${event}`, data);
    // Future: Send to analytics service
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

  // Ticker: the eight most-hit potholes
  $: tickerItems = [...localReports]
    .sort((a, b) => b.votes - a.votes)
    .slice(0, 8)
    .map((r) => ({ label: getDisplayLocation(r.location), hits: r.votes }));

  // Deepest severity on display, for the stats band
  $: deepestLabel = deepest ? getSizeFromSeverity(deepest.severity).label : '';

  // The phone's floating report button hides while the hero (with its own
  // full-width CTA) is on screen, and slides in once it scrolls away
  let heroVisible = true;

  // States ranked by hits, for the leaderboard
  $: states = rankStates(localReports).slice(0, 5);
  $: topStateHits = Math.max(1, states[0]?.hits ?? 0);

  // Only the latest 100 are loaded, so past that the real total is unknown
  $: exhibitCount = localReports.length >= 100 ? '100+' : String(localReports.length);
  
  // Sorted reports based on selected option
  $: sortedReports = [...localReports].sort((a, b) => {
    if (sortBy === 'votes') return b.votes - a.votes;
    if (sortBy === 'severity') return (b.severity || 0) - (a.severity || 0);
    if (sortBy === 'oldest') return timeOf(a) - timeOf(b);
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
  
  $: visibleReports = sortedReports.slice(0, visibleCount);
  $: hasMore = sortedReports.length > visibleCount;
  
  function loadMore() {
    visibleCount += 10;
    trackEvent('load_more', { count: visibleCount });
  }
  
  // Keyboard shortcuts
  function handleKeydown(e: KeyboardEvent) {
    // Ignore if typing in input
    if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
    
    switch (e.key.toLowerCase()) {
      case 'm':
        if (!localShowUpload && !localSelectedPothole) {
          localShowMap = !localShowMap;
          trackEvent('keyboard_shortcut', { key: 'm', action: 'toggle_map' });
        }
        break;
      case 'u':
        if (!localSelectedPothole) {
          localShowUpload = !localShowUpload;
          trackEvent('keyboard_shortcut', { key: 'u', action: 'toggle_upload' });
        }
        break;
      case 'escape':
        localShowUpload = false;
        localSelectedPothole = null;
        break;
      case 'd':
        if (!localShowUpload && !localSelectedPothole) {
          setTheme(!isDark);
          trackEvent('keyboard_shortcut', { key: 'd', action: 'toggle_theme' });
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
      const savedSort = localStorage.getItem('sortBy') as SortOption;
      
      isDark = document.documentElement.classList.contains('dark');
      if (savedSound !== null) localSoundEnabled = savedSound === 'true';
      if (sortOptions.some(o => o.value === savedSort)) sortBy = savedSort;
      votedIds = loadVotedIds(localStorage.getItem('votedIds'), localStorage.getItem('voteCounts'));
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
            const data = await res.json();
            if (data && data.length > 0) {
              let item = data[0];
              let loc = item.location;
              try {
                if (typeof loc === 'string' && loc.startsWith('{')) loc = JSON.parse(loc);
              } catch (e) {}
              found = { ...item, location: loc };
              if (found && !localReports.some(r => r.id === (found as Report).id)) {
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
              let loc = payload.new.location;
              try { if (typeof loc === 'string' && loc.startsWith('{')) loc = JSON.parse(loc); } catch {}
              const newReport = { ...payload.new, location: loc };
              if (!localReports.some(r => r.id === newReport.id)) {
                localReports = [newReport, ...localReports];
                showToast('New pothole reported!', 'info');
                trackEvent('realtime_insert', { id: newReport.id });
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
    
    // Fallback polling removed to prevent overwriting optimistic updates
    // const interval = setInterval(loadPotholes, 30000);
    
    trackEvent('page_view');
    
    return () => {
      // clearInterval(interval);
      if (realtimeChannel) realtimeChannel.unsubscribe();
    };
  });

  // Persist preferences
  $: if (browser) {
    localStorage.setItem('soundEnabled', String(localSoundEnabled));
  }
  $: if (browser) {
    localStorage.setItem('sortBy', sortBy);
  }
  
  async function loadPotholes() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      localLoading = false;
      return;
    }

    try {
      const [recentRes, topRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/potholes?select=id,location,votes,image_url,created_at,severity&order=created_at.desc&limit=100`, {
          headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
        }),
        fetch(`${SUPABASE_URL}/rest/v1/potholes?select=id,location,votes,image_url,created_at,severity&order=votes.desc&limit=3`, {
          headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${SUPABASE_ANON_KEY}` }
        })
      ]);
      
      if (recentRes.ok && topRes.ok) {
        const recentData = await recentRes.json();
        const topData = await topRes.json();
        
        const merged = [...recentData, ...topData];
        const uniqueMap = new Map();
        
        merged.forEach((item: any) => {
          let loc = item.location;
          try {
            if (typeof loc === 'string' && loc.startsWith('{')) loc = JSON.parse(loc);
          } catch (e) {}
          if (!uniqueMap.has(item.id)) {
            uniqueMap.set(item.id, { ...item, location: loc });
          }
        });

        localReports = Array.from(uniqueMap.values()).sort((a, b) => 
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        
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
    localReports = localReports.map(r => (r.id === id ? { ...r, votes: r.votes + by } : r));
    if (localSelectedPothole && localSelectedPothole.id === id) {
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
    let ok = false;
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/vote-pothole`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ id })
      });
      ok = res.ok;
    } catch {}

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
  <header class="sticky top-0 z-30 border-b border-ink/5 bg-gallery/85 backdrop-blur-md">
    <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
      <a href="/" class="flex min-w-0 items-center gap-2.5">
        <Logo size="28" className="flex-shrink-0" />
        <span class="truncate font-display text-xl font-bold tracking-[-0.02em]">MarkMyPothole</span>
      </a>
      <div class="flex items-center gap-2">
        <button
          type="button"
          on:click={() => localShowUpload = true}
          class="hidden h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-gallery transition-colors hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign focus-visible:ring-offset-2 sm:flex"
        >
          <Camera size={16} strokeWidth={2} aria-hidden="true" />
          Report a pothole
        </button>
        <ModeToggle dark={isDark} onToggle={() => setTheme(!isDark)} />
      </div>
    </div>
  </header>

  <!-- Report button within thumb reach on phones, hidden while the hero CTA is visible -->
  <button
    type="button"
    on:click={() => localShowUpload = true}
    class="fixed inset-x-5 z-30 flex h-14 items-center justify-center gap-2 rounded-full bg-ink font-semibold text-gallery shadow-[0_12px_32px_-8px_rgb(var(--shadow)/0.5)] transition-all duration-300 active:scale-[0.98] sm:hidden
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

    <Ticker items={tickerItems} />

    {#if !localLoading && localReports.length > 0}
      <StatsBand potholes={exhibitCount} hits={totalHits} deepest={deepestLabel} bumpiestState={states[0]?.state ?? ''} />
    {/if}

    <!-- Hall of Fame -->
    {#if awards.length > 0}
      <HallOfFame {awards} onSelect={(d: Report) => localSelectedPothole = d} />
    {/if}

    <!-- State leaderboard -->
    {#if states.length >= 2}
      <StateLeaderboard {states} {topStateHits} />
    {/if}

    <!-- All potholes -->
    <CollectionSection
      reports={visibleReports}
      mapReports={localReports}
      loading={localLoading}
      showMap={localShowMap}
      {sortBy}
      {sortOptions}
      {hasMore}
      remaining={localReports.length - visibleCount}
      {votedIds}
      soundEnabled={localSoundEnabled}
      onVote={(id: string | number) => handleVote(String(id))}
      onSelect={(d: Report) => localSelectedPothole = d}
      onReport={() => localShowUpload = true}
      onLoadMore={loadMore}
      onSortChange={(v: string) => sortBy = v as SortOption}
      onToggleMap={(v: boolean) => localShowMap = v}
    />
  </main>

  <!-- Extra bottom space on phones keeps the footer above the report button -->
  <footer class="border-t border-ink/5 text-sm text-ink-3">
    <div class="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 pb-28 pt-10 sm:flex-row sm:justify-between sm:px-8 sm:pb-10">
      <div>
        <p class="font-display text-lg font-semibold text-ink">The potholes never close</p>
        <p class="mt-1.5 max-w-lg">Run by residents, not by any government body. All content is crowdsourced. I take no responsibility for image accuracy, authenticity, or ownership.</p>
      </div>
      <p class="sm:text-right">
        Built with
        {#each [
          { name: 'Svelte', url: 'https://svelte.dev' },
          { name: 'Supabase', url: 'https://supabase.com' },
          { name: 'Cloudinary', url: 'https://cloudinary.com' },
          { name: 'TensorFlow.js', url: 'https://www.tensorflow.org/js' },
          { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org' }
        ] as tech, i}
          {i > 0 ? ', ' : ''}<a href={tech.url} target="_blank" rel="noopener noreferrer" class="underline decoration-ink/20 underline-offset-2 hover:text-ink">{tech.name}</a>
        {/each}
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
