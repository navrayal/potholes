<script lang="ts">
  import { Sun, Moon } from 'lucide-svelte';

  export let dark: boolean;
  export let onToggle: () => void;

  $: label = dark ? 'Switch to light mode' : 'Switch to dark mode';
</script>

<button
  type="button"
  on:click={onToggle}
  aria-label={label}
  title={label}
  class="flex h-10 w-10 items-center justify-center rounded-none text-ink-2 transition-colors hover:bg-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
>
  {#if dark}
    <Sun size={18} strokeWidth={1.75} aria-hidden="true" />
  {:else}
    <Moon size={18} strokeWidth={1.75} aria-hidden="true" />
  {/if}
</button>
