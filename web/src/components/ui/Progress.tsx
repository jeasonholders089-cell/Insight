import { cn } from '../../lib/utils'

interface ProgressProps {
  value?: number
  max?: number
  className?: string
  label?: string
  showValue?: boolean
}

export function Progress({ value = 0, max = 100, className, label, showValue = true }: ProgressProps) {
  const percentage = value !== undefined ? Math.round((value / max) * 100) : undefined

  return (
    <div className={cn('w-full', className)}>
      {(label || showValue) && percentage !== undefined && (
        <div className="flex items-center justify-between mb-1.5">
          {label && <span className="text-sm font-medium text-gray-700">{label}</span>}
          {showValue && <span className="text-sm text-gray-500">{percentage}%</span>}
        </div>
      )}
      <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
        {percentage !== undefined ? (
          <div
            className="h-full rounded-full bg-blue-600 transition-all duration-300 ease-in-out"
            style={{ width: `${percentage}%` }}
          />
        ) : (
          <div className="h-full w-1/3 bg-blue-600 animate-pulse rounded-full" />
        )}
      </div>
    </div>
  )
}
