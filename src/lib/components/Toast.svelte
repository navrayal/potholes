<script lang="ts">
  import { X } from 'lucide-svelte';
  import { fade, fly } from 'svelte/transition';

  export let message: string;
  export let type: 'success' | 'error' | 'info' = 'info';
  export let onClose: () => void;

  const colors = {
    success: 'border-tar bg-sign text-tar',
    error: 'border-tar bg-cone text-[#FAF8F3]',
    info: 'border-tar bg-card text-ink'
  };

  // Auto-dismiss after 4 seconds
  setTimeout(onClose, 4000);
</script>

<div
  class="fixed bottom-6 right-6 z-[100] max-w-sm border-[1.5px] p-4 shadow-[4px_4px_0_rgb(var(--tar))] {colors[type]}"
  in:fly={{ y: 50, duration: 300 }}
  out:fade={{ duration: 200 }}
>
  <div class="flex items-start gap-3">
    <p class="flex-1 text-sm font-bold">{message}</p>
    <button
      on:click={onClose}
      aria-label="Dismiss notification"
      class="rounded-md p-1 transition-colors hover:bg-black/10 dark:hover:bg-white/10"
    >
      <X size={16} />
    </button>
  </div>
</div>
