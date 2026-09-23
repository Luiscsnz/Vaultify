import { Menu, Moon, Plus, Sun } from "lucide-react";
import type { ReactNode } from "react";

import { useMe } from "../../api/hooks";
import { useTheme } from "../../hooks/useTheme";
import { initials } from "../../lib/format";
import { Button } from "../ui/Button";

export function Topbar({
  title,
  subtitle,
  onMenu,
  onQuickAdd,
  actions,
}: {
  title: string;
  subtitle?: string;
  onMenu: () => void;
  onQuickAdd: () => void;
  actions?: ReactNode;
}) {
  const { isDark, toggle } = useTheme();
  const { data: me } = useMe();

  const displayName =
    [me?.first_name, me?.last_name].filter(Boolean).join(" ") ||
    me?.username ||
    me?.email ||
    "Vaultify";

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-page/90 px-4 backdrop-blur-sm sm:px-6">
      <button
        type="button"
        onClick={onMenu}
        aria-label="Abrir menú"
        className="rounded-lg p-2 text-ink-secondary hover:bg-surface-2 hover:text-ink lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-semibold text-ink">{title}</h1>
        {subtitle ? (
          <p className="truncate text-xs text-ink-secondary">{subtitle}</p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {actions}

        <Button
          size="sm"
          onClick={onQuickAdd}
          icon={<Plus className="h-3.5 w-3.5" />}
          className="hidden sm:inline-flex"
        >
          Nuevo movimiento
        </Button>

        <Button
          size="icon"
          variant="ghost"
          onClick={onQuickAdd}
          aria-label="Nuevo movimiento"
          className="sm:hidden"
        >
          <Plus className="h-4 w-4" />
        </Button>

        <Button
          size="icon"
          variant="ghost"
          onClick={toggle}
          aria-label={isDark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
          title={isDark ? "Tema claro" : "Tema oscuro"}
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <span
          className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-ink-secondary"
          title={displayName}
        >
          {initials(displayName)}
        </span>
      </div>
    </header>
  );
}
