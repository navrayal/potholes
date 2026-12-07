<script lang="ts">
  import UpvoteButton from './UpvoteButton.svelte';
  import ExhibitPhoto from './ExhibitPhoto.svelte';
  import DepthMeter from './DepthMeter.svelte';
  import { getSizeFromSeverity, getDisplayLocation, formatAge, imageAt, type Report } from '$lib/stores';

  export let data: Report;
  export let onVote: () => void;
  export let voted = false;
  export let onSelect: (data: Report) => void;
  export let soundEnabled: boolean;

  $: sizeInfo = getSizeFromSeverity(data.severity);
  $: age = formatAge(data.created_at);
</script>

<!-- One fixed-height anatomy: photo with caption overlay, then a single strip.
     No variable text, so every card in a row lines up. -->
<article class="group relative flex flex-col border-2 border-ink/15 bg-card transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-1 hover:border-ink hover:shadow-[6px_6px_0_rgb(var(--sign))]">
  <div class="relative">
    <div class="overflow-hidden">
      <div class="transition-transform duration-500 ease-out group-hover:scale-[1.04]">
        <ExhibitPhoto src={imageAt(data.image_url, 600, 450)} aspect="aspect-[4/3]" />
      </div>
    </div>

    <!-- Depth tag -->
    <span class="absolute left-0 top-0 bg-ink px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-gallery" aria-hidden="true">
      Depth {sizeInfo.level}/8
    </span>

    <!-- Caption bar, sitting on the photo -->
    <div class="absolute inset-x-0 bottom-0 flex items-baseline justify-between gap-2 bg-ink/85 px-3 py-2 backdrop-blur-[2px]">
      <h3 class="min-w-0 truncate font-display text-sm font-bold uppercase tracking-[-0.01em] text-gallery">
        <!-- The ::after layer makes the whole card open the details -->
        <button
          type="button"
          on:click={() => onSelect(data)}
          class="max-w-full truncate text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-sign"
        >
          {getDisplayLocation(data.location)}
        </button>
      </h3>
      <span class="flex-shrink-0 font-mono text-xs font-bold tabular-nums text-sign" aria-hidden="true">{data.votes.toLocaleString('en-IN')} hits</span>
    </div>
  </div>

  <!-- Single uniform strip: depth meter + age on the left, vote on the right -->
  <div class="flex items-center justify-between gap-3 px-3 py-2.5">
    <span class="flex min-w-0 items-center gap-2.5" role="img" aria-label="Depth {sizeInfo.level} of 8, {sizeInfo.label}">
      <DepthMeter level={sizeInfo.level} />
      <span class="truncate font-mono text-[10px] uppercase tracking-wide text-ink-3">{age}</span>
    </span>
    <span class="relative z-10 flex-shrink-0">
      <UpvoteButton {onVote} {voted} votes={data.votes} {soundEnabled} compact />
    </span>
  </div>
</article>
