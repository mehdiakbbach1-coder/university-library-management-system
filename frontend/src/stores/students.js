import { defineStore } from 'pinia'
import { apiRequest, jsonOptions } from '../services/api'

export const useStudentsStore = defineStore('students', {
  state: () => ({ students: [], loading: false, error: '' }),
  actions: {
    async fetchStudents() {
      this.loading = true
      this.error = ''
      try {
        this.students = await apiRequest('/students')
      } catch (error) {
        this.error = error.message
        throw error
      } finally {
        this.loading = false
      }
    },

    async createStudent(student) {
      const created = await apiRequest('/students', jsonOptions('POST', student))
      await this.fetchStudents()
      return created
    },
  },
})
