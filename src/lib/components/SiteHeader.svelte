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

  const reportClass = 'btn-sign hidden h-10 px-4 text-sm sm:flex';
</script>

<header class="sticky top-0 z-30 border-b-4 border-sign asphalt text-white">
  <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-5 sm:gap-4 sm:px-8">
    <a href="/" class="flex min-w-0 items-center gap-2.5">
      <span class="relative flex h-[30px] w-[30px] flex-none items-center justify-center" aria-hidden="true">
        <span class="sign-diamond absolute inset-0 rounded-[4px]"></span>
        <Logo size="18" color="rgb(var(--tar))" className="relative -rotate-45 flex-shrink-0" />
      </span>
      <span class="hidden truncate text-xl font-black text-white sm:inline">MarkMyPothole</span>
    </a>
    <div class="flex h-16 items-center gap-1 sm:gap-2">
      <nav aria-label="Main" class="flex h-full items-stretch">
        {#each links as link (link.href)}
          <a
            href={link.href}
            aria-current={pathname === link.href ? 'page' : undefined}
            class="flex items-center border-b-2 px-1.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign sm:px-3 {pathname === link.href ? 'border-sign text-white' : 'border-transparent text-white/75 hover:text-white'}"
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
