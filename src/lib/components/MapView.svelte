<script lang="ts">
  import { onMount } from 'svelte';
  import { getSizeFromSeverity, getDisplayLocation, geocodeQuery, geocodeFallbacks, coordsOf, type Report } from '$lib/stores';

  export let reports: Report[];
  // false for a still preview: no zoom buttons, dragging, wheel or keyboard zoom
  export let interactive = true;

  let mapContainer: HTMLDivElement;
  let L: any;
  let map: any;
  let cluster: any;
  let destroyed = false;
  let userMoved = false;
  let pinCount: number | null = null;
  let geocoding = false;
  const markers = new Map<string, any>();
  const PIN_IMAGES = 'https://unpkg.com/leaflet@1.9.4/dist/images';

  // Addresses already looked up on OpenStreetMap; null means no match was found
  const GEOCODE_KEY = 'geocode_cache_v2';
  let geocoded: Record<string, { lat: number; lng: number } | null> = {};

  const getOffset = (id: string) => {
    let hash = 0;
    const str = String(id || '0');
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return [
      ((hash % 1000) / 1000 - 0.5) * 0.0006,
      (((hash >> 8) % 1000) / 1000 - 0.5) * 0.0006
    ];
  };

  // Stored coordinates first, then a looked-up address (marked approximate)
  function pinFor(r: Report): { lat: number; lng: number; approx: boolean } | null {
    const exact = coordsOf(r.location);
    if (exact) return { ...exact, approx: false };
    const query = geocodeQuery(r.location);
    const found = query ? geocoded[query] : null;
    return found ? { ...found, approx: true } : null;
  }

  // Built with textContent because location names are user input
  function popupContent(r: Report, approx: boolean) {
    const box = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = getDisplayLocation(r.location);
    const details = document.createElement('div');
    details.textContent = `${getSizeFromSeverity(r.severity).label} • ${r.votes} ${r.votes === 1 ? 'hit' : 'hits'}`;
    box.append(name, details);
    if (approx) {
      const note = document.createElement('div');
      note.style.opacity = '0.7';
      note.textContent = 'Approximate spot, placed from the address';
      box.append(note);
    }
    return box;
  }

  function updateMarkers(list: Report[]) {
    const seen = new Set<string>();
    let added = false;
    for (const r of list) {
      const pin = pinFor(r);
      if (!pin) continue;
      const id = String(r.id);
      seen.add(id);
      let marker = markers.get(id);
      if (marker) {
        marker.setPopupContent(popupContent(r, pin.approx));
      } else {
        const [offLat, offLng] = getOffset(r.id);
        marker = L.marker([pin.lat + offLat, pin.lng + offLng]).bindPopup(popupContent(r, pin.approx));
        cluster.addLayer(marker);
        markers.set(id, marker);
        added = true;
      }
    }
    for (const [id, marker] of markers) {
      if (!seen.has(id)) {
        cluster.removeLayer(marker);
        markers.delete(id);
      }
    }
    pinCount = markers.size;
    if (added) fitAll();
  }

  // Show every pin until the person moves the map themselves. Also called when the box
  // resizes, since a fit done before the box has its final size zooms out too far.
  function fitAll() {
    if (userMoved || markers.size === 0) return;
    map.fitBounds(cluster.getBounds(), { padding: [32, 32], maxZoom: 13 });
  }

  // Names attempted since this map opened — one shot per name per session
  const attempted = new Set<string>();

  // Look up addresses that have no coordinates, one per second as OpenStreetMap's rules ask.
  // Cached nulls (past failures) are retried on later visits instead of suppressing pins forever.
  async function geocodeMissing(list: Report[]) {
    if (geocoding) return;
    const todo = [...new Set(
      list.filter(r => !coordsOf(r.location)).map(r => geocodeQuery(r.location)).filter(q => q && !attempted.has(q))
    )].slice(0, 20);
    if (todo.length === 0) return;
    geocoding = true;
    let offline = false;
    for (const query of todo) {
      let found: { lat: number; lng: number } | null = null;
      // Try the full address, then shorter, less specific versions of it
      for (const attempt of geocodeFallbacks(query)) {
        if (destroyed) return;
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(attempt)}`);
          if (!res.ok) throw new Error(String(res.status));
          const [hit] = await res.json();
          if (hit) found = { lat: Number(hit.lat), lng: Number(hit.lon) };
        } catch {
          offline = true; // Offline or blocked: try again next time the map opens
        }
        await new Promise(r => setTimeout(r, 1100));
        if (found || offline) break;
      }
      if (offline) break;
      attempted.add(query);
      geocoded = { ...geocoded, [query]: found };
      localStorage.setItem(GEOCODE_KEY, JSON.stringify(geocoded));
      if (map) updateMarkers(reports);
    }
    geocoding = false;
  }

  $: if (map) {
    updateMarkers(reports);
    geocodeMissing(reports);
  }

  onMount(() => {
    let resizeObserver: ResizeObserver | null = null;
    try {
      geocoded = JSON.parse(localStorage.getItem(GEOCODE_KEY) || '{}');
    } catch {}

    (async () => {
      const leaflet = (await import('leaflet')).default;
      await import('leaflet/dist/leaflet.css');
      // The clustering plugin reads Leaflet from window, so it must be set before the plugin loads
      (window as any).L = leaflet;
      await import('leaflet.markercluster');
      await import('leaflet.markercluster/dist/MarkerCluster.css');
      if (destroyed) return;
      L = leaflet;

      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: `${PIN_IMAGES}/marker-icon-2x.png`,
        iconUrl: `${PIN_IMAGES}/marker-icon.png`,
        shadowUrl: `${PIN_IMAGES}/marker-shadow.png`,
      });

      map = L.map(mapContainer, interactive ? {} : {
        zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false,
        boxZoom: false, keyboard: false, touchZoom: false
      }).setView([20.5937, 78.9629], 5);
      map.on('dragstart', () => (userMoved = true));
      mapContainer.addEventListener('wheel', () => (userMoved = true), { passive: true });
      map.on('dblclick', () => (userMoved = true));
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(map);
      // Pins close together become one pin with a count; clicking it zooms in until they separate
      cluster = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 40,
        iconCreateFunction: (group: any) => {
          const count = group.getChildCount();
          return L.divIcon({
            html: `<img src="${PIN_IMAGES}/marker-icon-2x.png" alt=""><span>${count}</span>`,
            className: 'pin-cluster',
            iconSize: L.point(25, 41),
            iconAnchor: L.point(12, 41)
          });
        }
      }).addTo(map);
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
        fitAll();
      });
      resizeObserver.observe(mapContainer);
    })();

    return () => {
      destroyed = true;
      resizeObserver?.disconnect();
      map?.remove();
    };
  });
</script>

<!-- isolate keeps Leaflet's high z-index values below the header and pop-up windows -->
<div class="relative isolate h-full w-full overflow-hidden rounded-none border-2 border-ink/15">
  <div bind:this={mapContainer} class="h-full w-full" role="region" aria-label="Map of reported potholes"></div>
  {#if geocoding || pinCount === 0}
    <p class="pointer-events-none absolute inset-x-3 bottom-8 z-[500] mx-auto max-w-sm rounded-none border-2 border-ink bg-card px-4 py-2 text-center text-sm text-ink shadow-sm ring-1 ring-ink/10" role="status">
      {geocoding ? 'Placing potholes on the map…' : 'None of these reports have a map location yet.'}
    </p>
  {/if}
</div>

<style>
  /* A group of pins: the usual pin with a small round count in its top corner */
  :global(.pin-cluster) {
    background: none;
    border: none;
  }
  :global(.pin-cluster img) {
    display: block;
    width: 25px;
    height: 41px;
  }
  :global(.pin-cluster span) {
    position: absolute;
    top: -6px;
    right: -9px;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: 9999px;
    background: #fff;
    color: #1c1917;
    font-size: 0.75rem;
    font-weight: 700;
    line-height: 20px;
    text-align: center;
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.35);
  }
</style>
