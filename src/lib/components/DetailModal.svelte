<script lang="ts">
  import { X, ZoomIn, ZoomOut, RotateCcw, Maximize, Minimize, Share2, MapPin, CalendarDays } from 'lucide-svelte';
  import UpvoteButton from './UpvoteButton.svelte';
  import DepthMeter from './DepthMeter.svelte';
  import { getSizeFromSeverity, getDisplayLocation, fullLocation, formatDate, formatHits, playPopSound, shareUrl, daysOnDisplay, badgeText, type Report } from '$lib/stores';
  import Plaque from './Plaque.svelte';
  import { spring } from 'svelte/motion';
  import { fade, scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';

  export let data: Report;
  export let onClose: () => void;
  export let onVote: () => void;
  export let voted = false;
  export let soundEnabled: boolean;

  $: sizeInfo = getSizeFromSeverity(data.severity);
  $: days = daysOnDisplay(data.created_at);
  // The full address, shown when it says more than the short place name
  $: fullAddress = fullLocation(data.location) === getDisplayLocation(data.location) ? '' : fullLocation(data.location);

  // The share link for this pothole
  let origin = '';
  $: if (typeof window !== 'undefined') origin = window.location.origin;
  $: link = shareUrl(origin, data.id);

  const controlClass = 'flex h-10 w-10 items-center justify-center text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign';

  // Progressive image loading: start with 800px, load full-res on zoom
  let loadFullRes = false;
  $: mediumSrc = data.image_url.includes('cloudinary') 
    ? data.image_url.replace('/upload/', '/upload/w_800,h_800,c_fill,f_auto,q_auto/') 
    : data.image_url;
  $: fullResSrc = data.image_url;
  $: currentSrc = loadFullRes ? fullResSrc : mediumSrc;

  let fullScreen = false;
  let isDragging = false;
  let startMousePos = { x: 0, y: 0 };
  let startImagePos = { x: 0, y: 0 };
  let dragDistance = 0;
  let shareStatus = '';

  // Spring animations for smooth movement/zooming like Framer Motion
  const zoom = spring(1, { stiffness: 0.1, damping: 0.8 });
  const pos = spring({ x: 0, y: 0 }, { stiffness: 0.15, damping: 0.8 });

  function handleZoom(delta: number) {
    const nextZoom = Math.min(Math.max($zoom + delta, 1), 5);
    zoom.set(nextZoom);
    if (nextZoom === 1) pos.set({ x: 0, y: 0 });
    // Load full-res image when user zooms in
    if (nextZoom > 1 && !loadFullRes) {
      loadFullRes = true;
    }
    playPopSound(soundEnabled);
  }

  function resetZoom() {
    zoom.set(1);
    pos.set({ x: 0, y: 0 });
    playPopSound(soundEnabled);
  }

  function toggleFullScreen() {
    fullScreen = !fullScreen;
    resetZoom();
    playPopSound(soundEnabled);
  }

  function handleMouseDown(e: MouseEvent) {
    if ($zoom <= 1) return;
    isDragging = true;
    dragDistance = 0;
    startMousePos = { x: e.clientX, y: e.clientY };
    startImagePos = { ...$pos };
    e.preventDefault();
  }

  let containerW = 0;
  let containerH = 0;

  function clamp(value: number, limit: number) {
    return Math.max(-limit, Math.min(value, limit));
  }

  function handleMouseMove(e: MouseEvent) {
    if (!isDragging) return;
    const dx = e.clientX - startMousePos.x;
    const dy = e.clientY - startMousePos.y;
    dragDistance = Math.abs(dx) + Math.abs(dy);
    
    // Calculate boundaries
    const maxX = (containerW * $zoom - containerW) / 2;
    const maxY = (containerH * $zoom - containerH) / 2;

    const targetX = startImagePos.x + dx;
    const targetY = startImagePos.y + dy;

    pos.set({
      x: clamp(targetX, maxX),
      y: clamp(targetY, maxY)
    }, { hard: true });
  }

  function handleMouseUp() {
    isDragging = false;
  }

  // Mobile Touch Handling
  function handleTouchStart(e: TouchEvent) {
    if ($zoom <= 1 || e.touches.length !== 1) return;
    isDragging = true;
    dragDistance = 0;
    startMousePos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    startImagePos = { ...$pos };
    // e.preventDefault(); // Don't prevent default immediately to allow Pinch-to-zoom if added later
  }

  function handleTouchMove(e: TouchEvent) {
    if (!isDragging || e.touches.length !== 1) return;
    e.preventDefault(); // Stop page scrolling while panning image
    const dx = e.touches[0].clientX - startMousePos.x;
    const dy = e.touches[0].clientY - startMousePos.y;
    dragDistance = Math.abs(dx) + Math.abs(dy);
    
    const maxX = (containerW * $zoom - containerW) / 2;
    const maxY = (containerH * $zoom - containerH) / 2;
    
    const targetX = startImagePos.x + dx;
    const targetY = startImagePos.y + dy;

    pos.set({
      x: clamp(targetX, maxX),
      y: clamp(targetY, maxY)
    }, { hard: true });
  }

  function handleTouchEnd() {
    isDragging = false;
  }

  function handleImageClick(e: MouseEvent | TouchEvent) {
    if (dragDistance > 5) return;
    if ($zoom > 1) {
      resetZoom();
    } else {
      handleZoom(1.5);
    }
  }

  // Share functionality
  async function handleShare() {
    const shareText = `Look at this pothole at ${getDisplayLocation(data.location)}. ${sizeInfo.label}, and ${formatHits(data.votes).toLowerCase()}.`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'MarkMyPothole Report',
          text: shareText,
          url: link
        });
        shareStatus = 'Shared!';
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          await copyToClipboard(link);
        }
      }
    } else {
      await copyToClipboard(link);
    }
    
    setTimeout(() => shareStatus = '', 2000);
  }
  
  async function copyToClipboard(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      shareStatus = 'Link copied!';
      playPopSound(soundEnabled);
    } catch {
      shareStatus = 'Copy failed';
    }
  }

  // Handle keyboard events for accessibility
  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') onClose();
  }
</script>


<svelte:window on:keydown={handleKeyDown} />

<div
  class="fixed inset-0 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center {fullScreen ? 'z-[60]' : 'z-50 sm:p-4'}"
  on:click|self={onClose}
  role="presentation"
  transition:fade={{ duration: 150 }}
>
  <div
    class="flex w-full flex-col overflow-hidden bg-card text-ink {fullScreen
      ? 'h-full'
      : 'max-h-[94vh] max-w-lg overflow-y-auto border-[1.5px] border-tar shadow-[6px_6px_0_rgb(var(--tar))] dark:border-white/20 md:h-[min(42rem,92vh)] md:max-w-5xl md:flex-row md:overflow-hidden'}"
    role="dialog"
    aria-modal="true"
    aria-label="Pothole at {getDisplayLocation(data.location)}"
    transition:scale={{ start: 0.96, duration: 250, easing: cubicOut }}
  >
    <!-- Image viewer -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      class="relative overflow-hidden bg-tar md:border-r-[1.5px] md:border-tar {$zoom > 1 ? 'touch-none' : ''} {isDragging ? 'cursor-grabbing' : $zoom > 1 ? 'cursor-grab' : 'cursor-zoom-in'}
        {fullScreen ? 'min-h-0 flex-1' : 'aspect-[4/3] flex-shrink-0 md:aspect-auto md:min-w-0 md:flex-1'}"
      on:mousemove={handleMouseMove}
      on:mouseup={handleMouseUp}
      on:mouseleave={handleMouseUp}
      on:touchstart={handleTouchStart}
      on:touchmove={handleTouchMove}
      on:touchend={handleTouchEnd}
      bind:clientWidth={containerW}
      bind:clientHeight={containerH}
      role="application"
      aria-label="Photo viewer, drag to move when zoomed in"
    >
      <div
        class="absolute inset-0"
        style="transform: scale({$zoom}) translate({$pos.x / $zoom}px, {$pos.y / $zoom}px);"
        on:mousedown={handleMouseDown}
        on:click={handleImageClick}
        on:keydown={(e) => e.key === 'Enter' && handleImageClick(e as any)}
        role="button"
        tabindex="0"
        aria-label="Zoom photo"
      >
        <img
          src={currentSrc}
          class="photo pointer-events-none h-full w-full select-none {fullScreen ? 'object-contain' : 'object-cover'}"
          alt="Pothole at {getDisplayLocation(data.location)}"
        />
      </div>

      <div class="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-0.5 border border-sign/60 bg-road/90 p-1">
        <button type="button" on:click={() => handleZoom(0.5)} class={controlClass} aria-label="Zoom in" title="Zoom in"><ZoomIn size={18} /></button>
        <button type="button" on:click={() => handleZoom(-0.5)} class={controlClass} aria-label="Zoom out" title="Zoom out"><ZoomOut size={18} /></button>
        <button type="button" on:click={resetZoom} class={controlClass} aria-label="Reset zoom" title="Reset zoom"><RotateCcw size={18} /></button>
        <button type="button" on:click={toggleFullScreen} class={controlClass} aria-label={fullScreen ? 'Exit full screen' : 'Full screen'} title={fullScreen ? 'Exit full screen' : 'Full screen'}>
          {#if fullScreen}
            <Minimize size={18} />
          {:else}
            <Maximize size={18} />
          {/if}
        </button>
      </div>

      <!-- On phones and in full screen the close button sits on the photo -->
      <button
        type="button"
        on:click={fullScreen ? toggleFullScreen : onClose}
        class="absolute right-4 top-4 flex h-10 w-10 items-center justify-center border border-sign/60 bg-road/90 text-white transition-colors hover:bg-sign hover:text-tar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign {fullScreen ? '' : 'md:hidden'}"
        aria-label={fullScreen ? 'Exit full screen' : 'Close'}
      >
        <X size={18} />
      </button>
    </div>

    {#if !fullScreen}
      <div class="flex flex-col p-6 md:w-[22rem] md:flex-shrink-0 md:overflow-y-auto md:p-7" style="padding-bottom: calc(1.5rem + env(safe-area-inset-bottom));">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="mb-2 inline-block px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-wider" style="background:{sizeInfo.color};color:{badgeText(sizeInfo.color)}">LVL 0{sizeInfo.level} · {sizeInfo.name}</p>
            <h2 class="break-words text-[1.75rem] leading-[1.02]">{getDisplayLocation(data.location)}</h2>
            {#if fullAddress}
              <p class="mt-2 flex gap-1.5 text-sm leading-snug text-ink-3">
                <MapPin size={15} class="mt-0.5 flex-shrink-0" aria-hidden="true" />
                <span class="break-words">{fullAddress}</span>
              </p>
            {/if}
          </div>
          <button
            type="button"
            on:click={onClose}
            aria-label="Close"
            class="tactile-btn hidden h-10 w-10 flex-shrink-0 items-center justify-center bg-card text-ink hover:bg-sign hover:text-tar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign md:flex"
          >
            <X size={18} />
          </button>
        </div>

        <dl class="mt-6 grid grid-cols-2 divide-x-[1.5px] divide-tar border-[1.5px] border-tar dark:divide-white/20 dark:border-white/20">
          <div class="p-4">
            <dt class="font-mono text-xs font-bold uppercase tracking-wider text-ink-3">Depth</dt>
            <dd class="mt-2.5">
              <span class="flex items-end gap-2.5">
                <DepthMeter level={sizeInfo.level} size="lg" />
              </span>
              <span class="mt-2 block font-semibold">{sizeInfo.name}</span>
              <span class="block font-mono text-xs uppercase text-ink-3">{sizeInfo.label} · {sizeInfo.depth}</span>
            </dd>
          </div>
          <div class="p-4">
            <dt class="font-mono text-xs font-bold uppercase tracking-wider text-ink-3">Reported</dt>
            <dd class="mt-2.5 flex h-[calc(100%-1.75rem)] flex-col justify-end">
              <CalendarDays size={22} strokeWidth={1.75} class="text-ink-3" aria-hidden="true" />
              <span class="mt-2 block font-semibold">{formatDate(data.created_at)}</span>
            </dd>
          </div>
        </dl>

        <div class="mt-3 border-[1.5px] border-tar dark:border-white/20">
          <Plaque
            code="Exhibit Nº {data.id}"
            lines={[
              getDisplayLocation(data.location),
              formatHits(data.votes),
              days !== null ? `${days.toLocaleString('en-IN')} ${days === 1 ? 'day' : 'days'} on display` : ''
            ]}
          />
        </div>

        <figure class="mt-3 border-l-4 border-sign bg-sign/10 px-4 py-3">
          <figcaption class="font-mono text-xs font-bold uppercase tracking-wider text-sign-ink">The verdict</figcaption>
          <p class="mt-1 font-serif text-xl italic leading-snug text-ink">“{sizeInfo.note}”</p>
        </figure>

        <div class="mt-6 md:mt-auto md:pt-6">
          <p class="mb-3 text-center font-mono text-xs font-bold uppercase tracking-wider tabular text-ink-3">{formatHits(data.votes)}</p>
          <div class="flex gap-2">
            <div class="min-w-0 flex-1">
              <UpvoteButton {onVote} {voted} votes={data.votes} {soundEnabled} />
            </div>
            <button
              type="button"
              on:click={handleShare}
              class="tactile-btn flex h-11 flex-shrink-0 items-center justify-center gap-2 bg-card px-5 text-sm font-bold text-ink hover:bg-interstate hover:text-[#FAF8F3]"
            >
              <Share2 size={16} aria-hidden="true" />
              <span aria-live="polite">{shareStatus || 'Share'}</span>
            </button>
          </div>
        </div>
      </div>
    {/if}
  </div>
</div>
