<script lang="ts">
  import { Hourglass, ArrowDownToLine, CalendarPlus } from 'lucide-svelte';
  import ExhibitPhoto from './ExhibitPhoto.svelte';
  import { getSizeFromSeverity, getDisplayLocation, daysOnDisplay, formatDate, imageAt, type Report } from '$lib/stores';

  // One award tile of the Hall of Fame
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

<article class="group relative flex flex-col border-2 border-ink bg-card transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[6px_6px_0_rgb(var(--sign))] active:translate-y-0 active:shadow-none">
  <!-- Award header strip -->
  <span class="flex items-center gap-2 bg-sign px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-ink">
    <svelte:component this={award.icon} size={14} strokeWidth={2.5} aria-hidden="true" />
    {award.title}
  </span>

  <div class="photo-frame aspect-[4/3] w-full overflow-hidden">
    <div class="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]">
      <ExhibitPhoto src={imageAt(data.image_url, 500, 375)} aspect="h-full w-full" />
    </div>
  </div>

  <div class="flex min-w-0 items-baseline justify-between gap-2 px-3 py-3">
    <h3 class="min-w-0 truncate font-display text-sm font-bold">
      <button
        type="button"
        on:click={() => onSelect(data)}
        class="max-w-full truncate text-left decoration-sign decoration-2 underline-offset-4 after:absolute after:inset-0 group-hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-sign"
      >
        {getDisplayLocation(data.location)}
      </button>
    </h3>
    <span class="flex-shrink-0 font-mono text-xs font-bold tabular-nums text-sign-ink">{figure}</span>
  </div>
</article>
