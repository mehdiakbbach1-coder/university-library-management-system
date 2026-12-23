<template>
  <section>
    <PageHeading
      eyebrow="ADMINISTRATION"
      title="Books management"
      description="Maintain catalogue details and keep availability up to date."
      action-label="Add a book"
      @action="openCreate"
    />
    <FeedbackMessage :message="feedback" :kind="feedbackKind" />
    <FeedbackMessage v-if="booksStore.error" :message="booksStore.error" />

    <div v-if="booksStore.loading" class="state-panel" role="status">
      <span class="spinner" aria-hidden="true"></span><strong>Loading books…</strong>
    </div>
    <div v-else-if="booksStore.books.length === 0" class="state-panel state-panel--empty">
      <h2>Your catalogue is empty</h2><p>Add a book to get started.</p>
    </div>
    <div v-else class="table-card">
      <div class="table-scroll">
        <table>
          <thead><tr><th>Book</th><th>Category</th><th>ISBN</th><th>Available</th><th>Total copies</th><th><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            <tr v-for="book in booksStore.books" :key="book.id">
              <td><strong>{{ book.title }}</strong><span class="table-subtitle">{{ book.author }}</span></td>
              <td><span class="category-label">{{ book.category }}</span></td>
              <td class="isbn-cell">{{ book.isbn || '—' }}</td>
              <td><span class="quantity-value" :class="book.available_quantity ? '' : 'quantity-value--empty'">{{ book.available_quantity }}</span></td>
              <td>{{ book.total_quantity }}</td>
              <td class="actions-cell">
                <button class="icon-button" type="button" :aria-label="`Edit ${book.title}`" @click="openEdit(book)">Edit</button>
                <button class="icon-button icon-button--danger" type="button" :aria-label="`Delete ${book.title}`" @click="deleteBook(book)">Delete</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="showForm" class="modal-backdrop" @click.self="closeForm">
      <section class="dialog-card" role="dialog" aria-modal="true" :aria-labelledby="editingBook ? 'edit-book-title' : 'add-book-title'">
        <div class="dialog-heading">
          <div><p class="eyebrow">CATALOGUE DETAILS</p><h2 :id="editingBook ? 'edit-book-title' : 'add-book-title'">{{ editingBook ? 'Edit book' : 'Add a book' }}</h2></div>
          <button class="close-button" type="button" aria-label="Close" @click="closeForm">×</button>
        </div>
        <FeedbackMessage :message="formError" />
        <form class="form-stack" @submit.prevent="saveBook">
          <label>Title<input v-model.trim="form.title" required maxlength="200" /></label>
          <label>Author<input v-model.trim="form.author" required maxlength="160" /></label>
          <div class="form-row">
            <label>Category<input v-model.trim="form.category" required maxlength="100" /></label>
            <label>ISBN <span class="optional-label">Optional</span><input v-model.trim="form.isbn" /></label>
          </div>
          <div class="form-row">
            <label>Total quantity<input v-model.number="form.total_quantity" type="number" min="1" step="1" required /></label>
            <label>Available quantity<input v-model.number="form.available_quantity" type="number" min="0" :max="form.total_quantity" step="1" required /></label>
          </div>
          <p class="form-hint">Available copies must be a whole number between zero and the total quantity.</p>
          <div class="dialog-actions">
            <button class="button button--secondary" type="button" @click="closeForm">Cancel</button>
            <button class="button button--primary" type="submit" :disabled="saving">{{ saving ? 'Saving…' : editingBook ? 'Save changes' : 'Add book' }}</button>
          </div>
        </form>
      </section>
    </div>
  </section>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useBooksStore } from '../stores/books'
import FeedbackMessage from './FeedbackMessage.vue'
import PageHeading from './PageHeading.vue'

const booksStore = useBooksStore()
const showForm = ref(false)
const editingBook = ref(null)
const saving = ref(false)
const formError = ref('')
const feedback = ref('')
const feedbackKind = ref('success')
const blankForm = () => ({ title: '', author: '', category: '', isbn: '', total_quantity: 1, available_quantity: 1 })
const form = reactive(blankForm())

function setForm(book) {
  Object.assign(form, blankForm(), book || {})
}

function openCreate() {
  editingBook.value = null
  setForm()
  formError.value = ''
  showForm.value = true
}

function openEdit(book) {
  editingBook.value = book
  setForm(book)
  formError.value = ''
  showForm.value = true
}

function closeForm() {
  showForm.value = false
}

async function saveBook() {
  formError.value = ''
  feedback.value = ''
  if (!Number.isInteger(form.total_quantity) || form.total_quantity < 1) {
    formError.value = 'Total quantity must be a whole number greater than zero.'
    return
  }
  if (!Number.isInteger(form.available_quantity) || form.available_quantity < 0 || form.available_quantity > form.total_quantity) {
    formError.value = 'Available quantity must be a whole number from zero to the total quantity.'
    return
  }

  saving.value = true
  const payload = { ...form, isbn: form.isbn || null }
  try {
    if (editingBook.value) await booksStore.updateBook(editingBook.value.id, payload)
    else await booksStore.createBook(payload)
    feedbackKind.value = 'success'
    feedback.value = editingBook.value ? 'Book details updated.' : 'Book added to the catalogue.'
    closeForm()
  } catch (error) {
    formError.value = error.message
  } finally {
    saving.value = false
  }
}

async function deleteBook(book) {
  if (!window.confirm(`Delete “${book.title}”? This cannot be undone.`)) return
  feedback.value = ''
  try {
    await booksStore.deleteBook(book.id)
    feedbackKind.value = 'success'
    feedback.value = 'Book deleted.'
  } catch (error) {
    feedbackKind.value = 'error'
    feedback.value = error.message
  }
}

onMounted(async () => {
  try { await booksStore.fetchBooks() } catch { /* Store error is rendered above. */ }
})
</script>
