import React, { useMemo, useState } from 'react'
import { AI_PROVIDER_COLORS } from '@shared/constants/providers'
import type { ProviderUsageStat } from '@shared/types'
import { cn } from '@renderer/utils/cn'

type ChartMetric = 'interactions' | 'tokens'

export function UsageDonutChart({
  stats,
  onSelectProvider
}: {
  stats: ProviderUsageStat[]
  onSelectProvider?: (providerId: ProviderUsageStat['providerId']) => void
}): React.ReactElement {
  const [metric, setMetric] = useState<ChartMetric>('interactions')
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  const slices = useMemo(() => {
    const active = stats
      .map((s) => ({
        ...s,
        value: metric === 'interactions' ? s.totalInteractions : s.estimatedTokens,
        color: AI_PROVIDER_COLORS[s.providerId] ?? '#6366F1'
      }))
      .filter((s) => s.value > 0)

    const total = active.reduce((acc, s) => acc + s.value, 0)
    if (total === 0) return { items: [], total: 0 }

    const radius = 74
    const circumference = 2 * Math.PI * radius
    let cumulative = 0

    const items = active.map((item) => {
      const ratio = item.value / total
      const dash = ratio * circumference
      const offset = -cumulative * circumference
      cumulative += ratio
      return {
        ...item,
        ratio,
        percent: Math.round(ratio * 100),
        dash,
        offset
      }
    })

    return { items, total }
  }, [metric, stats])

  const activeSlice = hoveredId ? slices.items.find((s) => s.providerId === hoveredId) ?? null : null
  const radius = 74
  const circumference = 2 * Math.PI * radius

  return (
    <div className="flex h-full flex-col gap-5">
      {/* Header + metric toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#171717]">Uso y consumo de IAs</h2>
          <p className="text-xs text-[#737373]">
            {metric === 'interactions'
              ? 'Distribución real de aperturas, Broadcast y Juez'
              : 'Tokens estimados enviados (Broadcast + Juez)'}
          </p>
        </div>
        <div className="flex items-center rounded-md border border-[#E5E7EB] bg-[#F7F7F7] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setMetric('interactions')}
            className={cn(
              'rounded px-2.5 py-1 font-medium transition-colors',
              metric === 'interactions'
                ? 'bg-white text-[#171717] shadow-subtle'
                : 'text-[#737373] hover:text-[#171717]'
            )}
          >
            Interacciones
          </button>
          <button
            type="button"
            onClick={() => setMetric('tokens')}
            className={cn(
              'rounded px-2.5 py-1 font-medium transition-colors',
              metric === 'tokens'
                ? 'bg-white text-[#171717] shadow-subtle'
                : 'text-[#737373] hover:text-[#171717]'
            )}
          >
            Tokens est.
          </button>
        </div>
      </div>

      {/* Chart + legend */}
      <div className="grid flex-1 grid-cols-1 items-center gap-6 sm:grid-cols-12">
        <div className="relative mx-auto flex h-48 w-48 items-center justify-center sm:col-span-5">
          <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" role="img" aria-label="Gráfico de pastel de uso de IAs">
            {/* Base track */}
            <circle
              cx="100"
              cy="100"
              r={radius}
              fill="none"
              stroke="var(--border-subtle, #E5E7EB)"
              strokeWidth="22"
            />
            {slices.items.map((slice) => {
              const isHovered = hoveredId === slice.providerId
              return (
                <circle
                  key={slice.providerId}
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={isHovered ? 27 : 22}
                  strokeDasharray={`${Math.max(0, slice.dash - 2)} ${circumference}`}
                  strokeDashoffset={slice.offset}
                  strokeLinecap="butt"
                  className="cursor-pointer transition-all duration-200"
                  opacity={hoveredId && !isHovered ? 0.35 : 1}
                  onMouseEnter={() => setHoveredId(slice.providerId)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => onSelectProvider?.(slice.providerId)}
                />
              )
            })}
          </svg>

          {/* Center metric readout */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            {activeSlice ? (
              <>
                <span
                  className="mb-1 h-2 w-2 rounded-full"
                  style={{ backgroundColor: activeSlice.color }}
                />
                <span className="text-xl font-bold tabular-nums text-[#171717]">
                  {activeSlice.percent}%
                </span>
                <span className="max-w-[96px] truncate text-[11px] font-medium text-[#171717]">
                  {activeSlice.name}
                </span>
                <span className="text-[10px] tabular-nums text-[#737373]">
                  {activeSlice.value.toLocaleString('es-ES')}{' '}
                  {metric === 'interactions' ? 'usos' : 'tok'}
                </span>
              </>
            ) : (
              <>
                <span className="text-2xl font-bold tabular-nums text-[#171717]">
                  {slices.total.toLocaleString('es-ES')}
                </span>
                <span className="text-[11px] text-[#737373]">
                  {slices.total === 0
                    ? 'Sin registros'
                    : metric === 'interactions'
                      ? 'Total usos'
                      : 'Tokens est.'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Interactive colored legend */}
        <div className="space-y-2 sm:col-span-7">
          {slices.items.length > 0 ? (
            slices.items.slice(0, 6).map((slice) => (
              <button
                key={slice.providerId}
                type="button"
                onMouseEnter={() => setHoveredId(slice.providerId)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectProvider?.(slice.providerId)}
                className={cn(
                  'w-full rounded-md border px-2.5 py-1.5 text-left transition-colors',
                  hoveredId === slice.providerId
                    ? 'border-[#171717] bg-[#F7F7F7]'
                    : 'border-transparent hover:bg-[#F7F7F7]'
                )}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-[#171717]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate">{slice.name}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-[#737373]">
                    <strong className="text-[#171717]">{slice.value.toLocaleString('es-ES')}</strong>{' '}
                    ({slice.percent}%)
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(4, slice.percent)}%`,
                      backgroundColor: slice.color
                    }}
                  />
                </div>
              </button>
            ))
          ) : (
            <div className="rounded-lg border border-dashed border-[#D4D4D4] bg-[#F7F7F7]/50 p-4 text-center">
              <p className="text-xs font-medium text-[#171717]">
                Todavía no hay consumo registrado
              </p>
              <p className="mt-1 text-[11px] text-[#737373]">
                Abre una plataforma en AI Workspace o envía un Broadcast para ver cómo se llena el gráfico en vivo con tus datos reales.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
