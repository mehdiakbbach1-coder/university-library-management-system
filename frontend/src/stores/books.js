import { defineStore } from 'pinia'
import { apiRequest, jsonOptions } from '../services/api'

export const useBooksStore = defineStore('books', {
  state: () => ({ books: [], loading: false, error: '' }),
  actions: {
    async fetchBooks(filters = {}) {
      this.loading = true
      this.error = ''
      const params = new URLSearchParams()
      if (filters.search?.trim()) params.set('search', filters.search.trim())
      if (filters.category?.trim()) params.set('category', filters.category.trim())

      try {
        this.books = await apiRequest(`/books${params.size ? `?${params}` : ''}`)
      } catch (error) {
        this.error = error.message
        throw error
      } finally {
        this.loading = false
      }
    },

    async createBook(book) {
      const created = await apiRequest('/books', jsonOptions('POST', book))
      await this.fetchBooks()
      return created
    },

    async updateBook(id, book) {
      const updated = await apiRequest(`/books/${id}`, jsonOptions('PUT', book))
      await this.fetchBooks()
      return updated
    },

    async deleteBook(id) {
      const deleted = await apiRequest(`/books/${id}`, { method: 'DELETE' })
      await this.fetchBooks()
      return deleted
    },
  },
})
