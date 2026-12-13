import React from 'react'
import { X } from 'lucide-react'
import { cn } from '@renderer/utils/cn'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'icon'
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'md', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-md border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#171717] disabled:pointer-events-none disabled:opacity-45 whitespace-nowrap',
          variant === 'primary' &&
            'border-[#171717] bg-[#171717] text-white hover:bg-[#2a2a2a]',
          variant === 'secondary' &&
            'border-[#E5E7EB] bg-white text-[#171717] hover:bg-[#F7F7F7]',
          variant === 'ghost' &&
            'border-transparent bg-transparent text-[#737373] hover:bg-[#F7F7F7] hover:text-[#171717]',
          variant === 'danger' &&
            'border-[#E5E7EB] bg-white text-[#b91c1c] hover:bg-[#fef2f2] hover:border-[#fecaca]',
          size === 'sm' && 'h-8 px-2.5 text-xs',
          size === 'md' && 'h-9 px-3.5 text-sm',
          size === 'icon' && 'h-8 w-8 p-0',
          className
        )}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return (
    <div
      className={cn('rounded-lg border border-[#E5E7EB] bg-white', className)}
      {...props}
    />
  )
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'flex h-9 w-full rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-sm text-[#171717] placeholder:text-[#a3a3a3] focus:border-[#171717] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F7F7F7]',
      className
    )}
    {...props}
  />
))
Input.displayName = 'Input'

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[96px] w-full rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#171717] placeholder:text-[#a3a3a3] focus:border-[#171717] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F7F7F7]',
      className
    )}
    {...props}
  />
))
Textarea.displayName = 'Textarea'

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'flex h-9 w-full rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-sm text-[#171717] focus:border-[#171717] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F7F7F7]',
      className
    )}
    {...props}
  >
    {children}
  </select>
))
Select.displayName = 'Select'

export function Badge({
  children,
  tone = 'neutral',
  className
}: {
  children: React.ReactNode
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'outline'
  className?: string
}): React.ReactElement {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium leading-tight',
        tone === 'neutral' && 'border-[#E5E7EB] bg-[#F7F7F7] text-[#171717]',
        tone === 'outline' && 'border-[#E5E7EB] bg-white text-[#737373]',
        tone === 'success' && 'border-[#d1fae5] bg-[#f0fdf4] text-[#166534]',
        tone === 'warning' && 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]',
        tone === 'danger' && 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]',
        className
      )}
    >
      {children}
    </span>
  )
}

export function Field({
  label,
  hint,
  children
}: {
  label: string
  hint?: string
  children: React.ReactNode
}): React.ReactElement {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-[#171717]">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-[#737373]">{hint}</span> : null}
    </label>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}): React.ReactElement {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D4D4D4] bg-[#F7F7F7]/50 px-6 py-12 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#737373]">
        {icon}
      </div>
      <h3 className="text-sm font-medium text-[#171717]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#737373]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  maxWidthClass = 'max-w-lg'
}: {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  children: React.ReactNode
  maxWidthClass?: string
}): React.ReactElement | null {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171717]/20 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={cn(
          'w-full rounded-lg border border-[#E5E7EB] bg-white p-6',
          maxWidthClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-[#E5E7EB] pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#171717]">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-[#737373]">{description}</p> : null}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Cerrar">
            <X className="h-4 w-4" />
          </Button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false,
  onConfirm,
  onCancel
}: {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}): React.ReactElement | null {
  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidthClass="max-w-md">
      <p className="text-sm text-[#737373]">{description}</p>
      <div className="mt-6 flex items-center justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
