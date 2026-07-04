export interface User {
  id: string
  name: string
  email: string
  plan: 'Free' | 'Pro'
}

export interface AuthResult {
  token: string
  user: User
}
