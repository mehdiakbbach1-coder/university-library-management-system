<template>
  <section>
    <PageHeading
      eyebrow="ADMINISTRATION"
      title="Students"
      description="Manage the student records used for borrowing activity."
      action-label="Add a student"
      @action="showForm = !showForm"
    />
    <FeedbackMessage :message="feedback" :kind="feedbackKind" />
    <FeedbackMessage v-if="studentsStore.error" :message="studentsStore.error" />

    <div v-if="showForm" class="inline-form-card">
      <div class="inline-form-heading"><div><p class="eyebrow">NEW RECORD</p><h2>Add a student</h2></div><button class="close-button" type="button" aria-label="Close form" @click="showForm = false">×</button></div>
      <FeedbackMessage :message="formError" />
      <form class="student-form" @submit.prevent="createStudent">
        <label>Full name<input v-model.trim="form.full_name" required maxlength="160" autocomplete="name" /></label>
        <label>Email address<input v-model.trim="form.email" type="email" required maxlength="180" autocomplete="email" placeholder="name@example.edu" /></label>
        <label>Temporary password<input v-model="form.password" type="password" required minlength="12" maxlength="72" autocomplete="new-password" /></label>
        <button class="button button--primary" type="submit" :disabled="saving">{{ saving ? 'Adding…' : 'Add student' }}</button>
      </form>
      <p class="form-hint student-password-hint">Use at least 12 characters. The password is hashed by the server before storage.</p>
    </div>

    <div v-if="studentsStore.loading" class="state-panel" role="status"><span class="spinner" aria-hidden="true"></span><strong>Loading students…</strong></div>
    <div v-else-if="studentsStore.students.length === 0" class="state-panel state-panel--empty"><h2>No students yet</h2><p>Add a student to enable borrowing.</p></div>
    <div v-else class="table-card">
      <div class="table-scroll">
        <table>
          <thead><tr><th>Student</th><th>Email address</th><th>Login</th><th>Added</th></tr></thead>
          <tbody>
            <tr v-for="student in studentsStore.students" :key="student.id">
              <td><div class="student-cell"><span class="avatar">{{ initials(student.full_name) }}</span><strong>{{ student.full_name }}</strong></div></td>
              <td>{{ student.email }}</td>
              <td><span class="status-badge" :class="student.has_account ? 'status-badge--active' : 'status-badge--returned'">{{ student.has_account ? 'Account ready' : 'No account' }}</span></td>
              <td>{{ formatDate(student.created_at) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useStudentsStore } from '../stores/students'
import FeedbackMessage from './FeedbackMessage.vue'
import PageHeading from './PageHeading.vue'

const studentsStore = useStudentsStore()
const showForm = ref(false)
const saving = ref(false)
const formError = ref('')
const feedback = ref('')
const feedbackKind = ref('success')
const form = reactive({ full_name: '', email: '', password: '' })

function initials(name) {
  return name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(`${value.replace(' ', 'T')}Z`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date)
}

async function createStudent() {
  formError.value = ''
  feedback.value = ''
  const fullName = form.full_name.trim()
  const email = form.email.trim()
  const password = form.password
  if (!fullName) {
    formError.value = 'Full name is required.'
    return
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    formError.value = 'Enter a valid email address.'
    return
  }
  if (new TextEncoder().encode(password).length < 12 || new TextEncoder().encode(password).length > 72) {
    formError.value = 'Password must be between 12 and 72 UTF-8 bytes.'
    return
  }

  saving.value = true
  try {
    const student = await studentsStore.createStudent({ full_name: fullName, email, password })
    Object.assign(form, { full_name: '', email: '', password: '' })
    showForm.value = false
    feedbackKind.value = 'success'
    feedback.value = `${student.full_name} was added.`
  } catch (error) {
    formError.value = error.message
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  try { await studentsStore.fetchStudents() } catch { /* Store error is rendered above. */ }
})
</script>
