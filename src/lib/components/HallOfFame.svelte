<script lang="ts">
  import { Crown, Medal } from 'lucide-svelte';
  import SectionHeading from './SectionHeading.svelte';
  import PodiumCard from './PodiumCard.svelte';
  import UpvoteButton from './UpvoteButton.svelte';
  import ExhibitPhoto from './ExhibitPhoto.svelte';
  import { reveal } from '$lib/actions/reveal';
  import { getSizeFromSeverity, getDisplayLocation, imageAt, badgeText, type Award, type Report } from '$lib/stores';

  // The most hit potholes, best first (the fourth only feeds the "catching up" tip)
  export let leaders: Report[] = [];
  export let awards: Award[] = [];
  export let votedIds: Set<string> = new Set();
  export let soundEnabled = true;
  export let onVote: (id: string | number) => void = () => {};
  export let onSelect: (data: Report) => void = () => {};

  // #2 on the left, #1 raised in the middle, #3 on the right.
  // rise: when each one comes up onto the podium (ms), third place first and the winner last
  const SLOTS = [
    { rank: 2, tag: '#2 Silver crater', border: '#A7AEB5', badge: 'bg-[#D6DBE0]', order: 'order-2 lg:order-1', rise: 180 },
    { rank: 1, tag: '#1 Reigning legend', border: '#F4C400', badge: 'bg-sign', order: 'order-1 lg:order-2 lg:-mt-7', rise: 380 },
    { rank: 3, tag: '#3 Bronze hazard', border: '#CD7F32', badge: 'bg-[#D99352]', order: 'order-3', rise: 0 }
  ];

  // The pedestals rise into place once the podium scrolls into view
  let risen = false;

  $: gap = leaders.length >= 4 ? leaders[2].votes - leaders[3].votes : null;
</script>

<section id="hall-of-fame" class="scroll-mt-16 border-y-[1.5px] border-edge bg-raised text-ink" aria-labelledby="fame-heading" use:reveal>
  <div class="road-dashes" aria-hidden="true"></div>
  <div class="mx-auto w-full max-w-[1440px] px-5 py-12 sm:px-8 sm:py-16">
    <div class="flex flex-wrap items-end justify-between gap-6">
      <SectionHeading number="01" eyebrow="Live podium" headingId="fame-heading" title="Hall of Fame" subtitle="The craters India hit the most." />
      {#if gap !== null}
        <p class="border-[1.5px] border-edge bg-card px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-ink-3">
          Tip: #4 is only <span class="text-cone">{gap.toLocaleString('en-IN')}</span> {gap === 1 ? 'hit' : 'hits'} behind #3
        </p>
      {/if}
    </div>

    {#if leaders.length >= 3}
      <div class="mt-12 grid items-end gap-6 lg:grid-cols-3" use:reveal={{ onVisible: () => (risen = true) }}>
        {#each SLOTS as slot (slot.rank)}
          {@const p = leaders[slot.rank - 1]}
          {@const size = getSizeFromSeverity(p.severity)}
          {@const first = slot.rank === 1}
          <article
            class="pedestal relative flex flex-col overflow-hidden border-2 bg-card transition-transform duration-200 hover:-translate-y-1.5 {slot.order} {first ? 'gold-shimmer shadow-[6px_6px_0_#F4C400]' : 'shadow-[4px_4px_0_rgb(var(--edge))]'} {risen ? 'risen' : ''}"
            style="border-color:{slot.border};--rise-delay:{slot.rise}ms"
          >
            <div class="flex items-center justify-between border-b-2 px-4 py-2.5 {first ? 'bg-sign/15' : 'bg-gallery'}" style="border-color:{slot.border}">
              <span class="flex items-center gap-2">
                {#if first}
                  <Crown size={18} strokeWidth={2} class="text-sign-ink" aria-hidden="true" />
                {:else}
                  <Medal size={16} strokeWidth={2} style="color:{slot.border}" aria-hidden="true" />
                {/if}
                <span class="px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-tar {slot.badge}">{slot.tag}</span>
              </span>
              <span class="px-2 py-0.5 font-mono text-xs font-bold" style="background:{size.color};color:{badgeText(size.color)}">LVL 0{size.level}</span>
            </div>

            <button
              type="button"
              on:click={() => onSelect(p)}
              class="group relative block w-full overflow-hidden border-b border-ink/15 {first ? 'aspect-[4/3]' : 'aspect-[16/10]'}"
              aria-label="Open details: pothole at {getDisplayLocation(p.location)}"
            >
              <span class="block h-full w-full transition-transform duration-300 group-hover:scale-105">
                <ExhibitPhoto src={imageAt(p.image_url, 640, 480)} aspect="h-full w-full" />
              </span>
              <span class="absolute inset-0 flex items-center justify-center bg-road/40 opacity-0 transition-opacity group-hover:opacity-100">
                <span class="border border-sign bg-road/90 px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-sign">Inspect →</span>
              </span>
            </button>

            <div class="flex flex-1 flex-col p-4 sm:p-5">
              <p class="mb-1 truncate font-mono text-xs font-bold uppercase tracking-wider text-interstate dark:text-[#5FBF8F]">Exhibit Nº {p.id} · {size.name}</p>
              <h3 class="font-display leading-tight {first ? 'text-2xl sm:text-[26px]' : 'text-xl'}">{getDisplayLocation(p.location)}</h3>
              <p class="mt-2 line-clamp-2 flex-1 font-serif text-lg italic leading-snug text-ink-2">“{size.note}”</p>
              <div class="mt-4 flex items-center justify-between gap-2 border-t border-ink/15 pt-3">
                <button type="button" on:click={() => onSelect(p)} class="font-mono text-xs font-bold text-ink-3 underline underline-offset-4 hover:text-ink">Inspect</button>
                <UpvoteButton onVote={() => onVote(p.id)} voted={votedIds.has(String(p.id))} votes={p.votes} {soundEnabled} fullWidth={false} />
              </div>
            </div>
          </article>
        {/each}
      </div>
    {/if}

    {#if awards.length > 0}
      <h3 class="mt-16 font-mono text-xs font-bold uppercase tracking-[0.14em] text-interstate dark:text-[#5FBF8F]">Special awards</h3>
      <div class="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {#each awards as award (award.kind)}
          <PodiumCard kind={award.kind} data={award.data} {onSelect} />
        {/each}
      </div>
    {/if}
  </div>
  <div class="road-dashes" aria-hidden="true"></div>
</section>

<style>
  /* Each pedestal starts below its spot and springs up into it */
  .pedestal {
    opacity: 0;
    translate: 0 48px;
  }
  .risen {
    animation: rise 750ms cubic-bezier(0.2, 0.9, 0.3, 1.25) var(--rise-delay) forwards;
  }
  @keyframes rise {
    to { opacity: 1; translate: 0 0; }
  }
  /* A band of gold light sweeps across the winner, over and over */
  .gold-shimmer::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 42%;
    background: linear-gradient(90deg, transparent, rgb(244 196 0 / 0.22), transparent);
    animation: shimmer-sweep 4.2s ease-in-out infinite;
    pointer-events: none;
  }
  @keyframes shimmer-sweep {
    from { transform: translateX(-160%) skewX(-24deg); }
    to { transform: translateX(260%) skewX(-24deg); }
  }
  @media (prefers-reduced-motion: reduce) {
    .pedestal { opacity: 1; translate: none; }
    .risen, .gold-shimmer::after { animation: none; }
  }
</style>
