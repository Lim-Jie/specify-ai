"use client";

import { useId } from "react";

export function QuantityField({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="quantity">
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <button
        type="button"
        aria-label="One less"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Sign />
      </button>
      <input
        id={id}
        inputMode="numeric"
        value={value}
        onChange={(event) => {
          const typed = Number(event.target.value.replace(/\D/g, ""));
          onChange(Math.min(Math.max(typed, 1), max));
        }}
      />
      <button
        type="button"
        aria-label="One more"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Sign plus />
      </button>
    </div>
  );
}

function Sign({ plus }: { plus?: boolean }) {
  return (
    <svg viewBox="0 0 12 12" width={12} height={12} aria-hidden="true">
      <path
        d={plus ? "M1 6h10M6 1v10" : "M1 6h10"}
        stroke="currentColor"
        strokeWidth={1.2}
      />
    </svg>
  );
}
