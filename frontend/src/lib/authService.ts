import { api, authToken } from '@/lib/api'
import type { AuthResult } from '@/types/Auth'

export const authService = {
  async login(email: string, password: string): Promise<AuthResult> {
    const result = await api.post<AuthResult>('/auth/login', { email, password })
    authToken.set(result.token)
    return result
  },

  async register(email: string, password: string): Promise<AuthResult> {
    const result = await api.post<AuthResult>('/auth/register', { email, password })
    authToken.set(result.token)
    return result
  },

  logout() {
    authToken.clear()
  },

  isAuthenticated(): boolean {
    return !!authToken.get()
  },
}
