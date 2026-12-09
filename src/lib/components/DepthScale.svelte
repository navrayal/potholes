<script lang="ts">
  import { onDestroy } from 'svelte';
  import { tweened } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import { Play } from 'lucide-svelte';
  import { SIZES, countByLevel, badgeText, prefersReducedMotion, type Report } from '$lib/stores';

  export let reports: Report[] = [];

  // The cross-section is drawn in a 800 x 290 box; the road surface is at ROAD_Y
  const W = 800;
  const H = 290;
  const ROAD_Y = 110;
  const CX = W / 2;
  // Crater size per level: half its width at the road, and its depth below the road
  const HALF_WIDTH = [45, 55, 65, 75, 85, 95, 108, 120];
  const DEPTH = [14, 26, 40, 56, 74, 96, 150, H - ROAD_Y];
  // How far a wheel drops in at each level on the test drive (level 8 swallows the car)
  const WHEEL_DROP = [3, 6, 10, 14, 19, 24, 40, 0];
  const CAR_LENGTH = 134;
  const WHEEL_GAP = 76; // between the two wheels
  const DRIVE_MS = 2600;
  // Where the car waits before a test drive
  const PARK_X = 30;
  // The drawing stretches to fill its frame: when the frame is taller than the
  // drawing, more sky is added above it (top goes below 0) instead of empty space
  let boxW = 0;
  let boxH = 0;
  $: top = boxW > 0 && boxH > 0 ? Math.min(0, Math.round(H - (W * boxH) / boxW)) : 0;
  // Faint drafting grid across the whole sky, lines every 36 by 70 units
  $: grid = [
    ...Array.from({ length: Math.floor((ROAD_Y - top) / 36) }, (_, i) => `M0 ${ROAD_Y - 38 - i * 36} H${W}`),
    ...Array.from({ length: 11 }, (_, i) => `M${(i + 1) * 70} ${top} V${ROAD_Y}`)
  ].join(' ');

  // Skyline buildings: x, width, height as a share of the sky, and whether it stands further back
  const SKYLINE: [number, number, number, boolean][] = [
    [8, 44, 0.42, true], [24, 54, 0.64, false], [86, 42, 0.84, false], [170, 50, 0.3, true],
    [560, 46, 0.38, true], [640, 60, 0.73, false], [708, 50, 0.49, false], [762, 34, 0.6, true]
  ];

  let level = 4;
  $: size = SIZES[level - 1];
  $: counts = countByLevel(reports);

  // The crater eases from one level's shape to the next
  const shape = tweened({ w: HALF_WIDTH[3], d: DEPTH[3] }, { duration: 450, easing: cubicOut });
  $: shape.set({ w: HALF_WIDTH[level - 1], d: DEPTH[level - 1] }, { duration: prefersReducedMotion() ? 0 : 450 });
  $: w = $shape.w;
  $: d = $shape.d;
  $: crater = `M ${CX - w} ${ROAD_Y} C ${CX - w * 0.92} ${ROAD_Y + d * 0.75} ${CX - w * 0.5} ${ROAD_Y + d} ${CX} ${ROAD_Y + d} C ${CX + w * 0.5} ${ROAD_Y + d} ${CX + w * 0.92} ${ROAD_Y + d * 0.75} ${CX + w} ${ROAD_Y} Z`;

  // Test drive: where the car is, its tilt, and what happened
  let driving = false;
  const parked = () => ({ x: PARK_X, y: ROAD_Y, angle: 0, scale: 1 });
  let car = parked();
  let outcome = '';
  let frame = 0;

  // How far the road dips under a wheel at x: a smooth bowl over the crater, 0 elsewhere
  function dropAt(x: number): number {
    const dist = Math.abs(x - CX);
    if (dist >= w) return 0;
    return WHEEL_DROP[level - 1] * Math.cos((Math.PI / 2) * (dist / w));
  }

  function place(x: number) {
    const back = dropAt(x + 22);
    const front = dropAt(x + 22 + WHEEL_GAP);
    car = { x, y: ROAD_Y + (back + front) / 2, angle: (Math.atan2(front - back, WHEEL_GAP) * 180) / Math.PI, scale: 1 };
  }

  function select(next: number) {
    if (driving) return;
    level = next;
    outcome = '';
    car = parked();
  }

  function testDrive() {
    if (driving) return;
    outcome = '';
    const result = size.drive;
    if (prefersReducedMotion()) {
      outcome = result;
      return;
    }
    driving = true;
    const startX = PARK_X;
    const endX = W + 20;
    const fallX = CX - CAR_LENGTH / 2;
    const start = performance.now();
    let fallStart = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DRIVE_MS);
      const x = startX + (endX - startX) * t;
      if (level === 8 && (fallStart || x >= fallX)) {
        // The black hole: the car slides in, spins and shrinks to nothing
        fallStart ||= now;
        const f = Math.min(1, (now - fallStart) / 900);
        car = { x: fallX, y: ROAD_Y + f * (d - 20), angle: f * 540, scale: 1 - f };
        if (f < 1) frame = requestAnimationFrame(step);
        else finish(result);
        return;
      }
      if (level === 7 && (fallStart || x >= fallX)) {
        // Stuck in the abyss: the car tips in nose first and stays there
        fallStart ||= now;
        const f = Math.min(1, (now - fallStart) / 400);
        car = { x: fallX, y: ROAD_Y + f * WHEEL_DROP[6], angle: f * 18, scale: 1 };
        if (f < 1) frame = requestAnimationFrame(step);
        else finish(result);
        return;
      }
      place(x);
      if (t < 1) frame = requestAnimationFrame(step);
      else finish(result);
    };
    frame = requestAnimationFrame(step);
  }

  function finish(result: string) {
    driving = false;
    outcome = result;
  }

  // frame is only set in the browser; the server render has no animation frames
  onDestroy(() => {
    if (frame) cancelAnimationFrame(frame);
  });

  // The splash at level 6 shows while the car is over the water
  $: splashing = driving && level === 6 && Math.abs(car.x + CAR_LENGTH / 2 - CX) < w;
</script>

<!-- The road cut open, framed like a drafting diorama, with the level picker docked below.
     The diorama keeps its daylight colours in dark mode too. -->
<div class="flex h-full flex-col gap-3">
  <div class="flex items-center justify-between gap-2">
    <p class="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.14em] text-ink">
      <span class="inline-block h-2.5 w-2.5 border border-tar bg-cone" aria-hidden="true"></span>
      How deep it goes
    </p>
    <button
      type="button"
      class="tactile-btn flex items-center gap-1.5 bg-sign px-3 py-1.5 font-mono text-xs font-bold uppercase text-tar hover:bg-tar hover:text-sign disabled:cursor-not-allowed"
      on:click={testDrive}
      disabled={driving}
    >
      <Play size={13} fill="currentColor" aria-hidden="true" />
      {driving ? 'Driving…' : 'Test drive'}
    </button>
  </div>

  <div class="flex flex-1 flex-col overflow-hidden border-[1.5px] border-edge bg-[#DDE4E0] shadow-[4px_4px_0_rgb(var(--edge))]">
    <!-- Readout -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-tar bg-tar px-3.5 py-2 text-[#FAF8F3]">
      <div class="flex min-w-0 items-center gap-2">
        <span class="shrink-0 px-2 py-0.5 font-mono text-xs font-bold" style="background:{size.color};color:{badgeText(size.color)}">LVL 0{level}</span>
        <span class="truncate font-display text-base tracking-wide">{size.name}</span>
      </div>
      <div class="flex shrink-0 items-center gap-3 font-mono text-xs tabular">
        <span class="text-[#FAF8F3]/75">DEPTH <strong class="text-sign">{size.depth}</strong></span>
        <span class="hidden text-[#FAF8F3]/75 sm:inline">CAR SURVIVES <strong class="text-[#FAF8F3]">{size.survival}%</strong></span>
      </div>
    </div>

    <!-- Drawing's own shape on phones; on wide screens it grows to fill the column -->
    <div class="relative aspect-[800/290] bg-[#DCE3DF] lg:aspect-auto lg:min-h-[260px] lg:flex-1" bind:clientWidth={boxW} bind:clientHeight={boxH}>
    <svg viewBox="0 {top} {W} {H - top}" preserveAspectRatio="xMidYMax meet" class="absolute inset-0 block h-full w-full" role="img" aria-label="Cross-section of a level {level} pothole, the {size.name}">
      <defs>
        <clipPath id="depth-crater-clip"><path d={crater} /></clipPath>
        <pattern id="depth-gravel" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="4" r="1.6" fill="rgb(0 0 0 / 0.18)" />
          <circle cx="10" cy="10" r="1.2" fill="rgb(255 255 255 / 0.12)" />
        </pattern>
      </defs>

      <!-- Sky with a faint drafting grid and a far-off skyline -->
      <rect y={top} width={W} height={H - top} fill="#DCE3DF" />
      <path d={grid} stroke="#CBD4CF" stroke-width="1" />
      <!-- Skyline: each building's height is a share of the sky, so a taller frame gets taller towers -->
      {#each SKYLINE as [x, width, share, far]}
        <rect {x} y={ROAD_Y - share * (ROAD_Y - top)} {width} height={share * (ROAD_Y - top)} fill={far ? '#D2DAD5' : '#C6D0CA'} />
      {/each}

      <!-- Ground layers: asphalt, gravel base, soil -->
      <rect x="0" y={ROAD_Y} width={W} height="30" fill="#232528" />
      <rect x="0" y={ROAD_Y + 30} width={W} height="50" fill="#7A6A58" />
      <rect x="0" y={ROAD_Y + 30} width={W} height="50" fill="url(#depth-gravel)" />
      <rect x="0" y={ROAD_Y + 80} width={W} height={H - ROAD_Y - 80} fill="#635648" />
      <path d="M0 {ROAD_Y} H{W} M0 {ROAD_Y + 30} H{W} M0 {ROAD_Y + 80} H{W}" stroke="#161615" stroke-width="1.5" />
      <text x="16" y={ROAD_Y + 20} class="layer-label">ASPHALT</text>
      <text x="16" y={ROAD_Y + 60} class="layer-label">GRAVEL</text>
      <text x="16" y={ROAD_Y + 110} class="layer-label">SOIL</text>

      <!-- Painted lane dashes, broken by the crater -->
      <line x1="150" y1={ROAD_Y + 15} x2={CX - w - 12} y2={ROAD_Y + 15} stroke="#F4C400" stroke-width="4" stroke-dasharray="26 18" />
      <line x1={CX + w + 12} y1={ROAD_Y + 15} x2={W} y2={ROAD_Y + 15} stroke="#F4C400" stroke-width="4" stroke-dasharray="26 18" />

      <!-- The crater: open air (a void at level 8) -->
      <path d={crater} fill={level === 8 ? '#0B0718' : '#DCE3DF'} />

      <!-- Things found inside, kept inside the crater -->
      <g clip-path="url(#depth-crater-clip)">
        {#if level === 4}
          <g transform="translate({CX + 4} {ROAD_Y + d - 12}) rotate(-20)">
            <ellipse rx="22" ry="9" fill="#D6DADF" stroke="#161615" stroke-width="2" />
            <ellipse rx="8" ry="3.5" fill="#5E5C56" />
          </g>
        {:else if level === 5}
          <polyline
            points="{CX - 30},{ROAD_Y + d - 14} {CX - 22},{ROAD_Y + d - 30} {CX - 14},{ROAD_Y + d - 14} {CX - 6},{ROAD_Y + d - 30} {CX + 2},{ROAD_Y + d - 14} {CX + 10},{ROAD_Y + d - 30} {CX + 16},{ROAD_Y + d - 20}"
            fill="none" stroke="#E8A510" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"
          />
        {:else if level === 6}
          <rect x={CX - w} y={ROAD_Y + d * 0.3} width={w * 2} height={d} fill="#3B8296" opacity="0.9" />
          <path d="M {CX - w} {ROAD_Y + d * 0.3} q 12 -5 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0" fill="none" stroke="#FAF8F3" stroke-opacity="0.65" stroke-width="2" />
          <g class="duck" transform="translate({CX + 18} {ROAD_Y + d * 0.3 - 6})">
            <ellipse cx="0" cy="0" rx="13" ry="8" fill="#F4C400" stroke="#161615" stroke-width="1.6" />
            <circle cx="9" cy="-9" r="6" fill="#F4C400" stroke="#161615" stroke-width="1.6" />
            <path d="M 14 -9 l 6 1.5 l -6 1.5 z" fill="#E84A1A" />
            <circle cx="10.5" cy="-10.5" r="1.2" fill="#161615" />
          </g>
        {:else if level === 7}
          <g transform="translate({CX - 10} {ROAD_Y + d - 40}) rotate(28)">
            <path d="M 0 -34 L 15 12 L -15 12 Z" fill="#E84A1A" stroke="#161615" stroke-width="1.5" />
            <path d="M -6 -16 L 6 -16 L 9 -6 L -9 -6 Z" fill="#FAF8F3" />
            <rect x="-20" y="12" width="40" height="6" fill="#E84A1A" stroke="#161615" stroke-width="1.5" />
          </g>
        {:else if level === 8}
          <g class="vortex" style="transform-origin: {CX}px {H - 40}px">
            {#each [70, 52, 36, 22, 10] as r, i}
              <ellipse cx={CX} cy={H - 40} rx={r} ry={r * 0.35} fill="none" stroke={i % 2 ? '#F4C400' : '#7C3AED'} stroke-opacity={0.35 + i * 0.15} stroke-width="2" stroke-dasharray="18 10" />
            {/each}
          </g>
        {/if}
      </g>
      <path d={crater} fill="none" stroke="#161615" stroke-width="2" />

      <!-- Things on the road -->
      {#if level === 1}
        <g transform="translate({CX + w + 34} {ROAD_Y - 9}) rotate(-78)">
          <path d="M -9 -14 L 9 -14 L 7 14 L -7 14 Z" fill="#FAF8F3" stroke="#161615" stroke-width="1.5" />
          <rect x="-10" y="-17" width="20" height="4" fill="#161615" />
          <rect x="-6" y="-4" width="12" height="6" fill="#E84A1A" />
        </g>
        <ellipse cx={CX + w + 6} cy={ROAD_Y + 1} rx="18" ry="3" fill="#6B3E26" />
      {:else if level === 2}
        <g transform="translate({CX - w - 26} {ROAD_Y - 5}) rotate(-12)">
          <rect x="-20" y="0" width="40" height="7" fill="#E84A1A" stroke="#161615" stroke-width="1.5" />
          <path d="M -10 1 q 10 -12 20 0" fill="none" stroke="#FAF8F3" stroke-width="3" />
        </g>
      {:else if level === 3}
        {#each [-36, 0, 36] as dx}
          <polyline points="{CX + dx - 8},{ROAD_Y - 54} {CX + dx + 4},{ROAD_Y - 42} {CX + dx - 4},{ROAD_Y - 32} {CX + dx + 8},{ROAD_Y - 20}" fill="none" stroke="#E84A1A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        {/each}
      {/if}

      <!-- The test car, a little hatchback side on; its origin is where the back wheel meets the road -->
      <g transform="translate({car.x + 22} {car.y}) rotate({car.angle}) scale({car.scale})">
        <g transform="translate(-36 -78.5)">
          <g transform="translate(54 4)">
            <path d="M2 14 L0 3 L12 3 L10 14 Z" fill="#FAF8F3" stroke="#161615" stroke-width="1.6" />
            <rect x="-1" y="1" width="14" height="3" fill="#161615" />
            <rect x="2" y="6.5" width="8" height="4" fill="#E84A1A" />
          </g>
          <path d="M16 44 L34 18 L94 18 L120 39 L144 44 L144 60 L10 60 L10 48 Z" fill="#FAF8F3" stroke="#161615" stroke-width="2.2" stroke-linejoin="round" />
          <path d="M38 23 L64 23 L64 39 L26 39 Z" fill="#176B45" stroke="#161615" stroke-width="1.6" />
          <path d="M70 23 L92 23 L108 39 L70 39 Z" fill="#176B45" stroke="#161615" stroke-width="1.6" />
          <rect x="12" y="49" width="130" height="4.5" fill="#E84A1A" />
          {#each [36, 36 + WHEEL_GAP] as wx}
            <circle cx={wx} cy="66" r="12.5" fill="#161615" stroke="#FAF8F3" stroke-width="2" />
            <circle cx={wx} cy="66" r="4.5" fill="#EFECE4" />
          {/each}
        </g>
      </g>

      {#if splashing}
        {#each [-30, -14, 4, 20, 34] as dx, i}
          <circle cx={CX + dx} cy={ROAD_Y - 14 - (i % 2) * 14} r={3 + (i % 3)} fill="#3B8296" />
        {/each}
      {/if}
    </svg>
    </div>

    <!-- Verdict -->
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t-[1.5px] border-tar bg-[#FAF8F3] px-3.5 py-2.5 text-[#161615]">
      <p class="text-sm font-semibold" role="status" aria-live="polite">{outcome || size.note}</p>
      <p class="shrink-0 font-mono text-xs font-bold uppercase tabular text-[#5E5C56]">{(counts[level] ?? 0).toLocaleString('en-IN')} on record</p>
    </div>
  </div>

  <!-- Pick a level -->
  <div class="grid grid-cols-2 gap-[1.5px] border-[1.5px] border-edge bg-edge sm:grid-cols-4" role="group" aria-label="Pick a depth level">
    {#each SIZES as s}
      <button
        type="button"
        on:click={() => select(s.level)}
        aria-pressed={level === s.level}
        disabled={driving}
        class="px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed
          {level === s.level ? (s.level === 8 ? 'bg-void text-[#FAF8F3]' : 'bg-tar text-sign') : 'bg-card text-ink hover:bg-gallery'}"
      >
        <span class="mb-0.5 flex items-center justify-between">
          <span class="font-mono text-xs font-bold tabular">0{s.level}</span>
          <span class="inline-block h-2.5 w-2.5 border border-tar" style="background:{s.color}" aria-hidden="true"></span>
        </span>
        <span class="block text-xs font-extrabold leading-tight">{s.name}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  .layer-label {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.1em;
    fill: rgb(250 248 243 / 0.55);
  }
  .duck {
    animation: bob 1.6s ease-in-out infinite;
  }
  .vortex {
    animation: spin 6s linear infinite;
  }
  @keyframes bob {
    50% { translate: 0 3px; }
  }
  @keyframes spin {
    to { rotate: 360deg; }
  }
  @media (prefers-reduced-motion: reduce) {
    .duck, .vortex { animation: none; }
  }
</style>
