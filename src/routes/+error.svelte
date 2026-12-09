<script lang="ts">
  import { page } from '$app/stores';
</script>

<svelte:head>
  <title>{$page.status} | MarkMyPothole</title>
</svelte:head>

<div class="flex min-h-screen flex-col items-center justify-center bg-gallery px-5 text-ink">
  <main class="tactile-card w-full max-w-lg p-8 text-center sm:p-12">
    <p class="eyebrow text-cone">Error {$page.status}</p>
    <h1 class="mt-3 text-4xl leading-[0.95] sm:text-5xl">
      {$page.status === 404 ? 'Road not found' : 'Something broke'}
    </h1>
    <p class="mt-4 font-serif text-xl italic text-ink-2">{$page.error?.message ?? 'An unknown error occurred.'}</p>
    <a
      href="/"
      class="mt-8 btn-sign h-12 px-5 text-sm"
    >
      Back to the gallery
    </a>
  </main>
</div>
