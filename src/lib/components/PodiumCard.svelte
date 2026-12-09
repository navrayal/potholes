<script lang="ts">
  import { Hourglass, ArrowDownToLine, TrendingUp } from 'lucide-svelte';
  import ExhibitPhoto from './ExhibitPhoto.svelte';
  import { getSizeFromSeverity, getDisplayLocation, daysOnDisplay, imageAt, type Report } from '$lib/stores';

  // One award tile of the Hall of Fame
  const AWARDS = {
    old: { title: 'Longest wait', icon: Hourglass },
    deep: { title: 'Deepest', icon: ArrowDownToLine },
    rising: { title: 'Rising star', icon: TrendingUp }
  };

  export let kind: keyof typeof AWARDS;
  export let data: Report;
  export let onSelect: (data: Report) => void;

  $: award = AWARDS[kind];
  $: days = daysOnDisplay(data.created_at);
  $: figure = kind === 'old'
    ? (days === null ? '' : `${days.toLocaleString('en-IN')} ${days === 1 ? 'day' : 'days'}`)
    : kind === 'deep'
      ? getSizeFromSeverity(data.severity).name
      : `${data.votes.toLocaleString('en-IN')} ${data.votes === 1 ? 'hit' : 'hits'}`;
</script>

<article class="tactile-card group relative flex flex-col overflow-hidden text-ink">
  <div class="aspect-[16/10] w-full overflow-hidden border-b-[1.5px] border-tar">
    <div class="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]">
      <ExhibitPhoto src={imageAt(data.image_url, 640, 400)} aspect="h-full w-full" />
    </div>
  </div>

  <div class="flex flex-col gap-2 p-5">
    <span class="sign-tag self-start">
      <svelte:component this={award.icon} size={14} strokeWidth={2.5} aria-hidden="true" />
      {award.title}
    </span>
    <p class="font-display text-4xl leading-none">{figure}</p>
    <h3 class="min-w-0 truncate text-lg font-extrabold">
      <button
        type="button"
        on:click={() => onSelect(data)}
        class="max-w-full truncate text-left underline-offset-4 after:absolute after:inset-0 group-hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-tar"
      >
        {getDisplayLocation(data.location)}
      </button>
    </h3>
    <p class="font-serif text-lg italic leading-snug text-ink-2">{getSizeFromSeverity(data.severity).note}</p>
  </div>
</article>
