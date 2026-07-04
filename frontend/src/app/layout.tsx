import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from '@/app/providers'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: 'ForecastIQ — Prediksi data tanpa keahlian statistik',
  description:
    'Upload CSV, sistem otomatis memilih metode terbaik (Prophet, ARIMA, ETS, LightGBM) dan menghasilkan forecast yang akurat dalam hitungan detik.',
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
