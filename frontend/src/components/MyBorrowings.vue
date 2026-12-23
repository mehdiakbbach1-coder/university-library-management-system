<template>
  <section>
    <PageHeading
      eyebrow="STUDENT SERVICES"
      title="My borrowings"
      description="Track your current reads and return books when you are finished."
    />
    <FeedbackMessage :message="feedback" :kind="feedbackKind" />
    <FeedbackMessage v-if="borrowingsStore.error" :message="borrowingsStore.error" />

    <div v-if="!studentId" class="state-panel state-panel--empty">
      <h2>Select your student profile</h2>
      <p>Choose a student from the selector in the top bar to see their borrowing history.</p>
    </div>
    <div v-else-if="borrowingsStore.loading" class="state-panel" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <strong>Loading your borrowing history…</strong>
    </div>
    <div v-else-if="borrowingsStore.studentBorrowings.length === 0" class="state-panel state-panel--empty">
      <span class="empty-mark" aria-hidden="true">↗</span>
      <h2>No borrowing records yet</h2>
      <p>Books you borrow will appear here.</p>
    </div>
    <div v-else class="record-list">
      <article v-for="record in borrowingsStore.studentBorrowings" :key="record.id" class="record-card">
        <div class="record-card__main">
          <div class="record-icon" aria-hidden="true">{{ (record.book_title || 'B').slice(0, 1) }}</div>
          <div>
            <h2>{{ record.book_title || 'Book unavailable' }}</h2>
            <p class="muted">{{ record.book_author || '—' }}</p>
          </div>
        </div>
        <div class="record-date"><span>Borrowed</span><strong>{{ formatDate(record.borrow_date) }}</strong></div>
        <div class="record-date"><span>Returned</span><strong>{{ formatDate(record.return_date) }}</strong></div>
        <div class="record-actions">
          <span class="status-badge" :class="record.status === 'borrowed' ? 'status-badge--active' : 'status-badge--returned'">
            {{ record.status === 'borrowed' ? 'On loan' : 'Returned' }}
          </span>
          <button
            v-if="record.status === 'borrowed'"
            class="button button--secondary"
            type="button"
            :disabled="returningId === record.id"
            @click="returnBook(record)"
          >
            {{ returningId === record.id ? 'Returning…' : 'Return book' }}
          </button>
          <span v-else class="returned-note">Completed</span>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { useBorrowingsStore } from '../stores/borrowings'
import { useBooksStore } from '../stores/books'
import FeedbackMessage from './FeedbackMessage.vue'
import PageHeading from './PageHeading.vue'

const props = defineProps({ studentId: { type: [Number, String], default: '' } })
const borrowingsStore = useBorrowingsStore()
const booksStore = useBooksStore()
const feedback = ref('')
const feedbackKind = ref('success')
const returningId = ref(null)

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(`${value.replace(' ', 'T')}Z`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date)
}

async function loadRecords() {
  try {
    await borrowingsStore.fetchForStudent(props.studentId)
  } catch {
    // The store exposes the API error for display.
  }
}

async function returnBook(record) {
  if (record.status !== 'borrowed') return
  returningId.value = record.id
  feedback.value = ''
  try {
    await borrowingsStore.returnBook(record.id)
    try {
      await Promise.all([
        borrowingsStore.fetchForStudent(props.studentId),
        booksStore.fetchBooks(),
      ])
      feedbackKind.value = 'success'
      feedback.value = `“${record.book_title}” was returned successfully.`
    } catch (error) {
      feedbackKind.value = 'error'
      feedback.value = `The book was returned, but the page could not refresh: ${error.message}`
    }
  } catch (error) {
    feedbackKind.value = 'error'
    feedback.value = error.message
  } finally {
    returningId.value = null
  }
}

watch(() => props.studentId, loadRecords)
onMounted(loadRecords)
</script>
