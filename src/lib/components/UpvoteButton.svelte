<script lang="ts">
  import { Check, Plus } from 'lucide-svelte';
  import { playPopSound } from '$lib/stores';
  import AnimatedCounter from './AnimatedCounter.svelte';

  export let onVote: () => void;
  export let votes: number = 0;
  export let voted = false;
  export let soundEnabled: boolean = true;
  // Full width for the detail modal; the card footer passes false
  export let fullWidth = true;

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
  class="group/vote flex flex-shrink-0 items-center whitespace-nowrap rounded-md border-2 font-bold transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2
    {fullWidth ? 'h-11 w-full justify-center gap-2 px-4' : 'h-11 w-fit gap-2 px-4'}
    {voted
      ? 'border-ink/20 bg-card text-ink hover:border-ink/40 focus-visible:ring-sign'
      : 'border-tar bg-sign text-tar hover:bg-tar hover:text-sign focus-visible:ring-ink'}
    active:translate-x-[1px] active:translate-y-[1px]"
>
  {#if voted}
    <Check size={16} strokeWidth={2.5} aria-hidden="true" />
    <span aria-hidden="true">You hit this</span>
  {:else}
    <Plus size={16} strokeWidth={3} aria-hidden="true" />
    <span aria-hidden="true">I hit this too</span>
  {/if}
  <span class="inline-flex items-center font-bold transition-[transform,color] duration-150 {voted ? 'text-ink group-hover/vote:text-sign-ink' : 'text-tar group-hover/vote:text-sign'} {popped ? 'scale-125' : ''}" aria-hidden="true">
    <AnimatedCounter value={votes} fontSize={15} />
  </span>
</button>
