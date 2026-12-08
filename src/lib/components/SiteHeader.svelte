<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { Camera } from 'lucide-svelte';
  import Logo from './Logo.svelte';
  import ModeToggle from './ModeToggle.svelte';
  import { darkMode, applyTheme, syncThemeFromDocument } from '$lib/theme';

  // When given (home page), the button opens the upload modal; otherwise it
  // links to the home page with the upload form opened
  export let onReport: (() => void) | undefined = undefined;

  onMount(syncThemeFromDocument);

  const links = [
    { href: '/potholes', label: 'Potholes' },
    { href: '/map', label: 'Map' }
  ];

  $: pathname = $page.url.pathname;

  const reportClass = 'hidden h-10 items-center gap-2 border-2 border-ink bg-sign px-4 font-mono text-sm font-bold text-ink shadow-[3px_3px_0_rgb(var(--ink))] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none active:translate-x-[1px] active:translate-y-[1px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[rgb(var(--gallery))] sm:flex';
</script>

<header class="sticky top-0 z-30 border-b-2 border-ink bg-gallery/90 backdrop-blur-md">
  <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-5 sm:gap-4 sm:px-8">
    <a href="/" class="flex min-w-0 items-center gap-2.5">
      <Logo size="28" className="flex-shrink-0" />
      <span class="hidden truncate font-display text-xl font-bold tracking-[-0.02em] sm:inline">MarkMyPothole</span>
    </a>
    <div class="flex h-16 items-center gap-1 sm:gap-2">
      <nav aria-label="Main" class="flex h-full items-stretch">
        {#each links as link (link.href)}
          <a
            href={link.href}
            aria-current={pathname === link.href ? 'page' : undefined}
            class="flex items-center border-b-2 px-1.5 font-mono text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign sm:px-3 {pathname === link.href ? 'border-sign text-ink' : 'border-transparent text-ink-2 hover:text-ink'}"
          >{link.label}</a>
        {/each}
      </nav>
      {#if onReport}
        <button type="button" on:click={onReport} class={reportClass}>
          <Camera size={16} strokeWidth={2.5} aria-hidden="true" />
          Report a pothole
        </button>
      {:else}
        <a href="/?report=1" class={reportClass}>
          <Camera size={16} strokeWidth={2.5} aria-hidden="true" />
          Report a pothole
        </a>
      {/if}
      <ModeToggle dark={$darkMode} onToggle={() => applyTheme(!$darkMode)} />
    </div>
  </div>
</header>
