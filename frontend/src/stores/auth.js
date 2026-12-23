import { defineStore } from 'pinia'
import { apiRequest, clearAuthToken, jsonOptions } from '../services/api'

export const useAuthStore = defineStore('auth', {
  state: () => ({ user: null, loading: false, initialized: false, error: '' }),
  getters: {
    isAuthenticated: (state) => Boolean(state.user),
    role: (state) => state.user?.role || null,
  },
  actions: {
    async restoreSession() {
      const token = sessionStorage.getItem('libraryAccessToken')
      if (!token) {
        this.initialized = true
        return
      }

      this.loading = true
      this.error = ''
      try {
        this.user = await apiRequest('/auth/me')
      } catch (error) {
        clearAuthToken()
        this.user = null
        this.error = `Your previous session could not be restored. Please sign in again. ${error.message}`
      } finally {
        this.loading = false
        this.initialized = true
      }
    },

    async login(email, password) {
      this.loading = true
      this.error = ''
      try {
        const result = await apiRequest('/auth/login', jsonOptions('POST', { email, password }))
        if (!result?.token || !['admin', 'student'].includes(result.user?.role)) {
          throw new Error('The server returned an invalid sign-in response.')
        }
        sessionStorage.setItem('libraryAccessToken', result.token)
        this.user = result.user
        this.initialized = true
        return result.user
      } catch (error) {
        this.error = error.message
        throw error
      } finally {
        this.loading = false
      }
    },

    async logout() {
      this.loading = true
      this.error = ''
      try {
        if (sessionStorage.getItem('libraryAccessToken')) {
          await apiRequest('/auth/logout', { method: 'POST' })
        }
      } catch (error) {
        this.error = error.message
        throw error
      } finally {
        clearAuthToken()
        this.user = null
        this.loading = false
        this.initialized = true
      }
    },
  },
})
