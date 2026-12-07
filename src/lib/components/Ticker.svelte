<script lang="ts">
  // Marquee strip: the most-hit potholes scrolling like a museum marquee.
  // Purely decorative repetition for the loop; reduced-motion users see a
  // static strip (handled in app.css).
  export let items: { label: string; hits: number }[] = [];
</script>

{#if items.length > 0}
  <div class="marquee overflow-hidden border-y border-ink/10 bg-ink py-3 text-gallery" aria-hidden="true">
    <div class="marquee-track flex w-max items-center gap-8">
      {#each [...items, ...items] as item, i (i)}
        <span class="flex items-center gap-8 whitespace-nowrap text-sm font-semibold uppercase tracking-[0.18em]">
          {item.label}
          <span class="tabular-nums text-sign">{item.hits.toLocaleString('en-IN')} hits</span>
          <span class="text-sign" aria-hidden="true">◆</span>
        </span>
      {/each}
    </div>
  </div>
{/if}
