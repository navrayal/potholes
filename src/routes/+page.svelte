<script lang="ts">
  import { onMount } from 'svelte';
  import { browser } from '$app/environment';
  import { Camera, LayoutGrid, Map as MapIcon, ArrowRight } from 'lucide-svelte';
  import ModeToggle from '$lib/components/ModeToggle.svelte';
  import ReportCard from '$lib/components/ReportCard.svelte';
  import PodiumCard from '$lib/components/PodiumCard.svelte';
  import UploadModal from '$lib/components/UploadModal.svelte';
  import DetailModal from '$lib/components/DetailModal.svelte';
  import MapView from '$lib/components/MapView.svelte';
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
  const FAN = [
    { x: '0%', r: '-2deg', z: 30 },
    { x: '-44%', r: '-8deg', z: 20 },
    { x: '44%', r: '7deg', z: 10 }
  ];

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

  <!-- Report button within thumb reach on phones -->
  <button
    type="button"
    on:click={() => localShowUpload = true}
    class="fixed inset-x-5 z-30 flex h-14 items-center justify-center gap-2 rounded-full bg-ink font-semibold text-gallery shadow-[0_12px_32px_-8px_rgb(var(--shadow)/0.5)] transition-transform active:scale-[0.98] sm:hidden"
    style="bottom: calc(1rem + env(safe-area-inset-bottom));"
  >
    <Camera size={18} strokeWidth={2} aria-hidden="true" />
    Report a pothole
  </button>

  <main class="flex-1 overflow-x-clip">
    <!-- Hero -->
    <section class="mx-auto grid w-full max-w-6xl items-center gap-8 px-5 pb-20 pt-12 sm:px-8 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10 lg:pb-28">
      <div>
        <h1 class="font-display text-[2.75rem] font-bold leading-[1] tracking-[-0.035em] sm:text-[4.25rem]">
          Every pothole deserves its moment of
          <span class="relative inline-block">
            fame
            <svg class="absolute -bottom-2 left-0 h-3 w-full text-sign sm:-bottom-3 sm:h-4" viewBox="0 0 120 14" preserveAspectRatio="none" fill="none" aria-hidden="true">
              <path d="M2 9C22 3 38 13 60 7S100 3 118 8" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
            </svg>
          </span>
        </h1>
        <p class="mt-7 max-w-md text-lg leading-relaxed text-ink-2">
          Photograph the ones you keep hitting, rate how deep they go, and find out how many of your neighbours hit them too.
        </p>
        <div class="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
          <button
            type="button"
            on:click={() => localShowUpload = true}
            class="hidden h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-gallery transition-colors hover:bg-ink/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign focus-visible:ring-offset-2 sm:inline-flex"
          >
            <Camera size={18} strokeWidth={2} aria-hidden="true" />
            Report a pothole
          </button>
          <a href="#collection" class="group inline-flex items-center gap-1.5 font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign">
            Browse the potholes
            <ArrowRight size={18} strokeWidth={2} class="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </a>
        </div>
        {#if !localLoading && localReports.length > 0}
          <p class="mt-10 text-sm text-ink-3">
            <span class="font-semibold tabular-nums text-ink">{totalHits.toLocaleString('en-IN')}</span> hits logged on
            <span class="font-semibold tabular-nums text-ink">{exhibitCount}</span> {exhibitCount === '1' ? 'pothole' : 'potholes'} so far
          </p>
        {/if}
      </div>

      <!-- The three most hit potholes, fanned out like photos on a table -->
      <div class="relative isolate mx-auto h-[300px] w-full max-w-[560px] sm:h-[460px]">
        <div class="pointer-events-none absolute left-1/2 top-1/2 h-[130%] w-[130%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(var(--sign)/0.32),rgb(var(--sign)/0.1)_55%,transparent)] blur-2xl dark:bg-[radial-gradient(closest-side,rgb(var(--sign)/0.28),rgb(var(--sign)/0.08)_55%,transparent)]" aria-hidden="true"></div>
        {#each podium.length ? podium : [null, null, null] as item, i}
          {@const pose = FAN[i]}
          <svelte:element
            this={item ? 'button' : 'div'}
            type={item ? 'button' : undefined}
            on:click={() => item && (localSelectedPothole = item)}
            role={item ? undefined : 'presentation'}
            class="absolute left-1/2 top-1/2 w-[48%] max-w-[290px] sm:w-[56%] rounded-[20px] bg-card p-2 text-left shadow-[0_2px_4px_rgb(var(--shadow)/0.04),0_24px_48px_-16px_rgb(var(--shadow)/0.28)] ring-1 ring-ink/5 transition-transform duration-300 ease-out [transform:translate(-50%,-50%)_translateX(var(--x))_rotate(var(--r))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign
              [z-index:var(--z)] {item ? 'hover:z-40 focus-visible:z-40 hover:[transform:translate(-50%,-50%)_translateX(var(--x))_rotate(var(--r))_scale(1.1)] focus-visible:[transform:translate(-50%,-50%)_translateX(var(--x))_rotate(var(--r))_scale(1.1)]' : 'motion-safe:animate-pulse'}"
            style="--x: {pose.x}; --r: {pose.r}; --z: {pose.z};"
          >
            {#if item}
              <div class="relative overflow-hidden rounded-[14px]">
                <img src={imageAt(item.image_url, 580, 700)} alt="" class="aspect-[5/6] w-full bg-raised object-cover" />
                <span class="absolute left-2.5 top-2.5 rounded-full bg-card/95 px-2.5 py-1 text-xs font-semibold text-ink shadow-sm">#{i + 1} most hit</span>
              </div>
              <span class="flex flex-col gap-0.5 px-2 pb-1.5 pt-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                <span class="truncate font-display text-base font-semibold sm:text-lg tracking-[-0.01em]">{getDisplayLocation(item.location)}</span>
                <span class="flex-shrink-0 text-sm font-semibold tabular-nums text-sign-ink">{item.votes.toLocaleString('en-IN')} hits</span>
              </span>
            {:else}
              <div class="aspect-[5/6] rounded-[14px] bg-raised"></div>
              <div class="mx-2 mb-1.5 mt-3 h-5 w-2/3 rounded bg-raised"></div>
            {/if}
          </svelte:element>
        {/each}
      </div>
    </section>

    <!-- Hall of Fame -->
    {#if awards.length > 0}
      <section class="mx-auto w-full max-w-6xl px-5 sm:px-8" aria-labelledby="fame-heading">
        <div class="grid gap-8 rounded-[28px] bg-card p-6 ring-1 ring-ink/5 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-14">
          <div>
            <h2 id="fame-heading" class="font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">Hall of Fame</h2>
            <p class="mt-3 max-w-xs text-ink-2">Awards nobody asked for, chosen fairly by the numbers</p>
          </div>
          <ol class="divide-y divide-ink/5">
            {#each awards as award (award.kind)}
              <li>
                <PodiumCard kind={award.kind} data={award.data} onSelect={(d: Report) => localSelectedPothole = d} />
              </li>
            {/each}
          </ol>
        </div>
      </section>
    {/if}

    <!-- State leaderboard -->
    {#if states.length >= 2}
      <section class="mx-auto mt-5 w-full max-w-6xl px-5 sm:px-8" aria-labelledby="states-heading">
        <div class="grid gap-8 rounded-[28px] bg-card p-6 ring-1 ring-ink/5 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-14">
          <div>
            <h2 id="states-heading" class="font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">Bumpiest states</h2>
            <p class="mt-3 max-w-xs text-ink-2">Ranked by how many times people have hit their potholes</p>
          </div>
          <ol class="space-y-6 self-center">
            {#each states as row, i (row.state)}
              <li>
                <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span class="flex items-baseline gap-3">
                    <span class="w-5 text-sm font-semibold tabular-nums text-ink-3">{i + 1}</span>
                    <span class="font-display text-xl font-semibold tracking-[-0.015em]">{row.state}</span>
                  </span>
                  <span class="pl-8 text-sm tabular-nums text-ink-2 sm:pl-0">
                    <span class="font-semibold text-ink">{row.hits.toLocaleString('en-IN')}</span> {row.hits === 1 ? 'hit' : 'hits'}
                    · {row.potholes} {row.potholes === 1 ? 'pothole' : 'potholes'}
                  </span>
                </div>
                <div class="ml-8 mt-2.5 h-2 overflow-hidden rounded-full bg-ink/5" aria-hidden="true">
                  <div class="h-full rounded-full bg-sign" style="width: {Math.max(4, (row.hits / topStateHits) * 100)}%"></div>
                </div>
              </li>
            {/each}
          </ol>
        </div>
      </section>
    {/if}

    <!-- All potholes -->
    <section id="collection" class="scroll-mt-16" aria-labelledby="collection-heading">
      <div class="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
        <div class="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 id="collection-heading" class="font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">All potholes</h2>
            <p class="mt-3 max-w-md text-ink-2">Every one was found the hard way, by someone driving over it</p>
          </div>
          <div class="flex flex-wrap gap-2">
            {#if !localShowMap}
              <div class="flex flex-wrap rounded-full bg-raised p-1" role="group" aria-label="Sort potholes">
                {#each sortOptions as option}
                  <button
                    type="button"
                    on:click={() => sortBy = option.value}
                    aria-pressed={sortBy === option.value}
                    class="h-9 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign
                      {sortBy === option.value ? 'bg-card text-ink shadow-[0_1px_3px_rgb(var(--shadow)/0.12)]' : 'text-ink-2 hover:text-ink'}"
                  >
                    {option.label}
                  </button>
                {/each}
              </div>
            {/if}
            <div class="flex rounded-full bg-raised p-1" role="group" aria-label="View">
              {#each [{ map: false, label: 'Grid', icon: LayoutGrid }, { map: true, label: 'Map', icon: MapIcon }] as view}
                <button
                  type="button"
                  on:click={() => localShowMap = view.map}
                  aria-pressed={localShowMap === view.map}
                  class="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign
                    {localShowMap === view.map ? 'bg-card text-ink shadow-[0_1px_3px_rgb(var(--shadow)/0.12)]' : 'text-ink-2 hover:text-ink'}"
                >
                  <svelte:component this={view.icon} size={16} strokeWidth={2} aria-hidden="true" />
                  {view.label}
                </button>
              {/each}
            </div>
          </div>
        </div>

        <div class="mt-10">
          {#if localShowMap}
            <div class="h-[70vh] overflow-hidden rounded-[28px] ring-1 ring-ink/5">
              <MapView reports={localReports} />
            </div>
          {:else if localLoading}
            <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-5" role="status" aria-label="Loading potholes">
              {#each Array(6) as _}
                <div class="rounded-[20px] bg-card p-2 ring-1 ring-ink/5 motion-safe:animate-pulse">
                  <div class="aspect-[4/3] rounded-[14px] bg-raised"></div>
                  <div class="space-y-3 p-3">
                    <div class="h-5 w-2/3 rounded bg-raised"></div>
                    <div class="h-10 rounded bg-raised"></div>
                  </div>
                </div>
              {/each}
            </div>
          {:else if localReports.length === 0}
            <div class="rounded-[28px] border-2 border-dashed border-ink/10 px-6 py-20 text-center">
              <h3 class="font-display text-3xl font-bold tracking-[-0.02em]">No potholes yet</h3>
              <p class="mt-3 text-ink-2">Either the roads are perfect, or nobody has reported one yet</p>
              <button
                type="button"
                on:click={() => localShowUpload = true}
                class="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-gallery transition-colors hover:bg-ink/85"
              >
                <Camera size={18} strokeWidth={2} aria-hidden="true" />
                Report the first one
              </button>
            </div>
          {:else}
            <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-5">
              {#each visibleReports as p (p.id)}
                <ReportCard
                  data={p}
                  onVote={() => handleVote(p.id)}
                  voted={votedIds.has(String(p.id))}
                  onSelect={(d: Report) => localSelectedPothole = d}
                  soundEnabled={localSoundEnabled}
                />
              {/each}
            </div>

            {#if hasMore}
              <div class="mt-14 text-center">
                <button
                  type="button"
                  on:click={loadMore}
                  class="h-12 rounded-full bg-card px-6 font-semibold ring-1 ring-ink/10 transition-colors hover:bg-raised"
                >
                  Show more <span class="font-normal text-ink-3 tabular-nums">({localReports.length - visibleCount} left)</span>
                </button>
              </div>
            {/if}
          {/if}
        </div>
      </div>
    </section>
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
