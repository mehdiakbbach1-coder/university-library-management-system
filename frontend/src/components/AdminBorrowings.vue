<template>
  <section>
    <PageHeading
      eyebrow="ADMINISTRATION"
      title="Borrowing records"
      description="Review activity across students and monitor which books are still out."
    />
    <FeedbackMessage v-if="borrowingsStore.error" :message="borrowingsStore.error" />

    <div class="summary-row">
      <div class="summary-card"><span>All records</span><strong>{{ borrowingsStore.allBorrowings.length }}</strong></div>
      <div class="summary-card summary-card--green"><span>On loan</span><strong>{{ activeCount }}</strong></div>
      <div class="summary-card summary-card--muted"><span>Returned</span><strong>{{ returnedCount }}</strong></div>
    </div>

    <div v-if="borrowingsStore.loading" class="state-panel" role="status"><span class="spinner" aria-hidden="true"></span><strong>Loading borrowing records…</strong></div>
    <div v-else-if="borrowingsStore.allBorrowings.length === 0" class="state-panel state-panel--empty"><span class="empty-mark" aria-hidden="true">↗</span><h2>No borrowing activity yet</h2><p>Records will appear here after a student borrows a book.</p></div>
    <div v-else class="table-card">
      <div class="table-scroll">
        <table>
          <thead><tr><th>Student</th><th>Book</th><th>Borrow date</th><th>Return date</th><th>Status</th></tr></thead>
          <tbody>
            <tr v-for="record in borrowingsStore.allBorrowings" :key="record.id">
              <td><strong>{{ record.student_name || `Student #${record.student_id}` }}</strong><span class="table-subtitle">{{ record.student_email || '—' }}</span></td>
              <td><strong>{{ record.book_title || `Book #${record.book_id}` }}</strong><span class="table-subtitle">{{ record.book_author || '—' }}</span></td>
              <td>{{ formatDate(record.borrow_date) }}</td>
              <td>{{ formatDate(record.return_date) }}</td>
              <td><span class="status-badge" :class="record.status === 'borrowed' ? 'status-badge--active' : 'status-badge--returned'">{{ record.status === 'borrowed' ? 'On loan' : 'Returned' }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useBorrowingsStore } from '../stores/borrowings'
import FeedbackMessage from './FeedbackMessage.vue'
import PageHeading from './PageHeading.vue'

const borrowingsStore = useBorrowingsStore()
const activeCount = computed(() => borrowingsStore.allBorrowings.filter((record) => record.status === 'borrowed').length)
const returnedCount = computed(() => borrowingsStore.allBorrowings.filter((record) => record.status === 'returned').length)

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(`${value.replace(' ', 'T')}Z`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date)
}

onMounted(async () => {
  try { await borrowingsStore.fetchAll() } catch { /* Store error is rendered above. */ }
})
</script>
