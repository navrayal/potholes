<script lang="ts">
  import { playPopSound } from '$lib/stores';
  import AnimatedCounter from './AnimatedCounter.svelte';

  export let onVote: () => void;
  export let votes: number = 0;
  export let soundEnabled: boolean = true;

  let popped = false;

  function handleClick(e: MouseEvent) {
    e.stopPropagation();
    e.preventDefault();

    popped = true;
    setTimeout(() => popped = false, 150);

    playPopSound(soundEnabled);
    onVote();
  }
</script>

<button
  type="button"
  on:click={handleClick}
  aria-label="I hit this too, {votes} so far"
  class="group/vote flex h-11 flex-shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-raised px-4 text-sm font-semibold text-ink transition-[background-color,color,transform] duration-150 hover:bg-ink hover:text-gallery active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign focus-visible:ring-offset-2"
>
  <span aria-hidden="true">I hit this too</span>
  <span class="inline-flex items-center font-bold text-sign-ink transition-[transform,color] group-hover/vote:text-sign-light dark:group-hover/vote:text-[#c2410c] duration-150 {popped ? 'scale-125' : ''}" aria-hidden="true">
    <AnimatedCounter value={votes} fontSize={14} />
  </span>
</button>
