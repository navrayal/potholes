<script lang="ts">
  import { onMount } from 'svelte';
  import { getSizeFromSeverity, getDisplayLocation, type Report } from '$lib/stores';

  export let reports: Report[];

  let mapContainer: HTMLDivElement;
  let L: any;
  let map: any;
  let centered = false;
  let pinCount: number | null = null;
  const markers = new Map<string, any>();

  const isValidLoc = (loc: any) => loc && typeof loc.lat === 'number' && typeof loc.lng === 'number';

  const getOffset = (id: string) => {
    let hash = 0;
    const str = String(id || '0');
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return [
      ((hash % 1000) / 1000 - 0.5) * 0.0006,
      (((hash >> 8) % 1000) / 1000 - 0.5) * 0.0006
    ];
  };

  // Built with textContent because location names are user input
  function popupContent(r: Report) {
    const box = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = getDisplayLocation(r.location);
    const details = document.createElement('div');
    details.textContent = `${getSizeFromSeverity(r.severity).label} • ${r.votes} votes`;
    box.append(name, details);
    return box;
  }

  function updateMarkers(list: Report[]) {
    const seen = new Set<string>();
    for (const r of list) {
      const loc = r.location;
      if (typeof loc !== 'object' || !isValidLoc(loc)) continue;
      const id = String(r.id);
      seen.add(id);
      let marker = markers.get(id);
      if (marker) {
        marker.setPopupContent(popupContent(r));
      } else {
        const [offLat, offLng] = getOffset(r.id);
        marker = L.marker([loc.lat + offLat, loc.lng + offLng]).addTo(map).bindPopup(popupContent(r));
        markers.set(id, marker);
      }
      // Center once, so later updates don't move the map away from the user
      if (!centered) {
        map.setView([loc.lat, loc.lng], 13);
        centered = true;
      }
    }
    for (const [id, marker] of markers) {
      if (!seen.has(id)) {
        marker.remove();
        markers.delete(id);
      }
    }
    pinCount = markers.size;
  }

  $: if (map) updateMarkers(reports);

  onMount(() => {
    let destroyed = false;
    let resizeObserver: ResizeObserver | null = null;

    (async () => {
      const leaflet = (await import('leaflet')).default;
      await import('leaflet/dist/leaflet.css');
      if (destroyed) return;
      L = leaflet;

      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      map = L.map(mapContainer).setView([20.5937, 78.9629], 5);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(map);
      resizeObserver = new ResizeObserver(() => map.invalidateSize());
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
<div class="relative isolate h-full w-full overflow-hidden rounded-xl border border-ink/10">
  <div bind:this={mapContainer} class="h-full w-full" role="region" aria-label="Map of reported potholes"></div>
  {#if pinCount === 0}
    <p class="pointer-events-none absolute inset-x-3 bottom-8 z-[500] rounded-lg border px-3 py-2 text-center text-sm border-ink/15 bg-card text-ink" role="status">
      None of these reports have a map location yet.
    </p>
  {/if}
</div>
