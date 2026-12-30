"use client";

//a row of options where one is always picked
export default function Choice<T extends string | number>({
  label,
  options,
  value,
  disabled,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="relative grid auto-cols-fr grid-flow-col rounded-xl bg-raised p-1">
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-lg bg-brand transition-transform duration-250 ease-smooth"
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${options.findIndex((o) => o.value === value) * 100}%)`,
        }}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          aria-pressed={option.value === value}
          className="relative min-w-0 min-h-11 px-2 rounded-lg text-sm font-medium text-muted transition-colors aria-pressed:text-text"
          onClick={() => option.value !== value && onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
