<script lang="ts">
  // Museum-style caption plaque: black strip, mono text, orange exhibit number
  export let code: string;
  export let lines: string[] = [];
</script>

<div class="bg-ink px-4 py-3">
  <p class="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-sign">{code}</p>
  {#if lines.filter(Boolean).length}
    <p class="mt-1 font-mono text-[11px] leading-relaxed text-gallery/75">
      {lines.filter(Boolean).join('  ·  ')}
    </p>
  {/if}
</div>
