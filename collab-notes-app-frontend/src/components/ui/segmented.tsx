export type SegmentOption<T extends string> = { value: T; label: string }

/** Controle segmentado do handoff (papel e validade do link, tema). */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: SegmentOption<T>[]
  value: T | null
  onChange: (value: T) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="bg-side border-line inline-flex gap-0.5 self-start rounded-lg border p-0.75"
    >
      {options.map((option) => {
        const checked = option.value === value
        return (
          // biome-ignore lint/a11y/useSemanticElements: segmentado com cara de botão; o grupo é um radiogroup
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(option.value)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-[13.5px] md:py-1 md:text-[13px] ${
              checked
                ? 'bg-surface text-fg font-medium shadow-[0_1px_2px_rgba(0,0,0,.12)]'
                : 'text-fg2'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
