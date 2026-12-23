<template>
  <section>
    <PageHeading
      eyebrow="STUDENT SERVICES"
      title="Browse the collection"
      description="Find your next read and borrow an available copy."
    />

    <FeedbackMessage :message="feedback" :kind="feedbackKind" />
    <FeedbackMessage v-if="booksStore.error" :message="booksStore.error" />

    <div class="filter-bar">
      <label class="search-field">
        <span class="sr-only">Search books by title or author</span>
        <span class="search-icon" aria-hidden="true">⌕</span>
        <input v-model="search" type="search" placeholder="Search title or author" />
      </label>
      <label class="filter-select">
        <span>Category</span>
        <select v-model="category">
          <option value="">All categories</option>
          <option v-for="item in categories" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>
      <span class="result-count">{{ booksStore.books.length }} titles</span>
    </div>

    <div v-if="booksStore.loading" class="state-panel" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <strong>Loading the collection…</strong>
    </div>

    <div v-else-if="booksStore.books.length === 0" class="state-panel state-panel--empty">
      <span class="empty-mark" aria-hidden="true">⌕</span>
      <h2>No books found</h2>
      <p>Try another title, author, or category.</p>
    </div>

    <div v-else class="book-grid">
      <article v-for="book in booksStore.books" :key="book.id" class="book-card">
        <div class="book-card__topline">
          <span class="category-label">{{ book.category }}</span>
          <span class="availability" :class="book.available_quantity ? 'availability--available' : 'availability--unavailable'">
            <span class="availability-dot"></span>
            {{ book.available_quantity ? `${book.available_quantity} available` : 'Unavailable' }}
          </span>
        </div>
        <div class="book-cover" aria-hidden="true">
          <span>{{ book.title.slice(0, 1).toUpperCase() }}</span>
        </div>
        <h2>{{ book.title }}</h2>
        <p class="book-author">by {{ book.author }}</p>
        <p class="book-isbn">ISBN {{ book.isbn || 'Not provided' }}</p>
        <button
          class="button button--primary button--wide"
          type="button"
          :disabled="!book.available_quantity || !studentId || borrowingId === book.id"
          @click="borrow(book)"
        >
          <span v-if="borrowingId === book.id" class="button-spinner" aria-hidden="true"></span>
          {{ borrowingId === book.id ? 'Borrowing…' : !studentId ? 'Select a student' : book.available_quantity ? 'Borrow this book' : 'No copies available' }}
        </button>
      </article>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { useBooksStore } from '../stores/books'
import { useBorrowingsStore } from '../stores/borrowings'
import FeedbackMessage from './FeedbackMessage.vue'
import PageHeading from './PageHeading.vue'

const props = defineProps({ studentId: { type: [Number, String], default: '' } })
const booksStore = useBooksStore()
const borrowingsStore = useBorrowingsStore()
const search = ref('')
const category = ref('')
const categories = ref([])
const feedback = ref('')
const feedbackKind = ref('success')
const borrowingId = ref(null)
let searchTimer

async function loadBooks() {
  try {
    await booksStore.fetchBooks({ search: search.value, category: category.value })
    if (!search.value && !category.value) {
      categories.value = [...new Set(booksStore.books.map((book) => book.category))].sort()
    }
  } catch {
    // The store exposes the API error for display.
  }
}

async function borrow(book) {
  if (!props.studentId || !book.available_quantity) return
  feedback.value = ''
  borrowingId.value = book.id
  try {
    await borrowingsStore.borrow(book.id)
    try {
      await booksStore.fetchBooks({ search: search.value, category: category.value })
      feedbackKind.value = 'success'
      feedback.value = `You borrowed “${book.title}”.`
    } catch (error) {
      feedbackKind.value = 'error'
      feedback.value = `The book was borrowed, but the catalogue could not refresh: ${error.message}`
    }
  } catch (error) {
    feedbackKind.value = 'error'
    feedback.value = error.message
  } finally {
    borrowingId.value = null
  }
}

watch([search, category], () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(loadBooks, 250)
})

onMounted(loadBooks)
</script>
