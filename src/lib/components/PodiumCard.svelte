<script lang="ts">
  import { Hourglass, ArrowDownToLine, CalendarPlus } from 'lucide-svelte';
  import ExhibitPhoto from './ExhibitPhoto.svelte';
  import { getSizeFromSeverity, getDisplayLocation, daysOnDisplay, formatDate, imageAt, type Report } from '$lib/stores';

  // One row of the Hall of Fame
  const AWARDS = {
    old: { title: 'Longest wait', icon: Hourglass },
    deep: { title: 'Deepest', icon: ArrowDownToLine },
    new: { title: 'Newest arrival', icon: CalendarPlus }
  };

  export let kind: keyof typeof AWARDS;
  export let data: Report;
  export let onSelect: (data: Report) => void;

  $: award = AWARDS[kind];
  $: days = daysOnDisplay(data.created_at);
  $: figure = kind === 'old'
    ? (days === null ? '' : `${days.toLocaleString('en-IN')} ${days === 1 ? 'day' : 'days'}`)
    : kind === 'deep'
      ? getSizeFromSeverity(data.severity).label
      : formatDate(data.created_at);
</script>

<article class="group relative flex items-center gap-4 py-4 sm:gap-5">
  <div class="flex w-16 flex-shrink-0 flex-col items-center gap-1.5 sm:w-20">
    <span class="flex h-9 w-9 items-center justify-center rounded-full bg-sign/15 text-sign-ink ring-1 ring-sign/25">
      <svelte:component this={award.icon} size={16} strokeWidth={2} aria-hidden="true" />
    </span>
    <div class="w-full overflow-hidden rounded-xl">
      <ExhibitPhoto src={imageAt(data.image_url, 160, 160)} aspect="aspect-square" />
    </div>
  </div>
  <div class="min-w-0 flex-1">
    <p class="text-[13px] font-medium text-sign-ink">
      {award.title}
    </p>
    <h3 class="mt-0.5 truncate font-display text-xl font-semibold tracking-[-0.015em]">
      <button
        type="button"
        on:click={() => onSelect(data)}
        class="max-w-full truncate text-left decoration-sign decoration-2 underline-offset-4 after:absolute after:inset-0 group-hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-sign"
      >
        {getDisplayLocation(data.location)}
      </button>
    </h3>
  </div>
  <p class="flex-shrink-0 text-right font-display text-lg font-semibold tabular-nums text-ink-2">{figure}</p>
</article>
