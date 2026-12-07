<script lang="ts">
  import { X } from 'lucide-svelte';
  import { fade, fly } from 'svelte/transition';
  
  export let message: string;
  export let type: 'success' | 'error' | 'info' = 'info';
  export let onClose: () => void;
  
  const colors = {
    success: 'bg-card/95 border-emerald-500/30 text-emerald-700 dark:text-emerald-400',
    error: 'bg-card/95 border-red-500/30 text-red-700 dark:text-red-400',
    info: 'bg-card/95 border-sign/30 text-sign-ink'
  };
  
  // Auto-dismiss after 4 seconds
  setTimeout(onClose, 4000);
</script>

<div 
  class="fixed bottom-6 right-6 z-[100] max-w-sm p-4 rounded-none border backdrop-blur-xl shadow-2xl {colors[type]}"
  in:fly={{ y: 50, duration: 300 }}
  out:fade={{ duration: 200 }}
>
  <div class="flex items-start gap-3">
    <p class="flex-1 text-sm font-medium">{message}</p>
    <button 
      on:click={onClose}
      class="p-1 rounded-none hover:bg-ink/10 transition-colors"
    >
      <X size={16} />
    </button>
  </div>
</div>
