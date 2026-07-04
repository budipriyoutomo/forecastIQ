'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

const STEP_LABELS = ['Upload data', 'Konfigurasi', 'Hasil'] as const

interface StepsProps {
  /** 0-based index of the active step. Earlier steps render as done. */
  current: number
  className?: string
}

export function Steps({ current, className }: StepsProps) {
  return (
    <div className={cn('mb-7 flex items-center', className)}>
      {STEP_LABELS.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <div key={label} className="flex items-center">
            <div className="flex items-center gap-1.5">
              <div
                className={cn(
                  'flex size-[22px] flex-shrink-0 items-center justify-center rounded-full text-[11px] font-medium',
                  done || active
                    ? 'bg-brand text-white'
                    : 'border border-line-strong bg-muted text-secondary'
                )}
              >
                {done ? <Check className="size-3" /> : i + 1}
              </div>
              <span
                className={cn(
                  'text-xs font-medium',
                  done || active ? 'text-brand' : 'text-secondary'
                )}
              >
                {label}
              </span>
            </div>
            {i < STEP_LABELS.length - 1 && (
              <div className={cn('mx-2 h-px w-9', done ? 'bg-brand' : 'bg-line')} />
            )}
          </div>
        )
      })}
    </div>
  )
}
