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
<article class="group relative flex flex-col border-2 border-ink/15 bg-card transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-1 hover:border-ink hover:shadow-[6px_6px_0_rgb(var(--sign))] active:translate-y-0 active:shadow-none">
  <div class="relative aspect-[4/5] w-full overflow-hidden">
    <div class="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]">
      <ExhibitPhoto src={imageAt(data.image_url, 600, 750)} aspect="h-full w-full" />
    </div>

    <!-- Location caption over a bottom gradient -->
    <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-3 pb-2.5 pt-10">
      <h3 class="min-w-0 truncate font-display text-sm font-bold text-white">
        {getDisplayLocation(data.location)}
      </h3>
    </div>

    <!-- The photo and caption are one click target that opens the details -->
    <button
      type="button"
      on:click={() => onSelect(data)}
      class="absolute inset-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sign"
      aria-label="Open details: pothole at {getDisplayLocation(data.location)}"
    ></button>
  </div>

  <!-- Single uniform strip: depth meter + age on the left, vote on the right -->
  <div class="flex items-center justify-between gap-3 px-3 py-2.5">
    <span class="flex min-w-0 items-center gap-2.5" role="img" aria-label="Depth {sizeInfo.level} of 8, {sizeInfo.label}">
      <DepthMeter level={sizeInfo.level} />
      <span class="truncate font-mono text-[13px] text-ink-3">{age}</span>
    </span>
    <span class="relative z-10 flex-shrink-0">
      <UpvoteButton {onVote} {voted} votes={data.votes} {soundEnabled} compact />
    </span>
  </div>
</article>
