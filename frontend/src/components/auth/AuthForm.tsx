'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LineChart, Loader } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { authService } from '@/lib/authService'
import { ApiRequestError } from '@/types/ApiResponse'

interface AuthFormProps {
  mode: 'login' | 'register'
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isLogin = mode === 'login'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (isLogin) await authService.login(email, password)
      else await authService.register(email, password)
      router.push('/upload')
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Terjadi kesalahan. Coba lagi.'
      )
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-md bg-brand">
            <LineChart className="size-4 text-white" />
          </div>
          <span className="text-lg font-medium text-foreground">ForecastIQ</span>
        </Link>

        <div className="rounded-xl border border-line bg-surface p-7">
          <h1 className="mb-1 text-lg font-medium text-foreground">
            {isLogin ? 'Masuk ke akun kamu' : 'Buat akun baru'}
          </h1>
          <p className="mb-6 text-[13px] text-secondary">
            {isLogin
              ? 'Lanjutkan membuat forecast dari data kamu.'
              : 'Mulai prediksi data tanpa keahlian statistik.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="kamu@perusahaan.com"
              required
            />
            <Field
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              required
            />

            {error && <div className="text-xs font-medium text-red-600">{error}</div>}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader className="size-4 animate-spin" />}
              {isLogin ? 'Masuk' : 'Daftar gratis'}
            </Button>
          </form>

          <p className="mt-5 text-center text-[13px] text-secondary">
            {isLogin ? (
              <>
                Belum punya akun?{' '}
                <Link href="/register" className="font-medium text-brand hover:underline">
                  Daftar
                </Link>
              </>
            ) : (
              <>
                Sudah punya akun?{' '}
                <Link href="/login" className="font-medium text-brand hover:underline">
                  Masuk
                </Link>
              </>
            )}
          </p>
        </div>

        <p className="mt-4 text-center text-[11px] text-tertiary">
          Demo — mock backend. Masukkan email &amp; password apa saja untuk masuk.
        </p>
      </div>
    </div>
  )
}

function Field({
  label,
  type,
  value,
  onChange,
  placeholder,
  required,
}: {
  label: string
  type: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  required?: boolean
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-secondary">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full rounded-md border border-line-strong bg-muted px-3 py-2 text-[13px] text-foreground outline-none placeholder:text-tertiary focus:border-brand"
      />
    </div>
  )
}
