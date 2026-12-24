import { Button } from '@chirag127/oriz-shell/ui/button'

export function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly T[]
  onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex min-w-0 flex-wrap gap-1" role="group" aria-label={label}>
      {options.map((o) => (
        <Button
          key={o}
          type="button"
          size="sm"
          variant={value === o ? 'default' : 'outline'}
          aria-pressed={value === o}
          onClick={() => onChange(o)}
        >
          {o}
        </Button>
      ))}
    </div>
  )
}
