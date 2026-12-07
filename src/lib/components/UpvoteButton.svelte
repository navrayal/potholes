<script lang="ts">
  import { Check } from 'lucide-svelte';
  import { playPopSound } from '$lib/stores';
  import AnimatedCounter from './AnimatedCounter.svelte';

  export let onVote: () => void;
  export let votes: number = 0;
  export let voted = false;
  export let soundEnabled: boolean = true;
  // Compact variant for tight card footers; full variant for the detail modal
  export let compact = false;

  let popped = false;

  function handleClick(e: MouseEvent) {
    e.stopPropagation();
    e.preventDefault();

    if (!voted) {
      popped = true;
      setTimeout(() => popped = false, 150);
      playPopSound(soundEnabled);
    }
    onVote();
  }
</script>

<button
  type="button"
  on:click={handleClick}
  aria-pressed={voted}
  aria-label={voted ? `You hit this, ${votes} so far` : `I hit this too, ${votes} so far`}
  class="group/vote flex flex-shrink-0 items-center justify-center whitespace-nowrap border-2 font-mono font-bold uppercase tracking-[0.08em] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign focus-visible:ring-offset-2
    {compact ? 'h-8 gap-1 px-2.5' : 'h-11 w-full gap-2 px-4'}
    {voted ? 'border-sign bg-sign/15 text-sign-ink' : 'border-ink bg-card text-ink hover:bg-ink hover:text-gallery active:translate-x-[1px] active:translate-y-[1px]'}"
>
  {#if voted}
    <Check size={compact ? 12 : 16} strokeWidth={2.5} aria-hidden="true" />
    {#if !compact}<span aria-hidden="true">You hit this</span>{/if}
  {:else if !compact}
    <span aria-hidden="true">I hit this too</span>
  {/if}
  <span class="inline-flex items-center font-bold text-sign-ink transition-[transform,color] duration-150 {voted ? '' : 'group-hover/vote:text-sign-light dark:group-hover/vote:text-[#c2410c]'} {popped ? 'scale-125' : ''}" aria-hidden="true">
    <AnimatedCounter value={votes} fontSize={compact ? 11 : 14} />
  </span>
</button>
