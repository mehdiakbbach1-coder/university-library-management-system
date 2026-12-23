<template>
  <p v-if="message" class="feedback" :class="`feedback--${kind}`" role="status" aria-live="polite">
    {{ message }}
  </p>
</template>

<script setup>
defineProps({
  message: { type: String, default: '' },
  kind: { type: String, default: 'error' },
})
</script>
