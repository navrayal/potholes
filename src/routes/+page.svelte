<script lang="ts">
  import { onMount } from 'svelte';
  import { browser } from '$app/environment';
  import { goto } from '$app/navigation';
  import { Camera } from 'lucide-svelte';
  import SiteHeader from '$lib/components/SiteHeader.svelte';
  import Hero from '$lib/components/Hero.svelte';
  import StatsBand from '$lib/components/StatsBand.svelte';
  import FreshSection from '$lib/components/FreshSection.svelte';
  import MapTeaser from '$lib/components/MapTeaser.svelte';
  import HallOfFame from '$lib/components/HallOfFame.svelte';
  import StateLeaderboard from '$lib/components/StateLeaderboard.svelte';
  import UploadModal from '$lib/components/UploadModal.svelte';
  import DetailModal from '$lib/components/DetailModal.svelte';
  import Toast from '$lib/components/Toast.svelte';

  import {
    SUPABASE_URL, SUPABASE_ANON_KEY, getDisplayLocation, getSizeFromSeverity, formatHits, imageAt, shareUrl, loadVotedIds, getVoterId, rankStates, oldestOpenDays, countSince, pickAwards, type Report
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
  let localSelectedPothole: Report | null = null;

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

  $: totalHits = localReports.reduce((sum, r) => sum + (r.votes || 0), 0);
  // The most hit potholes: the top three stand on the Hall of Fame podium, the fourth feeds its tip
  $: leaders = [...localReports].sort((a, b) => b.votes - a.votes).slice(0, 4);
  $: podium = leaders.slice(0, 3);

  // The Hall of Fame awards, leaving out the potholes the podium and "Fresh off the road" already show
  $: awards = pickAwards(localReports, new Set([...podium, ...freshReports].map(r => String(r.id))));

  // Deepest severity on display, for the stats band
  $: deepest = localReports.reduce<Report | null>(
    (best, r) => (!best || r.severity > best.severity || (r.severity === best.severity && r.votes > best.votes) ? r : best),
    null
  );
  $: deepestName = deepest ? getSizeFromSeverity(deepest.severity).name : '';
  $: deepestLevel = deepest ? getSizeFromSeverity(deepest.severity).level : 0;

  // The newest reports for the front page, and the stats band numbers
  $: freshReports = localReports.slice(0, 6);
  $: oldestOpen = oldestOpenDays(localReports);
  $: newThisWeek = countSince(localReports, 7);

  // The phone's floating report button hides while the hero (with its own
  // full-width CTA) is on screen, and slides in once it scrolls away
  let heroVisible = true;

  // States ranked by hits, for the leaderboard
  $: states = rankStates(localReports).slice(0, 5);
  // Every report is loaded, so this is the real total
  $: exhibitCount = localReports.length.toLocaleString('en-IN');

  // Keyboard shortcuts
  function handleKeydown(e: KeyboardEvent) {
    // Ignore if typing in input
    if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;

    switch (e.key.toLowerCase()) {
      case 'm':
        if (!localShowUpload && !localSelectedPothole) {
          goto('/map');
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

      if (savedSound !== null) localSoundEnabled = savedSound === 'true';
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
    class="fixed inset-x-5 z-30 flex h-14 items-center justify-center gap-2 border-[1.5px] border-tar bg-sign font-extrabold text-tar shadow-[3px_3px_0_rgb(var(--tar))] transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[rgb(var(--gallery))] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none sm:hidden
      {heroVisible ? 'pointer-events-none translate-y-4 opacity-0' : 'translate-y-0 opacity-100'}"
    style="bottom: calc(1rem + env(safe-area-inset-bottom));"
    aria-hidden={heroVisible}
    tabindex={heroVisible ? -1 : 0}
  >
    <Camera size={18} strokeWidth={2} aria-hidden="true" />
    Report a pothole
  </button>

  <main class="flex-1 overflow-x-clip">

    <!-- Hero, with the depth cross-section -->
    <Hero
      reports={localReports}
      totalHits={totalHits}
      {exhibitCount}
      loading={localLoading}
      onReport={() => localShowUpload = true}
      onVisibleChange={(v: boolean) => heroVisible = v}
    />

    <!-- Hall of Fame: the podium and the awards -->
    {#if leaders.length >= 3 || awards.length > 0}
      <HallOfFame
        {leaders}
        {awards}
        {votedIds}
        soundEnabled={localSoundEnabled}
        onVote={(id: string | number) => handleVote(String(id))}
        onSelect={(d: Report) => localSelectedPothole = d}
      />
    {/if}

    <StatsBand oldestOpen={oldestOpen} {newThisWeek} deepest={deepestName} {deepestLevel} bumpiestState={states[0]?.state ?? ''} />

    <!-- The newest reports -->
    <FreshSection
      reports={freshReports}
      total={exhibitCount}
      loading={localLoading}
      {votedIds}
      soundEnabled={localSoundEnabled}
      onVote={(id: string | number) => handleVote(String(id))}
      onSelect={(d: Report) => localSelectedPothole = d}
      onReport={() => localShowUpload = true}
    />

    <!-- Map teaser -->
    <MapTeaser reports={localReports} />

    <!-- State leaderboard -->
    {#if states.length >= 2}
      <StateLeaderboard {states} />
    {/if}
  </main>

  <!-- Extra bottom space on phones keeps the footer above the report button -->
  <footer class="border-t-[1.5px] border-tar bg-card text-sm text-ink-2 dark:border-white/20">
    <div class="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-5 pb-28 pt-10 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:px-8 sm:pb-10">
      <div class="sm:max-w-lg">
        <p class="font-display text-xl text-ink">Drive slow. Report what you hit.</p>
        <p class="mt-1.5">Run by residents, not by any government body. All content is crowdsourced. I take no responsibility for image accuracy, authenticity, or ownership.</p>
      </div>
      <p class="text-[13px] sm:max-w-xs sm:text-right">
        Built with
        {#each [
          { name: 'Svelte', url: 'https://svelte.dev' },
          { name: 'Supabase', url: 'https://supabase.com' },
          { name: 'Cloudinary', url: 'https://cloudinary.com' },
          { name: 'TensorFlow.js', url: 'https://www.tensorflow.org/js' },
          { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org' }
        ] as tech, i}
          {i > 0 ? ', ' : ''}<a href={tech.url} target="_blank" rel="noopener noreferrer" class="font-semibold text-ink underline decoration-sign underline-offset-2 hover:text-cone">{tech.name}</a>
        {/each}
      </p>
      <!-- Keyboard shortcuts: not shown on phones, which have no keyboard -->
      <p class="meta-list hidden font-mono text-xs uppercase tracking-wider text-ink-3 sm:block sm:w-full sm:text-right">
        <span><kbd class="text-ink">[M]</kbd> map</span><span><kbd class="text-ink">[U]</kbd> upload</span><span><kbd class="text-ink">[D]</kbd> dark</span>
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
