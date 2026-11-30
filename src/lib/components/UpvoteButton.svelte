<script lang="ts">
  import { Check } from 'lucide-svelte';
  import { playPopSound } from '$lib/stores';
  import AnimatedCounter from './AnimatedCounter.svelte';

  export let onVote: () => void;
  export let votes: number = 0;
  export let voted = false;
  export let soundEnabled: boolean = true;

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
  class="group/vote flex h-11 flex-shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign focus-visible:ring-offset-2
    {voted ? 'bg-sign/15 text-sign-ink' : 'bg-raised text-ink hover:bg-ink hover:text-gallery active:scale-[0.97]'}"
>
  {#if voted}
    <Check size={16} strokeWidth={2.5} aria-hidden="true" />
    <span aria-hidden="true">You hit this</span>
  {:else}
    <span aria-hidden="true">I hit this too</span>
  {/if}
  <span class="inline-flex items-center font-bold text-sign-ink transition-[transform,color] duration-150 {voted ? '' : 'group-hover/vote:text-sign-light dark:group-hover/vote:text-[#c2410c]'} {popped ? 'scale-125' : ''}" aria-hidden="true">
    <AnimatedCounter value={votes} fontSize={14} />
  </span>
</button>
