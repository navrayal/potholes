<script lang="ts">
  // The big-numbers strip: four cells on a shared hairline grid,
  // inside the same container as every other section
  export let potholes = '0';
  export let hits = 0;
  export let deepest = '';
  export let bumpiestState = '';
</script>

<section class="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8" aria-label="Collection statistics">
  <div class="grid grid-cols-2 gap-px border-2 border-ink/10 bg-ink/10 lg:grid-cols-4">
    <div class="bg-gallery p-6 sm:p-8">
      <p class="font-display text-3xl font-bold tabular-nums tracking-[-0.02em] sm:text-5xl">{potholes}</p>
      <p class="mt-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-ink-3">Potholes on display</p>
    </div>
    <div class="bg-gallery p-6 sm:p-8">
      <p class="font-display text-3xl font-bold tabular-nums tracking-[-0.02em] text-sign-ink sm:text-5xl">{hits.toLocaleString('en-IN')}</p>
      <p class="mt-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-ink-3">Hits logged</p>
    </div>
    <div class="bg-gallery p-6 sm:p-8">
      <!-- Word values get a smaller step than numerals so long state names fit -->
      <p class="font-display text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-4xl">{deepest || '—'}</p>
      <p class="mt-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-ink-3">Deepest so far</p>
    </div>
    <div class="bg-gallery p-6 sm:p-8">
      <p class="font-display text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-4xl">{bumpiestState || '—'}</p>
      <p class="mt-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-ink-3">Bumpiest state</p>
    </div>
  </div>
</section>
