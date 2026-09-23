import { Check } from "lucide-react";

import { ICON_NAMES, iconFor } from "../../lib/icons";
import { COLOR_CHOICES } from "../../lib/palette";
import { cn } from "../../lib/utils";

export function ColorPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (color: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {COLOR_CHOICES.map((color) => {
        const selected = value?.toLowerCase() === color.toLowerCase();
        return (
          <button
            key={color}
            type="button"
            onClick={() => onChange(color)}
            aria-label={`Color ${color}`}
            aria-pressed={selected}
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-full transition-transform",
              selected ? "scale-110 ring-2 ring-offset-2" : "hover:scale-105",
            )}
            style={{
              backgroundColor: color,
              // El anillo usa la superficie como separador para que el
              // color seleccionado no se toque con el borde.
              ...(selected
                ? ({
                    "--tw-ring-color": color,
                    "--tw-ring-offset-color": "var(--surface)",
                  } as React.CSSProperties)
                : {}),
            }}
          >
            {selected ? <Check className="h-3.5 w-3.5 text-white" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export function IconPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (icon: string) => void;
}) {
  return (
    <div className="grid max-h-36 grid-cols-8 gap-1.5 overflow-y-auto rounded-lg border border-line bg-surface-2 p-2">
      {ICON_NAMES.map((name) => {
        const Icon = iconFor(name);
        const selected = value === name;
        return (
          <button
            key={name}
            type="button"
            onClick={() => onChange(name)}
            aria-label={`Icono ${name}`}
            aria-pressed={selected}
            className={cn(
              "flex h-8 items-center justify-center rounded-md transition-colors",
              selected
                ? "bg-[var(--accent)] text-white"
                : "text-ink-secondary hover:bg-surface hover:text-ink",
            )}
          >
            <Icon className="h-4 w-4" />
          </button>
        );
      })}
    </div>
  );
}
