import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";

import { monthLabel } from "../../lib/format";
import { currentPeriod, isSamePeriod, shiftPeriod } from "../../lib/utils";
import { Button } from "../ui/Button";

export interface Period {
  month: number;
  year: number;
}

export function PeriodPicker({
  value,
  onChange,
}: {
  value: Period;
  onChange: (period: Period) => void;
}) {
  const today = currentPeriod();
  const isCurrent = isSamePeriod(value, today);

  return (
    <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onChange(shiftPeriod(value, -1))}
        aria-label="Mes anterior"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>

      <span className="min-w-[8.5rem] px-1 text-center text-sm font-medium text-ink">
        {monthLabel(value.month, value.year)}
      </span>

      <Button
        variant="ghost"
        size="icon"
        onClick={() => onChange(shiftPeriod(value, 1))}
        aria-label="Mes siguiente"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>

      {!isCurrent ? (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onChange(today)}
          aria-label="Volver al mes actual"
          title="Mes actual"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
      ) : null}
    </div>
  );
}
