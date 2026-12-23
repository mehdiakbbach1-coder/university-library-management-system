<template>
  <div class="page-heading">
    <div>
      <p class="eyebrow">{{ eyebrow }}</p>
      <h1>{{ title }}</h1>
      <p class="page-description">{{ description }}</p>
    </div>
    <button v-if="actionLabel" class="button button--primary" type="button" @click="$emit('action')">
      <span aria-hidden="true">＋</span> {{ actionLabel }}
    </button>
  </div>
</template>

<script setup>
defineProps({
  eyebrow: { type: String, default: 'LIBRARY WORKSPACE' },
  title: { type: String, required: true },
  description: { type: String, required: true },
  actionLabel: { type: String, default: '' },
})
defineEmits(['action'])
</script>
