<script lang="ts">
  // Eight bars that grow taller with depth; the filled ones show the severity
  export let level: number;
  export let size: 'sm' | 'lg' = 'sm';

  $: width = size === 'lg' ? 'w-2' : 'w-1.5';
  $: step = size === 'lg' ? 2.5 : 2;
  $: base = size === 'lg' ? 8 : 6;
</script>

<span class="flex items-end gap-[3px]" aria-hidden="true">
  {#each Array(8) as _, i}
    <span class="{width} rounded-full {i < level ? 'bg-sign' : 'bg-ink/10'}" style="height: {base + i * step}px"></span>
  {/each}
</span>
