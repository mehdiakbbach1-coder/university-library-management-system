import { defineStore } from 'pinia'
import { apiRequest, jsonOptions } from '../services/api'

export const useBorrowingsStore = defineStore('borrowings', {
  state: () => ({ allBorrowings: [], studentBorrowings: [], loading: false, error: '' }),
  actions: {
    async fetchAll() {
      this.loading = true
      this.error = ''
      try {
        this.allBorrowings = await apiRequest('/borrowings')
      } catch (error) {
        this.error = error.message
        throw error
      } finally {
        this.loading = false
      }
    },

    async fetchForStudent(studentId) {
      if (!studentId) {
        this.studentBorrowings = []
        return
      }

      this.loading = true
      this.error = ''
      try {
        this.studentBorrowings = await apiRequest(`/borrowings/student/${studentId}`)
      } catch (error) {
        this.error = error.message
        throw error
      } finally {
        this.loading = false
      }
    },

    async borrow(bookId) {
      return apiRequest('/borrowings', jsonOptions('POST', {
        book_id: Number(bookId),
      }))
    },

    async returnBook(borrowingId) {
      return apiRequest(`/borrowings/${borrowingId}/return`, { method: 'PUT' })
    },
  },
})
