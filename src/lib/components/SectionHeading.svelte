<script lang="ts">
  import { ArrowRight } from 'lucide-svelte';

  export let number: string;
  export let title: string;
  export let subtitle = '';
  export let headingId: string;
  export let arrow = false;
  export let onDark = false;
</script>

<div>
  <div class="inline-flex items-center gap-3.5 rounded-xl border-[3px] border-tar bg-sign px-5 py-3 text-tar">
    <span class="rounded bg-tar px-2 py-0.5 text-base font-bold text-sign">{number}</span>
    <h2 id={headingId} class="text-[28px] font-black uppercase leading-none tracking-[0.01em] sm:text-[40px]">{title}</h2>
    {#if arrow}
      <ArrowRight size={26} strokeWidth={2.6} aria-hidden="true" />
    {/if}
  </div>
  {#if subtitle}
    <p class="mt-3 text-lg {onDark ? 'text-chalk' : 'text-ink-2'}">{subtitle}</p>
  {/if}
</div>
