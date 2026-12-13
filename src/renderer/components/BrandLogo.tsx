import React from 'react'
import { cn } from '@renderer/utils/cn'

export function BrandLogo({
  size = 28,
  className
}: {
  size?: number
  className?: string
}): React.ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="var(--brand-bg, #171717)" />
      {/* Interlocking symbiotic orbital loops connecting the 4 AI nodes */}
      <path
        d="M19 22 C19 13, 32 11, 37 18 C41 23, 36 30, 32 32 C28 34, 23 41, 27 46 C32 53, 45 51, 45 42"
        fill="none"
        stroke="var(--accent, #ffffff)"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path
        d="M45 22 C45 13, 32 11, 27 18 C23 23, 28 30, 32 32 C36 34, 41 41, 37 46 C32 53, 19 51, 19 42"
        fill="none"
        stroke="var(--accent-2, rgba(255,255,255,0.68))"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <circle cx="19" cy="22" r="2.6" fill="#FFFFFF" />
      <circle cx="45" cy="22" r="2.6" fill="#FFFFFF" />
      <circle cx="19" cy="42" r="2.6" fill="#FFFFFF" />
      <circle cx="45" cy="42" r="2.6" fill="#FFFFFF" />
      <circle cx="32" cy="32" r="3.4" fill="#FFFFFF" />
      <circle cx="32" cy="32" r="1.4" fill="var(--brand-bg, #171717)" />
    </svg>
  )
}
