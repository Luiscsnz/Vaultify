import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatAxisAmount, formatCurrency, toNumber } from "../../lib/format";
import { CHART_INK } from "../../lib/palette";
import type { CashflowPoint } from "../../api/types";
import { useTheme } from "../../hooks/useTheme";
import { ChartLegend, ChartTooltip } from "./ChartTooltip";

/**
 * Ingresos y gastos a lo largo del tiempo.
 *
 * Un solo eje de valor: las dos series son la misma magnitud (dinero del
 * periodo), así que comparten escala y se pueden comparar a ojo.
 */
export function CashflowChart({
  data,
  currency = "COP",
  height = 260,
}: {
  data: CashflowPoint[];
  currency?: string;
  height?: number;
}) {
  const { isDark } = useTheme();
  const ink = isDark ? CHART_INK.dark : CHART_INK.light;

  const incomeColor = isDark ? "#3987e5" : "#2a78d6";
  const expenseColor = isDark ? "#d95926" : "#eb6834";

  const rows = data.map((point) => ({
    label: point.label,
    Ingresos: toNumber(point.income),
    Gastos: toNumber(point.expense),
    net: toNumber(point.net),
  }));

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <ChartLegend
          items={[
            { label: "Ingresos", color: incomeColor },
            { label: "Gastos", color: expenseColor },
          ]}
        />
      </div>

      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={ink.grid} strokeDasharray="0" vertical={false} />
            <XAxis
              dataKey="label"
              stroke={ink.baseline}
              tick={{ fill: ink.muted, fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: ink.baseline }}
              dy={6}
            />
            <YAxis
              stroke={ink.baseline}
              tick={{ fill: ink.muted, fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={58}
              tickFormatter={(value: number) => formatAxisAmount(value, currency)}
            />
            <Tooltip
              cursor={{ stroke: ink.baseline, strokeWidth: 1 }}
              content={
                <ChartTooltip
                  currency={currency}
                  extra={(entries) => {
                    const point = entries[0]?.payload as { net?: number } | undefined;
                    if (point?.net === undefined) return null;
                    return `Neto: ${formatCurrency(point.net, currency)}`;
                  }}
                />
              }
            />
            <Line
              type="monotone"
              dataKey="Ingresos"
              stroke={incomeColor}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: ink.surface }}
            />
            <Line
              type="monotone"
              dataKey="Gastos"
              stroke={expenseColor}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: ink.surface }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
