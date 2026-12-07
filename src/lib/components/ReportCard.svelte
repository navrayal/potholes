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

<article class="group relative flex flex-col rounded-[20px] bg-card p-2 shadow-[0_1px_2px_rgb(var(--shadow)/0.04),0_12px_32px_-16px_rgb(var(--shadow)/0.18)] ring-1 ring-ink/5 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:-rotate-1 hover:shadow-[0_2px_4px_rgb(var(--shadow)/0.04),0_24px_48px_-16px_rgb(var(--shadow)/0.28)]">
  <div class="relative overflow-hidden rounded-[14px]">
    <div class="transition-transform duration-500 ease-out group-hover:scale-[1.04]">
      <ExhibitPhoto src={imageAt(data.image_url, 600, 450)} />
    </div>
    <!-- Severity sticker, stamped across the corner of the photo -->
    <span
      class="absolute -right-1.5 top-3 rotate-3 rounded-[6px] bg-sign px-2 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-gallery shadow-[0_4px_12px_-4px_rgb(var(--sign)/0.7)]"
      aria-hidden="true"
    >
      {sizeInfo.label} · {sizeInfo.level}/8
    </span>
  </div>

  <div class="flex flex-1 flex-col px-3 pb-3 pt-4">
    <div class="flex items-baseline justify-between gap-3">
      <h3 class="min-w-0 truncate font-display text-xl font-semibold tracking-[-0.015em]">
        <!-- The ::after layer makes the whole card open the details -->
        <button
          type="button"
          on:click={() => onSelect(data)}
          class="max-w-full truncate text-left after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-sign"
        >
          {getDisplayLocation(data.location)}
        </button>
      </h3>
      {#if age}<span class="flex-shrink-0 text-[13px] text-ink-3">{age}</span>{/if}
    </div>

    <!-- Depth meter: bars grow taller with severity -->
    <div class="mt-2.5 flex items-center gap-2.5" role="img" aria-label="Depth {sizeInfo.level} of 8, {sizeInfo.label}">
      <DepthMeter level={sizeInfo.level} />
      <span class="text-sm font-medium text-ink-2">{sizeInfo.label}</span>
    </div>

    <p class="mt-3 text-[15px] leading-relaxed text-ink-2">{sizeInfo.note}</p>

    <div class="relative z-10 mt-auto pt-4 [&>button]:w-full">
      <UpvoteButton {onVote} {voted} votes={data.votes} {soundEnabled} />
    </div>
  </div>
</article>
