<script lang="ts">
  // Exhibit caption under a featured photo, in the normal card colours
  export let code: string;
  export let lines: string[] = [];
  export let note = '';

  $: shown = lines.filter(Boolean);
</script>

<div class="bg-card px-4 py-3 text-ink">
  <p class="font-mono text-xs font-bold uppercase tracking-wider text-interstate dark:text-[#5FBF8F]">{code}</p>
  {#if shown.length}
    <p class="mt-0.5 font-display text-lg leading-tight">{shown[0]}</p>
    {#if shown.length > 1}
      <p class="meta-list mt-1 text-sm leading-relaxed text-ink-2">{#each shown.slice(1) as item}<span>{item}</span>{/each}</p>
    {/if}
  {/if}
  {#if note}
    <p class="mt-1.5 font-serif text-lg italic text-ink-2">{note}</p>
  {/if}
</div>
