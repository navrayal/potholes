<script lang="ts">
  import { Check, Plus } from 'lucide-svelte';
  import { playPopSound, pickJoltLine, prefersReducedMotion } from '$lib/stores';
  import AnimatedCounter from './AnimatedCounter.svelte';

  export let onVote: () => void;
  export let votes: number = 0;
  export let voted = false;
  export let soundEnabled: boolean = true;
  // Full width for the detail modal; the card footer passes false
  export let fullWidth = true;

  let popped = false;
  // Hitting the pothole: the button jolts like a suspension, gravel flies and a line pops up
  let jolting = false;
  let burst = 0; // bumps each vote, so the gravel and the line start over
  let joltLine = '';
  // Each piece of gravel's direction and distance, in px
  const GRAVEL = [[-34, -26], [-18, -40], [4, -44], [22, -36], [36, -20], [-40, -6], [42, -4]];

  function handleClick(e: MouseEvent) {
    e.stopPropagation();
    e.preventDefault();

    if (!voted) {
      popped = true;
      setTimeout(() => popped = false, 150);
      playPopSound(soundEnabled);
      if (!prefersReducedMotion()) {
        joltLine = pickJoltLine();
        burst += 1;
        jolting = false;
        // Restart the jolt even on quick repeat clicks
        requestAnimationFrame(() => (jolting = true));
        setTimeout(() => (jolting = false), 450);
      }
    }
    onVote();
  }
</script>

<button
  type="button"
  on:click={handleClick}
  aria-pressed={voted}
  aria-label={voted ? `You hit this, ${votes} so far` : `I hit this too, ${votes} so far`}
  class="group/vote relative flex flex-shrink-0 {jolting ? 'jolt' : ''} tactile-btn items-center whitespace-nowrap text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign focus-visible:ring-offset-2
    {fullWidth ? 'h-11 w-full justify-center gap-2 px-4' : 'h-10 w-fit gap-2 px-3.5'}
    {voted
      ? 'bg-cone text-[#FAF8F3]'
      : 'bg-gallery text-ink hover:bg-sign hover:text-tar'}"
>
  {#if voted}
    <Check size={16} strokeWidth={2.5} aria-hidden="true" />
    <span aria-hidden="true">You hit this</span>
  {:else}
    <Plus size={16} strokeWidth={3} aria-hidden="true" />
    <span aria-hidden="true">I hit this too</span>
  {/if}
  <span class="inline-flex items-center font-mono font-bold tabular transition-transform duration-150 {popped ? 'scale-125' : ''}" aria-hidden="true">
    <AnimatedCounter value={votes} fontSize={15} />
  </span>
  {#key burst}
    {#if burst > 0}
      <span class="pointer-events-none absolute inset-0" aria-hidden="true">
        {#each GRAVEL as [dx, dy], i}
          <span class="gravel" style="--dx: {dx}px; --dy: {dy}px; --size: {4 + (i % 3)}px"></span>
        {/each}
        <span class="jolt-line">{joltLine}</span>
      </span>
    {/if}
  {/key}
</button>

<style>
  /* The button drops and springs back, like a wheel going through a pothole */
  .jolt {
    animation: jolt 420ms cubic-bezier(0.3, 0.7, 0.4, 1);
  }
  @keyframes jolt {
    0% { transform: translateY(0) rotate(0); }
    20% { transform: translateY(5px) rotate(-1.5deg); }
    45% { transform: translateY(-3px) rotate(1deg); }
    70% { transform: translateY(1px) rotate(-0.4deg); }
    100% { transform: translateY(0) rotate(0); }
  }
  /* Bits of gravel thrown up from the middle of the button */
  .gravel {
    position: absolute;
    left: 50%;
    top: 50%;
    width: var(--size);
    height: var(--size);
    background: rgb(var(--tar));
    box-shadow: 0 0 0 1px rgb(var(--sign));
    opacity: 0;
    animation: gravel 650ms cubic-bezier(0.2, 0.8, 0.3, 1) forwards;
  }
  @keyframes gravel {
    0% { opacity: 1; transform: translate(-50%, -50%) rotate(0); }
    100% { opacity: 0; transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy) + 14px)) rotate(200deg); }
  }
  /* The stamped line that floats up over the button */
  .jolt-line {
    position: absolute;
    left: 50%;
    bottom: 100%;
    z-index: 10;
    padding: 2px 8px;
    border: 1.5px solid rgb(var(--tar));
    background: rgb(var(--sign));
    box-shadow: 2px 2px 0 rgb(var(--tar));
    color: rgb(var(--tar));
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
    white-space: nowrap;
    opacity: 0;
    animation: stamp 1100ms ease-out forwards;
  }
  @keyframes stamp {
    0% { opacity: 0; transform: translate(-50%, 8px) rotate(-8deg) scale(1.4); }
    15% { opacity: 1; transform: translate(-50%, 0) rotate(-5deg) scale(1); }
    70% { opacity: 1; transform: translate(-50%, -14px) rotate(-5deg); }
    100% { opacity: 0; transform: translate(-50%, -26px) rotate(-5deg); }
  }
  @media (prefers-reduced-motion: reduce) {
    .jolt, .gravel, .jolt-line { animation: none; }
  }
</style>
