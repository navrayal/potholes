<script lang="ts">
  import UpvoteButton from './UpvoteButton.svelte';
  import ExhibitPhoto from './ExhibitPhoto.svelte';
  import { getSizeFromSeverity, getDisplayLocation, formatAge, imageAt, type Report } from '$lib/stores';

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
<article class="group relative flex flex-col overflow-hidden rounded-lg border-2 border-ink bg-card transition-[transform,box-shadow] duration-200 dark:border-white/15 hover:-translate-y-1 hover:shadow-[6px_6px_0_rgb(var(--sign))] active:translate-y-0 active:shadow-none">
  <div class="relative aspect-[4/3] w-full overflow-hidden">
    <div class="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]">
      <ExhibitPhoto src={imageAt(data.image_url, 600, 450)} aspect="h-full w-full" />
    </div>

    <!-- Yellow diamond depth badge -->
    <span class="absolute left-3.5 top-3.5 flex h-[52px] w-[52px] items-center justify-center" aria-hidden="true">
      <span class="sign-diamond absolute h-9 w-9 rounded"></span>
      <span class="relative font-display text-2xl font-black text-tar">{sizeInfo.level}</span>
    </span>

    <!-- Age chip -->
    <span class="absolute bottom-3 right-3 rounded bg-tar px-2.5 py-1 text-[13px] text-white">{age}</span>

    <!-- The photo is one click target that opens the details -->
    <button
      type="button"
      on:click={() => onSelect(data)}
      class="absolute inset-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sign"
      aria-label="Open details: pothole at {getDisplayLocation(data.location)}"
    ></button>
  </div>

  <div class="flex flex-1 flex-col gap-1.5 p-4">
    <p class="meta-list text-[13px] text-ink-3"><span>Exhibit Nº {data.id}</span><span>depth {sizeInfo.level} of 8</span><span class="font-semibold text-ink-2">{sizeInfo.name}</span></p>
    <h3 class="truncate text-xl font-extrabold leading-tight">{getDisplayLocation(data.location)}</h3>
    <p class="line-clamp-2 italic text-[15px] text-ink-2">{sizeInfo.note}</p>
    <div class="mt-auto border-t-2 border-dashed border-ink/15 pt-3">
      <UpvoteButton {onVote} {voted} votes={data.votes} {soundEnabled} fullWidth={false} />
    </div>
  </div>
</article>
