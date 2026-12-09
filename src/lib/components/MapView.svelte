<script lang="ts">
  import { onMount } from 'svelte';
  import { getSizeFromSeverity, getDisplayLocation, geocodeQuery, geocodeFallbacks, coordsOf, type Report } from '$lib/stores';
  import { tokenHex } from '$lib/theme';
  import { loadMappls } from '$lib/mappls';
  import { geometryBounds, shadeStates, pinPoints, type Bounds } from '$lib/mapdata';

  export let reports: Report[];
  // false for a still preview: no zoom buttons, dragging, wheel or keyboard zoom
  export let interactive = true;

  // Zoomed out, states are shaded by how many potholes they have, with the number on them.
  // From PIN_ZOOM in, the individual pins show instead.
  const PIN_ZOOM = 7;
  // The map's own font, used for the count on a group of pins
  const COUNT_FONT = ['Open Sans Bold'];

  let mapContainer: HTMLDivElement;
  let gl: any; // Mappls's MapLibre build: Popup, Marker
  let map: any;
  let ready = false;
  let failed = false;
  let destroyed = false;
  let userMoved = false;
  let showingPins = false;
  let pinCount: number | null = null;
  let geocoding = false;
  let stateShapes: any = null;
  let indiaBounds: Bounds | null = null;
  let labelMarkers: any[] = [];
  // Each pin's report and whether its spot was placed from the address
  let pinned = new Map<string, { report: Report; approx: boolean }>();

  // Addresses already looked up on OpenStreetMap; null means no match was found
  const GEOCODE_KEY = 'geocode_cache_v2';
  let geocoded: Record<string, { lat: number; lng: number } | null> = {};

  // Spreads pins at the same address a little, so each one can be clicked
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
    // The same dot-separated fact line as the cards (styled by .meta-list in app.css)
    const details = document.createElement('div');
    details.className = 'meta-list';
    for (const text of [getSizeFromSeverity(r.severity).name, `${r.votes} ${r.votes === 1 ? 'hit' : 'hits'}`]) {
      const part = document.createElement('span');
      part.textContent = text;
      details.append(part);
    }
    box.append(name, details);
    if (approx) {
      const note = document.createElement('div');
      note.className = 'map-popup-note';
      note.textContent = 'Approximate spot, placed from the address';
      box.append(note);
    }
    return box;
  }

  function stateTooltip(name: string, count: number) {
    const box = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = name;
    const detail = document.createElement('div');
    detail.textContent = count === 0 ? 'No potholes yet' : `${count.toLocaleString('en-IN')} ${count === 1 ? 'pothole' : 'potholes'}`;
    box.append(title, detail);
    return box;
  }

  // Shade each state by its number of reports and write the number on it
  function updateStates(list: Report[]) {
    if (!ready || !stateShapes) return;
    const data = shadeStates(stateShapes, list);
    map.getSource('states').setData(data);
    labelMarkers.forEach(m => m.remove());
    labelMarkers = [];
    for (const f of data.features) {
      if (f.properties.count === 0) continue;
      const label = document.createElement('span');
      label.className = 'state-count';
      label.textContent = f.properties.count.toLocaleString('en-IN');
      labelMarkers.push(new gl.Marker({ element: label }).setLngLat([f.properties.lx, f.properties.ly]).addTo(map));
    }
    applyZoomMode();
  }

  function updatePins(list: Report[]) {
    if (!ready) return;
    const next = new Map<string, { report: Report; approx: boolean }>();
    const data = pinPoints(list, r => {
      const pin = pinFor(r);
      if (!pin) return null;
      next.set(String(r.id), { report: r, approx: pin.approx });
      const [offLat, offLng] = getOffset(String(r.id));
      return { lat: pin.lat + offLat, lng: pin.lng + offLng };
    });
    pinned = next;
    map.getSource('pins').setData(data);
    pinCount = data.features.length;
  }

  // The state numbers are page elements, so they are hidden by hand once the pins take over
  function applyZoomMode() {
    showingPins = map.getZoom() >= PIN_ZOOM;
    for (const m of labelMarkers) m.getElement().style.display = showingPins ? 'none' : '';
  }

  // Show all of India until the person moves the map themselves. Also called when the box
  // resizes, since a fit done before the box has its final size zooms out too far.
  function fitAll() {
    if (userMoved || !indiaBounds) return;
    map.fitBounds(indiaBounds, { padding: 12, animate: false });
  }

  // Zoom to a clicked state, at least far enough in for its pins to show
  function zoomToState(geometry: any) {
    const bounds = geometryBounds(geometry);
    if (!bounds) return;
    userMoved = true;
    const camera = map.cameraForBounds(bounds, { padding: 24 });
    if (!camera) return;
    map.easeTo({ center: camera.center, zoom: Math.min(12, Math.max(PIN_ZOOM, camera.zoom)) });
  }

  // The yellow diamond road-sign pin, drawn once at double size for sharp screens
  function diamondImage() {
    const size = 60;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.translate(size / 2, size / 2);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = tokenHex('sign', '#f6c400');
    ctx.strokeStyle = tokenHex('tar', '#111111');
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-19, -19, 38, 38, 6);
    ctx.fill();
    ctx.stroke();
    return ctx.getImageData(0, 0, size, size);
  }

  function addLayers() {
    const sign = tokenHex('sign', '#f6c400');
    const tar = tokenHex('tar', '#111111');
    map.addImage('pothole-pin', diamondImage(), { pixelRatio: 2 });

    map.addSource('states', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({
      id: 'states-fill', type: 'fill', source: 'states', maxzoom: PIN_ZOOM,
      paint: { 'fill-color': sign, 'fill-opacity': ['get', 'opacity'] }
    });
    map.addLayer({
      id: 'states-line', type: 'line', source: 'states', maxzoom: PIN_ZOOM,
      paint: { 'line-color': tar, 'line-width': 1, 'line-opacity': 0.45 }
    });

    // Pins close together become one pin with a count; clicking it zooms in until they separate
    map.addSource('pins', {
      type: 'geojson', data: { type: 'FeatureCollection', features: [] },
      cluster: true, clusterRadius: 40, clusterMaxZoom: 14
    });
    map.addLayer({
      id: 'pin-groups', type: 'symbol', source: 'pins', minzoom: PIN_ZOOM, filter: ['has', 'point_count'],
      layout: {
        'icon-image': 'pothole-pin', 'icon-size': 1.15, 'icon-allow-overlap': true,
        'text-field': ['get', 'point_count_abbreviated'], 'text-font': COUNT_FONT, 'text-size': 12,
        'text-offset': [1.1, -1.1], 'text-allow-overlap': true
      },
      paint: { 'text-color': sign, 'text-halo-color': tar, 'text-halo-width': 3 }
    });
    map.addLayer({
      id: 'pin-points', type: 'symbol', source: 'pins', minzoom: PIN_ZOOM, filter: ['!', ['has', 'point_count']],
      layout: { 'icon-image': 'pothole-pin', 'icon-allow-overlap': true }
    });
  }

  function addInteractions() {
    // Hovering a state shows its name and count
    const tip = new gl.Popup({ closeButton: false, closeOnClick: false, offset: 12, className: 'state-tooltip' });
    map.on('mousemove', 'states-fill', (e: any) => {
      const f = e.features?.[0];
      if (!f) return;
      tip.setLngLat(e.lngLat).setDOMContent(stateTooltip(f.properties.name, Number(f.properties.count))).addTo(map);
    });
    map.on('mouseleave', 'states-fill', () => tip.remove());
    map.on('click', 'states-fill', (e: any) => {
      tip.remove();
      if (e.features?.[0]) zoomToState(e.features[0].geometry);
    });

    map.on('click', 'pin-points', (e: any) => {
      const f = e.features?.[0];
      const hit = f && pinned.get(String(f.properties.id));
      if (!hit) return;
      new gl.Popup({ offset: 14, maxWidth: '260px' })
        .setLngLat(f.geometry.coordinates)
        .setDOMContent(popupContent(hit.report, hit.approx))
        .addTo(map);
    });
    map.on('click', 'pin-groups', (e: any) => {
      const f = e.features?.[0];
      if (!f) return;
      map.getSource('pins').getClusterExpansionZoom(f.properties.cluster_id, (err: any, zoom: number) => {
        if (!err) map.easeTo({ center: f.geometry.coordinates, zoom });
      });
    });

    for (const layer of ['states-fill', 'pin-points', 'pin-groups']) {
      map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''));
    }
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
      updatePins(reports);
    }
    geocoding = false;
  }

  $: if (ready) {
    updatePins(reports);
    updateStates(reports);
    geocodeMissing(reports);
  }

  onMount(() => {
    let resizeObserver: ResizeObserver | null = null;
    try {
      geocoded = JSON.parse(localStorage.getItem(GEOCODE_KEY) || '{}');
    } catch {}

    (async () => {
      try {
        const [mappls, shapes] = await Promise.all([
          loadMappls(),
          fetch('/india-states.json').then(res => (res.ok ? res.json() : null)).catch(() => null)
        ]);
        if (destroyed) return;
        gl = (window as any).mapplsgl;
        stateShapes = shapes;
        indiaBounds = shapes ? geometryBounds({ coordinates: shapes.features.map((f: any) => f.geometry?.coordinates) }) : null;

        // The SDK finds its box by id
        mapContainer.id ||= `pothole-map-${Math.random().toString(36).slice(2)}`;
        map = new mappls.Map(mapContainer.id, {
          center: { lat: 22.5, lng: 80 },
          zoom: 4,
          zoomControl: interactive,
          fullscreenControl: false,
          location: false,
          geolocation: false,
          scaleControl: false,
          clickableIcons: false
        });
        await new Promise<void>(resolve => map.on('load', () => resolve()));
        if (destroyed) return;

        if (!interactive) {
          for (const handler of ['dragPan', 'scrollZoom', 'boxZoom', 'dragRotate', 'keyboard', 'doubleClickZoom', 'touchZoomRotate']) {
            map[handler]?.disable();
          }
        }
        addLayers();
        if (interactive) addInteractions();
        map.on('zoom', applyZoomMode);
        map.on('dragstart', () => (userMoved = true));
        map.on('wheel', () => (userMoved = true));
        map.on('dblclick', () => (userMoved = true));
        fitAll();
        ready = true;

        resizeObserver = new ResizeObserver(() => {
          map.resize();
          fitAll();
        });
        resizeObserver.observe(mapContainer);
      } catch (err) {
        console.error('Map failed:', err);
        failed = true;
      }
    })();

    return () => {
      destroyed = true;
      resizeObserver?.disconnect();
      labelMarkers.forEach(m => m.remove());
      map?.remove();
    };
  });
</script>

<!-- isolate keeps the map's high z-index values below the header and pop-up windows -->
<div class="relative isolate h-full w-full overflow-hidden">
  <div bind:this={mapContainer} class="h-full w-full" role="region" aria-label="Map of reported potholes"></div>
  {#if failed}
    <p class="absolute inset-0 flex items-center justify-center bg-gallery px-6 text-center text-ink-2" role="status">
      Couldn't load the map. Try again later.
    </p>
  {:else if showingPins && (geocoding || pinCount === 0)}
    <p class="pointer-events-none absolute inset-x-3 bottom-8 z-[500] mx-auto max-w-sm rounded-md border-2 border-ink bg-card px-4 py-2 text-center text-sm text-ink shadow-sm ring-1 ring-ink/10" role="status">
      {geocoding ? 'Placing potholes on the map…' : 'None of these reports have a map location yet.'}
    </p>
  {/if}
  {#if ready && !showingPins}
    <p class="pointer-events-none absolute bottom-1 right-2 z-[500] text-[12px] text-ink-3">States: DataMeet</p>
  {/if}
</div>

<style>
  /* The number written on a shaded state, centred on its label point */
  :global(.state-count) {
    color: rgb(var(--tar));
    font-family: var(--font-body);
    font-size: 1rem;
    font-weight: 900;
    line-height: 1;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    pointer-events: none;
    /* A white halo keeps the number readable on any shade and over the map below */
    text-shadow:
      -1.5px -1.5px 0 #fff, 1.5px -1.5px 0 #fff, -1.5px 1.5px 0 #fff, 1.5px 1.5px 0 #fff,
      0 0 4px #fff;
  }
</style>
