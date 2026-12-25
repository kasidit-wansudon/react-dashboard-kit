import { useId, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/** The box of shadcn's input, for native selects. */
export const selectClass =
  'h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50'

interface FieldProps extends ComponentProps<'input'> {
  label: string
  error?: string
  /** Turns the field into a select. */
  choices?: Record<string, string>
}

export function Field({ label, error, choices, className, ...props }: FieldProps) {
  const id = useId()
  const shared = { id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : undefined }
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {choices ? (
        <select {...shared} name={props.name} defaultValue={props.defaultValue} disabled={props.disabled} className={selectClass}>
          {Object.entries(choices).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      ) : (
        <Input {...shared} {...props} />
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
