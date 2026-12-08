<script lang="ts">
  import { page } from '$app/stores';
</script>

<svelte:head>
  <title>{$page.status} | MarkMyPothole</title>
</svelte:head>

<div class="flex min-h-screen flex-col items-center justify-center bg-gallery px-5 text-ink">
  <main class="w-full max-w-lg border-2 border-ink bg-card p-8 text-center shadow-[8px_8px_0_rgb(var(--sign))] sm:p-12">
    <p class="font-mono text-xs font-bold uppercase tracking-[0.28em] text-sign-ink">Error {$page.status}</p>
    <h1 class="mt-3 font-display text-4xl font-bold tracking-[-0.025em] sm:text-5xl">
      {$page.status === 404 ? 'Road not found' : 'Something broke'}
    </h1>
    <p class="mt-4 text-ink-2">{$page.error?.message ?? 'An unknown error occurred.'}</p>
    <a
      href="/"
      class="mt-8 inline-flex h-12 items-center justify-center gap-2 border-2 border-ink bg-sign px-5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink shadow-[4px_4px_0_rgb(var(--ink))] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[rgb(var(--gallery))]"
    >
      Back to the gallery
    </a>
  </main>
</div>
