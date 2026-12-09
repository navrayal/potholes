<script lang="ts">
  import { page } from '$app/stores';
</script>

<svelte:head>
  <title>{$page.status} | MarkMyPothole</title>
</svelte:head>

<div class="flex min-h-screen flex-col items-center justify-center road-page bg-gallery px-5 text-ink">
  <main class="w-full max-w-lg rounded-lg border-2 border-ink bg-card p-8 text-center shadow-[8px_8px_0_rgb(var(--sign))] sm:p-12">
    <p class="text-xs font-bold uppercase tracking-[0.28em] text-sign-ink">Error {$page.status}</p>
    <h1 class="mt-3 text-4xl font-black tracking-[-0.025em] sm:text-5xl">
      {$page.status === 404 ? 'Road not found' : 'Something broke'}
    </h1>
    <p class="mt-4 text-ink-2">{$page.error?.message ?? 'An unknown error occurred.'}</p>
    <a
      href="/"
      class="mt-8 btn-sign btn-press h-12 px-5 text-sm"
    >
      Back to the gallery
    </a>
  </main>
</div>
