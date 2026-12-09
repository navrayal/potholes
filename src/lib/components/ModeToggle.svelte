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
  class="flex h-10 w-10 items-center justify-center rounded-md text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign"
>
  {#if dark}
    <Sun size={18} strokeWidth={1.75} aria-hidden="true" />
  {:else}
    <Moon size={18} strokeWidth={1.75} aria-hidden="true" />
  {/if}
</button>
