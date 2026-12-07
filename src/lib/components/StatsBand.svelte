<script lang="ts">
  // The big-numbers strip: four oversized figures summing up the collection
  export let potholes = '0';
  export let hits = 0;
  export let deepest = '';
  export let bumpiestState = '';
</script>

<section class="border-b border-ink/10" aria-label="Collection statistics">
  <div class="mx-auto grid w-full max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-5 py-12 sm:px-8 lg:grid-cols-4">
    <div>
      <p class="font-display text-4xl font-bold tabular-nums tracking-[-0.03em] sm:text-5xl">{potholes}</p>
      <p class="mt-1.5 text-xs font-bold uppercase tracking-[0.18em] text-ink-3">Potholes on display</p>
    </div>
    <div>
      <p class="font-display text-4xl font-bold tabular-nums tracking-[-0.03em] text-sign-ink sm:text-5xl">{hits.toLocaleString('en-IN')}</p>
      <p class="mt-1.5 text-xs font-bold uppercase tracking-[0.18em] text-ink-3">Hits logged</p>
    </div>
    <div>
      <p class="font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">{deepest || '—'}</p>
      <p class="mt-1.5 text-xs font-bold uppercase tracking-[0.18em] text-ink-3">Deepest so far</p>
    </div>
    <div>
      <p class="truncate font-display text-4xl font-bold tracking-[-0.03em] sm:text-5xl">{bumpiestState || '—'}</p>
      <p class="mt-1.5 text-xs font-bold uppercase tracking-[0.18em] text-ink-3">Bumpiest state</p>
    </div>
  </div>
</section>
