<template>
  <main class="login-screen">
    <section class="login-card" aria-labelledby="login-title">
      <div class="login-brand">
        <span class="login-brand-mark" aria-hidden="true"><span></span><span></span><span></span></span>
        <span>University <strong>Library</strong></span>
      </div>
      <p class="eyebrow">SECURE LIBRARY ACCESS</p>
      <h1 id="login-title">Welcome back</h1>
      <p class="login-description">Sign in with your university library account to continue.</p>

      <FeedbackMessage :message="authStore.error || localError" />

      <form class="login-form" @submit.prevent="submitLogin">
        <label for="login-email">Email address</label>
        <input
          id="login-email"
          v-model.trim="email"
          type="email"
          autocomplete="username"
          placeholder="you@university.edu"
          required
          maxlength="180"
          :disabled="authStore.loading"
        />
        <label for="login-password">Password</label>
        <input
          id="login-password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          placeholder="Enter your password"
          required
          maxlength="72"
          :disabled="authStore.loading"
        />
        <button class="button button--primary login-submit" type="submit" :disabled="authStore.loading">
          <span v-if="authStore.loading" class="button-spinner" aria-hidden="true"></span>
          {{ authStore.loading ? 'Signing in…' : 'Sign in' }}
        </button>
      </form>
      <p class="login-footnote">Your access level is assigned by your library account.</p>
    </section>
    <p class="login-footer">UNIVERSITY LIBRARY MANAGEMENT SYSTEM</p>
  </main>
</template>

<script setup>
import { ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import FeedbackMessage from './FeedbackMessage.vue'

const authStore = useAuthStore()
const email = ref('')
const password = ref('')
const localError = ref('')

async function submitLogin() {
  localError.value = ''
  try {
    await authStore.login(email.value, password.value)
    password.value = ''
  } catch {
    // The store exposes the API error for display.
  }
}
</script>
