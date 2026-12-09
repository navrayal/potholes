<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { X, Loader2, LocateFixed, Check, Camera, MapPin, Send } from 'lucide-svelte';
  import DepthMeter from './DepthMeter.svelte';
  import { SIZES, getSizeFromSeverity, playPopSound, CLOUDINARY_CLOUD_NAME, SUPABASE_URL, SUPABASE_ANON_KEY, geocodeName, type Report } from '$lib/stores';
  import { tokenHex } from '$lib/theme';
  
  export let onClose: () => void;
  export let onCreate: (report: Report) => void;

  const focusOnOpen = (node: HTMLElement) => node.focus();
  
  let file: File | null = null;
  let preview: string | null = null;
  let severity: number | null = null;
  let location = '';
  let gpsCoords: { lat: number; lng: number } | null = null;
  let uploading = false;
  let aiStatus = '';
  // Progress and errors while sending, shown under the send button
  let sendStatus = '';
  let model: any = null;
  let isPothole = false;
  let scanning = false;
  let isLocating = false;
  let locationError = '';
  let uploadSuccess = false;

  $: selectedSize = severity ? getSizeFromSeverity(severity) : null;
  $: rejected = aiStatus.startsWith('No pothole');
  $: statusIsError = rejected || /^(Couldn't|The photo check)/.test(aiStatus);

  // What the person still has to fill in before sending
  $: missing = [
    !isPothole && 'a pothole photo',
    !location && 'a location',
    !severity && 'severity'
  ].filter(Boolean);
  
  async function ensureAIModelLoaded() {
    if (model) return;
    
    aiStatus = 'Loading the photo check…';
    
    const loadScript = (src: string) => new Promise<void>((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject();
      document.body.appendChild(s);
    });

    try {
      if (!(window as any).tf) {
        await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
      }
      if (!(window as any).tmImage) {
        await loadScript('https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8.5/dist/teachablemachine-image.min.js');
      }
      
      if ((window as any).tmImage && !model) {
        model = await (window as any).tmImage.load('/pothole_model/model.json', '/pothole_model/metadata.json');
      }
    } catch (e) {
      console.error("AI Model Load Failed", e);
      throw new Error("Failed to load AI model");
    }
  }
  
  // Location autocomplete: Open-Meteo (GeoNames) suggests places — city,
  // town, neighbourhood level. Picking one stores exact coordinates.
  let suggestions: { label: string; lat: number; lng: number }[] = [];
  let showSuggestions = false;
  let suggestTimer: ReturnType<typeof setTimeout> | null = null;
  let suggestAbort: AbortController | null = null;

  function onLocationInput() {
    // Typed text invalidates any GPS fix or picked suggestion's coordinates
    gpsCoords = null;
    if (suggestTimer) clearTimeout(suggestTimer);
    const q = location.trim();
    if (q.length < 3 || q.startsWith('GPS:')) {
      suggestions = [];
      showSuggestions = false;
      return;
    }
    suggestTimer = setTimeout(fetchSuggestions, 300);
  }

  async function fetchSuggestions() {
    suggestAbort?.abort();
    const ctrl = new AbortController();
    suggestAbort = ctrl;
    // Photon's public instance can hang; give up after 5s — the typed name
    // still geocodes fine at submit time
    const timeout = setTimeout(() => ctrl.abort(), 5000);
    const q = location.trim();
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`,
        { signal: ctrl.signal }
      );
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      suggestions = (data.results || [])
        .filter((r: any) => !r.country_code || r.country_code === 'IN')
        .slice(0, 5)
        .map((r: any) => ({
          label: [r.name, r.admin2, r.admin1].filter(Boolean).join(', '),
          lat: r.latitude,
          lng: r.longitude
        }));
      showSuggestions = suggestions.length > 0;
    } catch {
      suggestions = [];
      showSuggestions = false;
    } finally {
      clearTimeout(timeout);
    }
  }

  function pickSuggestion(s: { label: string; lat: number; lng: number }) {
    location = s.label;
    gpsCoords = { lat: s.lat, lng: s.lng };
    suggestions = [];
    showSuggestions = false;
  }

  function hideSuggestions() {
    // Small delay so the click on a suggestion lands before the blur hides it
    // (mousedown|preventDefault on the buttons already keeps focus, this is backup)
    setTimeout(() => (showSuggestions = false), 250);
  }

  async function detectLocation() {
    if (!navigator.geolocation) {
      locationError = "This browser can't share your location. Type the street or area instead.";
      return;
    }
    
    isLocating = true;
    locationError = '';
    navigator.geolocation.getCurrentPosition(async (position) => {
      const { latitude: lat, longitude: lng } = position.coords;
      
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
        const data = await res.json();
        const exactAddress = data.display_name || data.address?.road || data.address?.suburb || data.address?.city || 'Unknown Address';
        location = exactAddress;
        gpsCoords = { lat, lng };
      } catch (err) {
        console.warn("Reverse geocoding failed", err);
        location = `GPS: ${lat.toFixed(6)}, ${lng.toFixed(6)}`;
        gpsCoords = { lat, lng };
      } finally {
        isLocating = false;
        playPopSound(true);
      }
    }, () => {
      locationError = "Couldn't get your location. Allow location access, or type the street or area.";
      isLocating = false;
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  }
  
  async function compressImage(file: File): Promise<Blob> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxWidth = 1920;
          const maxHeight = 1080;
          
          if (width > height) {
            if (width > maxWidth) { height = (height * maxWidth) / width; width = maxWidth; }
          } else {
            if (height > maxHeight) { width = (width * maxHeight) / height; height = maxHeight; }
          }
          
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => resolve(blob!), 'image/jpeg', 0.7);
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  }
  
  async function handleFileChange(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    if (!f) return;
    
    file = f;
    preview = URL.createObjectURL(f);
    
    scanning = true;
    try {
      if (!model) {
        await ensureAIModelLoaded();
      }
    } catch (e) {
      console.error("Model load failed", e);
      aiStatus = "The photo check didn't load. Reload the page and try again.";
      scanning = false;
      return;
    }
    
    if (!model) return;
    
    isPothole = false;
    aiStatus = 'Checking the photo for a pothole…';
    
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = preview;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => {
          if (img.width === 0 || img.height === 0) {
            img.width = img.naturalWidth;
            img.height = img.naturalHeight;
          }
          resolve();
        };
        img.onerror = () => reject(new Error('Failed to load image'));
      });
      
      const predictions = await model.predict(img);
      const potholeScore = predictions.find((p: any) => p.className.toLowerCase().includes('pothole'))?.probability || 0;

      if (potholeScore < 0.98) {
        aiStatus = 'No pothole found. Try another photo.';
        isPothole = false;
        await new Promise(r => setTimeout(r, 2500));
        aiStatus = '';
        file = null;
        preview = null;
      } else {
        aiStatus = '';
        isPothole = true;
      }
    } catch (err) {
      console.error("Detection Error:", err);
      aiStatus = "Couldn't check this photo. Try another one.";
    } finally {
      scanning = false;
    }
  }
  
  async function handleUpload() {
    if (!file || !location || !isPothole || !severity) return;
    uploading = true;
    sendStatus = 'Preparing the photo…';
    
    try {
      const compressedBlob = await compressImage(file);
      sendStatus = 'Starting the upload…';

      // 1. Get Secure Signature from Backend
      const signRes = await fetch(`${SUPABASE_URL}/functions/v1/sign-cloudinary-upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        }
      });

      if (!signRes.ok) {
        const errData = await signRes.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to get secure upload signature');
      }

      const { signature, timestamp, folder, apiKey } = await signRes.json();

      sendStatus = 'Uploading the photo…';
      
      const formData = new FormData();
      formData.append('file', compressedBlob);
      formData.append('api_key', apiKey);
      formData.append('timestamp', timestamp.toString());
      formData.append('signature', signature);
      formData.append('folder', folder);
      
      const cloudinaryResponse = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
        { method: 'POST', body: formData }
      );

      if (!cloudinaryResponse.ok) {
        const errData = await cloudinaryResponse.json().catch(() => ({}));
        throw new Error(errData.error?.message || 'Cloudinary upload failed');
      }

      const cloudinaryData = await cloudinaryResponse.json();
      const imageUrl = cloudinaryData.secure_url;

      sendStatus = 'Saving your report…';

      // A typed name (even just "mumbai") gets geocoded once and stored with
      // coordinates, so the map can pin it exactly
      let locObj: { lat: number; lng: number; name: string } | string = location;
      if (!gpsCoords) {
        sendStatus = 'Pinpointing the location…';
        const hit = await geocodeName(location);
        if (hit) locObj = { lat: hit.lat, lng: hit.lng, name: location };
      } else {
        locObj = { lat: gpsCoords.lat, lng: gpsCoords.lng, name: location };
      }

      const reportData = {
        image_url: imageUrl,
        location: typeof locObj === 'object' ? JSON.stringify(locObj) : locObj,
        severity,
        // The server sets the real votes and date; these only show if its reply has no row
        votes: 1,
        created_at: new Date().toISOString()
      };

      const response = await fetch(`${SUPABASE_URL}/functions/v1/create-pothole`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(reportData)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Server responded with ${response.status}: ${errorText.slice(0, 100)}`);
      }

      let savedData: any[] = [];
      try { savedData = await response.json(); } catch {}

      const serverRecord = (Array.isArray(savedData) ? savedData[0] : savedData) || {};
      const finalReport: Report = { 
        ...reportData, 
        ...serverRecord, 
        location: locObj,
        id: serverRecord.id || Math.random().toString(), 
        isLocal: !serverRecord.id 
      };

      uploadSuccess = true;
      uploading = false;
      
      // Confetti
      const confetti = (await import('canvas-confetti')).default;
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        zIndex: 10001,
        colors: [tokenHex('sign', '#f6c400'), tokenHex('sign-light', '#ffd84d'), tokenHex('tar', '#111111')]
      });

      setTimeout(() => {
        onCreate(finalReport);
        // Reset state for next time (though component likely destroyed)
        uploadSuccess = false;
        file = null;
        preview = null;
        isPothole = false;
      }, 1500);
    } catch (err: any) {
      console.error('Upload failed:', err);
      sendStatus = `Upload failed: ${err?.message || 'unknown error'}. Try again.`;
      uploading = false;
    }
  }
</script>

<div class="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4" transition:fade={{ duration: 150 }}>
  <div
    class="max-h-[94vh] w-full max-w-xl overflow-y-auto border-[1.5px] border-tar bg-card text-ink shadow-[6px_6px_0_rgb(var(--tar))] dark:border-white/20"
    style="padding-bottom: env(safe-area-inset-bottom);"
    role="dialog"
    aria-modal="true"
    aria-labelledby="upload-title"
    transition:scale={{ start: 0.96, duration: 250, easing: cubicOut }}
  >
    <!-- Grab handle on phones -->
    <div class="flex justify-center pt-3 sm:hidden" aria-hidden="true">
      <span class="h-1 w-10 rounded-full bg-ink/15"></span>
    </div>

    <div class="flex items-start justify-between gap-4 px-6 pb-2 pt-4 sm:px-8 sm:pt-7">
      <div>
        <p class="eyebrow text-interstate dark:text-[#5FBF8F]">Upload studio</p>
        <h2 id="upload-title" class="mt-1 text-[1.75rem] leading-[1.02]">Report a pothole</h2>
        <p class="mt-1 text-sm text-ink-2">Three quick steps. It takes under a minute.</p>
      </div>
      <button
        type="button"
        use:focusOnOpen
        on:click={onClose}
        aria-label="Close"
        class="tactile-btn flex h-10 w-10 flex-shrink-0 items-center justify-center bg-card text-ink hover:bg-sign hover:text-tar"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>

    {#if uploadSuccess}
      <div class="flex flex-col items-center px-6 pb-14 pt-10 text-center" role="status">
        <span class="flex h-20 w-20 items-center justify-center border-[1.5px] border-tar bg-sign text-tar shadow-[3px_3px_0_rgb(var(--tar))]">
          <Check size={40} strokeWidth={2.5} aria-hidden="true" />
        </span>
        <h3 class="mt-5 font-display text-2xl">Report sent</h3>
        <p class="mt-2 max-w-xs text-ink-2">It's on the board now. Thanks for keeping the roads honest.</p>
      </div>
    {:else}
      <div class="space-y-7 px-6 pb-6 pt-4 sm:px-8 sm:pb-8">
        <!-- 1. Photo -->
        <section>
          <h3 class="mb-3 flex items-center gap-2.5 font-mono text-xs font-bold uppercase tracking-wider">
            <span class="flex h-6 w-6 items-center justify-center border-[1.5px] border-tar font-mono text-xs font-bold {isPothole ? 'bg-sign text-tar' : 'bg-ink text-gallery'}">
              {#if isPothole}<Check size={14} strokeWidth={3} aria-hidden="true" />{:else}1{/if}
            </span>
            Add a photo
          </h3>
          <label
            class="group relative flex aspect-[16/10] flex-col sm:aspect-[2/1] items-center justify-center overflow-hidden rounded-lg focus-within:ring-2 focus-within:ring-sign
              {preview ? 'border-[1.5px] border-tar bg-black' : 'border-[1.5px] border-dashed border-ink/40 bg-gallery transition-colors hover:border-tar hover:bg-sign/10'}
              {scanning || uploading ? 'cursor-wait' : 'cursor-pointer'}"
          >
            {#if preview}
              <img src={preview} class="h-full w-full object-cover {scanning && !isPothole && !rejected ? 'opacity-70' : ''}" alt="Your pothole" />
              {#if scanning && !isPothole && !rejected}
                <!-- A scan line sweeps the photo while the model checks it -->
                <span class="scan-line pointer-events-none absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-sign/50 to-transparent" aria-hidden="true"></span>
              {/if}
              <span class="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
                {#if isPothole}
                  <span class="flex items-center gap-1.5 rounded bg-sign px-3 py-1.5 text-[13px] font-semibold text-tar">
                    <Check size={14} strokeWidth={3} aria-hidden="true" />
                    Pothole confirmed
                  </span>
                {:else if rejected}
                  <span class="flex items-center gap-1.5 rounded bg-tar px-3 py-1.5 text-[13px] font-semibold text-white">
                    <X size={14} strokeWidth={3} aria-hidden="true" />
                    Not a pothole
                  </span>
                {:else if scanning}
                  <span class="flex items-center gap-2 rounded bg-black/70 px-3 py-1.5 text-[13px] font-medium text-white backdrop-blur">
                    <Loader2 size={14} class="animate-spin" aria-hidden="true" />
                    Checking for a pothole
                  </span>
                {:else}
                  <span></span>
                {/if}
                {#if !scanning && !uploading}
                  <span class="rounded bg-black/70 px-3 py-1.5 text-[13px] font-medium text-white backdrop-blur transition-colors group-hover:bg-black/85">Change photo</span>
                {/if}
              </span>
            {:else}
              <span class="flex h-14 w-14 items-center justify-center rounded-md bg-sign/15 text-sign-ink transition-transform group-hover:scale-105">
                <Camera size={24} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span class="mt-3 font-semibold">Tap to add a photo</span>
              <span class="mt-1 text-sm text-ink-3">We'll check it's really a pothole</span>
            {/if}
            <input type="file" accept="image/*" class="sr-only" on:change={handleFileChange} disabled={scanning || uploading} />
          </label>
          <!-- Always in the page so screen readers announce changes -->
          <p class="mt-2.5 text-sm font-medium empty:hidden {statusIsError ? 'font-bold text-sign-ink' : 'text-ink-2'}" role="status">{aiStatus}</p>
        </section>

        <!-- 2. Location -->
        <section>
          <h3 class="mb-3 flex items-center gap-2.5 font-mono text-xs font-bold uppercase tracking-wider">
            <span class="flex h-6 w-6 items-center justify-center border-[1.5px] border-tar font-mono text-xs font-bold {location ? 'bg-sign text-tar' : 'bg-ink text-gallery'}">
              {#if location}<Check size={14} strokeWidth={3} aria-hidden="true" />{:else}2{/if}
            </span>
            <label for="location-input">Where is it?</label>
          </h3>
          <div class="flex gap-2">
            <div class="relative min-w-0 flex-1">
              <MapPin size={18} class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" aria-hidden="true" />
              <input
                id="location-input"
                type="text"
                bind:value={location}
                on:input={onLocationInput}
                on:keydown={(e) => e.key === 'Escape' && (showSuggestions = false)}
                on:focusout={hideSuggestions}
                placeholder="Street or area"
                autocomplete="off"
                role="combobox"
                aria-expanded={showSuggestions}
                aria-controls="location-suggestions"
                class="h-12 w-full border-[1.5px] border-tar bg-gallery pl-10 pr-3 text-base text-ink outline-none transition-shadow placeholder:text-ink-3 focus:bg-card focus:shadow-[3px_3px_0_rgb(var(--tar))] dark:border-white/20 sm:text-sm"
              />
              {#if showSuggestions}
                <ul id="location-suggestions" role="listbox" aria-label="Location suggestions" class="absolute left-0 right-0 top-full z-10 mt-1 overflow-hidden border-[1.5px] border-tar bg-card shadow-[3px_3px_0_rgb(var(--tar))]">
                  {#each suggestions as s (s.label + s.lat)}
                    <li role="option" aria-selected="false">
                      <button
                        type="button"
                        on:mousedown|preventDefault
                        on:click={() => pickSuggestion(s)}
                        class="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-ink transition-colors hover:bg-raised/60 focus-visible:bg-raised/60 focus-visible:outline-none"
                      >
                        <MapPin size={14} class="flex-shrink-0 text-ink-3" aria-hidden="true" />
                        <span class="truncate">{s.label}</span>
                      </button>
                    </li>
                  {/each}
                </ul>
              {/if}
            </div>
            <button
              type="button"
              on:click={detectLocation}
              disabled={isLocating}
              class="tactile-btn flex h-12 flex-shrink-0 items-center gap-2 bg-card px-4 text-sm font-bold text-ink hover:bg-ink hover:text-gallery disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
            >
              {#if isLocating}
                <Loader2 size={16} class="animate-spin" aria-hidden="true" />
                Finding
              {:else}
                <LocateFixed size={16} aria-hidden="true" />
                Use GPS
              {/if}
            </button>
          </div>
          {#if locationError}
            <p class="mt-2.5 text-sm font-bold text-sign-ink" role="alert">{locationError}</p>
          {/if}
        </section>

        <!-- 3. Severity -->
        <section>
          <h3 id="severity-heading" class="mb-3 flex items-center gap-2.5 font-mono text-xs font-bold uppercase tracking-wider">
            <span class="flex h-6 w-6 items-center justify-center border-[1.5px] border-tar font-mono text-xs font-bold {severity ? 'bg-sign text-tar' : 'bg-ink text-gallery'}">
              {#if severity}<Check size={14} strokeWidth={3} aria-hidden="true" />{:else}3{/if}
            </span>
            How deep does it go?
          </h3>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-labelledby="severity-heading">
            {#each SIZES as s}
              <button
                type="button"
                on:click={() => severity = s.level}
                aria-pressed={severity === s.level}
                class="flex flex-col items-start gap-2 border-[1.5px] px-3 py-2.5 text-left text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign
                  {severity === s.level
                    ? 'border-tar bg-tar text-sign shadow-[3px_3px_0_rgb(var(--sign))]'
                    : 'border-ink/20 bg-gallery text-ink-2 hover:border-tar hover:text-ink'}"
              >
                <DepthMeter level={s.level} />
                <span>
                  <span class="block">{s.name}</span>
                  <span class="block font-mono text-xs font-normal uppercase opacity-70">{s.label}</span>
                </span>
              </button>
            {/each}
          </div>
          {#if selectedSize}
            <p class="mt-3 font-serif text-lg italic text-ink-2" aria-live="polite">{selectedSize.note}</p>
          {/if}
        </section>

        <div class="pt-1">
          <button
            type="button"
            on:click={handleUpload}
            disabled={uploading || scanning || !file || !location || !isPothole || !severity}
            class="tactile-btn flex h-[52px] w-full items-center justify-center gap-2 bg-tar font-display text-lg text-sign hover:bg-sign hover:text-tar disabled:cursor-not-allowed disabled:border-ink/20 disabled:bg-raised disabled:text-ink-3 disabled:shadow-none"
          >
            {#if uploading}
              <Loader2 size={18} class="animate-spin" aria-hidden="true" />
              Sending
            {:else}
              <Send size={17} aria-hidden="true" />
              Send report
            {/if}
          </button>
          <p class="mt-3 text-center text-sm font-medium empty:hidden {sendStatus.startsWith('Upload failed') ? 'font-bold text-sign-ink' : 'text-ink-2'}" role="status">{sendStatus}</p>
          {#if missing.length > 0 && !uploading}
            <p class="mt-3 text-center text-sm text-ink-3">Still needed: {missing.join(', ')}</p>
          {/if}
        </div>
      </div>
    {/if}
  </div>
</div>

<style>
  .scan-line {
    animation: scan 1.6s ease-in-out infinite;
  }

  @keyframes scan {
    0% { top: -4rem; }
    100% { top: 100%; }
  }

  @media (prefers-reduced-motion: reduce) {
    .scan-line { animation: none; display: none; }
  }
</style>
