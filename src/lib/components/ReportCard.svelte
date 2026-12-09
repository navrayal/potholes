<script lang="ts">
  import UpvoteButton from './UpvoteButton.svelte';
  import ExhibitPhoto from './ExhibitPhoto.svelte';
  import { getSizeFromSeverity, getDisplayLocation, formatAge, imageAt, badgeText, type Report } from '$lib/stores';

  export let data: Report;
  export let onVote: () => void;
  export let voted = false;
  export let onSelect: (data: Report) => void;
  export let soundEnabled: boolean;

  $: sizeInfo = getSizeFromSeverity(data.severity);
  $: age = formatAge(data.created_at);
</script>

<!-- One anatomy per card: photo with badges, then a body whose footer sits at
     the bottom, so every card in a row lines up. -->
<article class="tactile-card group relative flex flex-col overflow-hidden">
  <div class="relative aspect-[4/3] w-full overflow-hidden border-b-[1.5px] border-tar bg-road">
    <div class="h-full w-full transition-transform duration-300 ease-out group-hover:scale-105">
      <ExhibitPhoto src={imageAt(data.image_url, 600, 450)} aspect="h-full w-full" />
    </div>

    <!-- Depth level badge in the level's colour -->
    <span
      class="absolute left-2.5 top-2.5 border-[1.5px] border-tar px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-wider shadow-[2px_2px_0_rgb(var(--tar))]"
      style="background:{sizeInfo.color};color:{badgeText(sizeInfo.color)}"
    >LVL 0{sizeInfo.level} · {sizeInfo.name}</span>

    <!-- Surveyor's crosshair and depth on hover -->
    <span class="pointer-events-none absolute inset-0 flex items-center justify-center bg-road/35 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true">
      <svg class="h-12 w-12 text-sign/90" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.4">
        <circle cx="24" cy="24" r="14" stroke-dasharray="3 3" />
        <line x1="24" y1="2" x2="24" y2="46" />
        <line x1="2" y1="24" x2="46" y2="24" />
      </svg>
      <span class="absolute bottom-2.5 right-2.5 border border-sign bg-road/90 px-2 py-0.5 font-mono text-xs font-bold tabular text-sign">DEPTH {sizeInfo.depth}</span>
    </span>

    <!-- The photo is one click target that opens the details -->
    <button
      type="button"
      on:click={() => onSelect(data)}
      class="absolute inset-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sign"
      aria-label="Open details: pothole at {getDisplayLocation(data.location)}"
    ></button>
  </div>

  <div class="flex flex-1 flex-col p-4">
    <p class="mb-1 flex items-center justify-between gap-2 font-mono text-xs font-bold uppercase tracking-wider text-interstate dark:text-[#5FBF8F]">
      <span class="truncate">Exhibit Nº {data.id}</span>
      <span class="shrink-0 tabular text-ink-3">{age}</span>
    </p>
    <h3 class="truncate font-display text-lg leading-tight text-ink transition-colors group-hover:text-cone sm:text-xl">{getDisplayLocation(data.location)}</h3>
    <p class="mt-2 line-clamp-2 flex-1 text-sm font-medium leading-relaxed text-ink-3">{sizeInfo.note}</p>
    <div class="mt-4 flex items-center justify-between gap-2 border-t border-ink/15 pt-3">
      <button type="button" on:click={() => onSelect(data)} class="font-mono text-xs font-bold text-ink-3 underline underline-offset-4 hover:text-ink">Inspect</button>
      <UpvoteButton {onVote} {voted} votes={data.votes} {soundEnabled} fullWidth={false} />
    </div>
  </div>
</article>
