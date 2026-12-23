<template>
  <div v-if="!authStore.initialized || (authStore.loading && !authStore.user)" class="startup-screen">
    <span class="spinner" aria-hidden="true"></span>
    <p>Preparing your library workspace…</p>
  </div>
  <LoginPage v-else-if="!authStore.isAuthenticated" />
  <div v-else class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#main" aria-label="University Library Management System home">
        <span class="brand-mark" aria-hidden="true"><span></span><span></span><span></span></span>
        <span class="brand-name">University <strong>Library</strong></span>
      </a>

      <div class="sidebar-label">{{ authStore.role === 'admin' ? 'ADMINISTRATOR' : 'STUDENT WORKSPACE' }}</div>
      <div class="role-card">
        <span class="role-card__icon" aria-hidden="true">{{ authStore.role === 'admin' ? 'A' : 'S' }}</span>
        <span><strong>{{ authStore.role === 'admin' ? 'Admin account' : 'Student account' }}</strong><small>Verified library access</small></span>
      </div>

      <nav class="main-nav" :aria-label="`${authStore.role} navigation`">
        <p class="sidebar-label">{{ authStore.role === 'admin' ? 'ADMINISTRATION' : 'STUDENT SERVICES' }}</p>
        <button
          v-for="item in navigation"
          :key="item.id"
          type="button"
          class="nav-link"
          :class="{ 'nav-link--active': page === item.id }"
          :aria-current="page === item.id ? 'page' : undefined"
          @click="page = item.id"
        >
          <span class="nav-icon" aria-hidden="true">{{ item.icon }}</span>
          <span>{{ item.label }}</span>
        </button>
      </nav>

      <div class="sidebar-bottom">
        <div class="campus-card">
          <span class="campus-card__icon" aria-hidden="true">✳</span>
          <div><strong>Campus library</strong><span>Knowledge lives here</span></div>
        </div>
        <span class="sidebar-version">LIBRARY SERVICES · 2026</span>
      </div>
    </aside>

    <main id="main" class="main-area">
      <header class="topbar">
        <div class="breadcrumb"><span>Library</span><span class="breadcrumb-separator">/</span><strong>{{ activeLabel }}</strong></div>
        <div class="topbar-actions">
          <div class="profile-summary">
            <span class="avatar">{{ initials(authStore.user.full_name || authStore.user.email) }}</span>
            <span class="profile-summary__text"><small>{{ authStore.user.role === 'admin' ? 'ADMINISTRATOR' : 'SIGNED IN AS' }}</small><strong>{{ authStore.user.full_name || authStore.user.email }}</strong></span>
          </div>
          <button class="logout-button" type="button" :disabled="authStore.loading" @click="logout">
            <span aria-hidden="true">↪</span><span>{{ authStore.loading ? 'Signing out…' : 'Sign out' }}</span>
          </button>
        </div>
      </header>

      <div class="content-wrap">
        <div v-if="logoutError" class="connection-banner" role="alert">
          <span><strong>Sign-out notice.</strong> {{ logoutError }}</span>
          <button type="button" @click="logoutError = ''">Dismiss</button>
        </div>
        <component :is="activeComponent" v-bind="activeProps" />
      </div>

      <footer class="main-footer">
        <span>University Library Management System</span>
        <span><span class="footer-dot"></span> {{ authStore.role === 'admin' ? 'Administration workspace' : 'Student services workspace' }}</span>
      </footer>
    </main>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useAuthStore } from './stores/auth'
import AdminBooks from './components/AdminBooks.vue'
import AdminBorrowings from './components/AdminBorrowings.vue'
import AdminStudents from './components/AdminStudents.vue'
import LoginPage from './components/LoginPage.vue'
import MyBorrowings from './components/MyBorrowings.vue'
import StudentCatalogue from './components/StudentCatalogue.vue'

const authStore = useAuthStore()
const page = ref('catalogue')
const logoutError = ref('')

const studentNavigation = [
  { id: 'catalogue', label: 'Browse books', icon: '▤' },
  { id: 'my-borrowings', label: 'My borrowings', icon: '↗' },
]
const adminNavigation = [
  { id: 'books', label: 'Books', icon: '▤' },
  { id: 'students', label: 'Students', icon: '♙' },
  { id: 'borrowings', label: 'Borrowings', icon: '↗' },
]

const navigation = computed(() => authStore.role === 'admin' ? adminNavigation : studentNavigation)
const activeLabel = computed(() => navigation.value.find((item) => item.id === page.value)?.label || '')
const activeComponent = computed(() => ({
  catalogue: StudentCatalogue,
  'my-borrowings': MyBorrowings,
  books: AdminBooks,
  students: AdminStudents,
  borrowings: AdminBorrowings,
}[page.value]))
const activeProps = computed(() => authStore.role === 'student'
  ? { studentId: authStore.user?.student_id || '' }
  : {})

function initials(name) {
  return name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
}

function setDefaultPage(role) {
  page.value = role === 'admin' ? 'books' : 'catalogue'
}

async function logout() {
  logoutError.value = ''
  try {
    await authStore.logout()
  } catch (error) {
    logoutError.value = `${error.message} Your local session has been cleared.`
  }
}

watch(() => authStore.role, (role) => {
  if (role) setDefaultPage(role)
})

onMounted(async () => {
  await authStore.restoreSession()
  if (authStore.role) setDefaultPage(authStore.role)
})
</script>
