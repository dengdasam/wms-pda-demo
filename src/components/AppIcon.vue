<script setup lang="ts">
/** 线性图标集：统一 24 视格、1.7 描边，跟着文字颜色走 */
defineProps<{ name: string }>()
</script>

<template>
  <svg class="app-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <template v-if="name === 'receive'">
      <path d="M4 8h16v11H4z" /><path d="M9 8V5h6v3" /><path d="M12 11v5M9.5 13.5 12 16l2.5-2.5" />
    </template>
    <template v-else-if="name === 'pick'">
      <path d="M4 8h16v11H4z" /><path d="M9 8V5h6v3" /><path d="M12 19v-5M9.5 16.5 12 14l2.5 2.5" />
    </template>
    <template v-else-if="name === 'count'">
      <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
    </template>
    <template v-else-if="name === 'move'">
      <path d="M4 9h12M13 6l3 3-3 3" /><path d="M20 15H8M11 12l-3 3 3 3" />
    </template>
    <template v-else-if="name === 'stock'">
      <path d="M12 3l8 4-8 4-8-4 8-4z" /><path d="M4 12l8 4 8-4" /><path d="M4 17l8 4 8-4" />
    </template>
    <template v-else-if="name === 'docs'">
      <path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4" /><path d="M9 12h6M9 16h6" />
    </template>
    <template v-else-if="name === 'logs'">
      <path d="M12 3a9 9 0 1 0 9 9" /><path d="M12 7v5l3 2" /><path d="M17 3l4 1-1 4" />
    </template>
    <template v-else-if="name === 'home'">
      <path d="M3 11l9-7 9 7" /><path d="M6 10v10h12V10" />
    </template>
    <template v-else-if="name === 'me'">
      <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
    </template>
    <template v-else-if="name === 'back'"><path d="M15 6l-6 6 6 6" /></template>
    <template v-else-if="name === 'chevron'"><path d="M9 6l6 6-6 6" /></template>
    <template v-else-if="name === 'shelf'">
      <path d="M12 3a9 9 0 1 0 9 9" /><path d="M12 8v4l2.5 1.5" />
    </template>
    <template v-else-if="name === 'snow'">
      <path d="M12 4v16" /><path d="M5 8l14 8M19 8L5 16" /><path d="M9.5 5.5 12 8l2.5-2.5M9.5 18.5 12 16l2.5 2.5" />
    </template>
    <template v-else-if="name === 'scan'">
      <path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3" /><path d="M8 9v6M12 8v8M16 9v6" />
    </template>
    <template v-else-if="name === 'warn'">
      <path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" />
    </template>
    <template v-else-if="name === 'check'"><path d="M5 13l4 4L19 7" /></template>
    <template v-else><circle cx="12" cy="12" r="8" /></template>
  </svg>
</template>

<style scoped>
.app-icon { width: 20px; height: 20px; display: block; flex: 0 0 auto; }
</style>
