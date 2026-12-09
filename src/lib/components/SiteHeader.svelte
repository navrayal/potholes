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

  const reportClass = 'btn-sign hidden h-10 px-4 text-sm font-extrabold hover:bg-tar hover:text-sign sm:flex';
</script>

<header class="sticky top-0 z-40 border-b-[1.5px] border-tar bg-gallery/95 backdrop-blur-sm dark:border-white/20">
  <div class="mx-auto flex h-[60px] w-full max-w-[1440px] items-center justify-between gap-2 px-5 sm:gap-4 sm:px-8">
    <a href="/" class="group flex min-w-0 items-center gap-2.5">
      <span class="flex h-9 w-9 flex-none items-center justify-center border-[1.5px] border-tar bg-tar transition-colors group-hover:bg-interstate" aria-hidden="true">
        <Logo size="24" color="rgb(var(--sign))" className="flex-shrink-0" />
      </span>
      <span class="hidden leading-none sm:block">
        <span class="block font-display text-xl tracking-tight text-ink">MarkMyPothole</span>
        <span class="mt-1 block font-mono text-xs uppercase tracking-[0.14em] text-ink-3">India's pothole museum</span>
      </span>
    </a>
    <div class="flex items-center gap-1.5 sm:gap-3">
      <nav aria-label="Main" class="flex items-center gap-1 sm:gap-1.5">
        {#each links as link (link.href)}
          <a
            href={link.href}
            aria-current={pathname === link.href ? 'page' : undefined}
            class="border-[1.5px] px-3 py-1.5 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sign {pathname === link.href ? 'border-tar bg-tar text-sign dark:border-white/20' : 'border-transparent text-ink/75 hover:bg-card hover:text-ink'}"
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
