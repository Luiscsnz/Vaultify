import {
  Archive,
  ArchiveRestore,
  Pencil,
  Plus,
  Shapes,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";

import { ApiError } from "../api/client";
import {
  useCategories,
  useDeleteCategory,
  useMe,
  useSeedCategories,
  useUpdateCategory,
} from "../api/hooks";
import type { Category, CategoryType } from "../api/types";
import { CategoryForm } from "../components/forms/CategoryForm";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState, ErrorState } from "../components/ui/EmptyState";
import { LoadingBlock } from "../components/ui/Spinner";
import { useToast } from "../components/ui/Toast";
import { formatCurrency } from "../lib/format";
import { iconFor } from "../lib/icons";
import { cn } from "../lib/utils";

export function CategoriesPage() {
  const toast = useToast();
  const { data: me } = useMe();
  const [showArchived, setShowArchived] = useState(false);

  const { data, isLoading, isError, error, refetch } = useCategories({
    includeArchived: showArchived,
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [defaultType, setDefaultType] = useState<CategoryType>("expense");
  const [deleting, setDeleting] = useState<Category | null>(null);

  const updateMutation = useUpdateCategory({
    onSuccess: (category) =>
      toast.success(category.is_archived ? "Categoría archivada" : "Categoría reactivada"),
    onError: (err) =>
      toast.error(err instanceof ApiError ? err.message : "No se pudo actualizar"),
  });

  const deleteMutation = useDeleteCategory({
    onSuccess: () => {
      toast.success("Categoría eliminada");
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : "No se pudo eliminar");
      setDeleting(null);
    },
  });

  const seedMutation = useSeedCategories({
    onSuccess: (created) =>
      created.length
        ? toast.success(`Se crearon ${created.length} categorías`)
        : toast.info("Ya tienes todas las categorías base"),
    onError: () => toast.error("No se pudieron crear las categorías"),
  });

  const currency = me?.currency ?? "COP";
  const categories = data ?? [];

  const groups: { type: CategoryType; title: string; subtitle: string }[] = [
    { type: "expense", title: "Gastos", subtitle: "En qué se va el dinero" },
    { type: "income", title: "Ingresos", subtitle: "De dónde entra el dinero" },
  ];

  function openNew(type: CategoryType) {
    setEditing(null);
    setDefaultType(type);
    setFormOpen(true);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-secondary">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
            className="h-4 w-4 rounded border-line accent-[var(--accent)]"
          />
          Mostrar archivadas
        </label>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            icon={<Sparkles className="h-3.5 w-3.5" />}
            loading={seedMutation.isPending}
            onClick={() => seedMutation.mutate()}
          >
            Crear categorías base
          </Button>
          <Button icon={<Plus className="h-3.5 w-3.5" />} onClick={() => openNew("expense")}>
            Nueva categoría
          </Button>
        </div>
      </div>

      {isError ? (
        <Card>
          <ErrorState
            message={
              error instanceof Error
                ? error.message
                : "No se pudieron cargar las categorías"
            }
            onRetry={refetch}
          />
        </Card>
      ) : isLoading ? (
        <Card>
          <LoadingBlock />
        </Card>
      ) : !categories.length ? (
        <Card>
          <EmptyState
            icon={Shapes}
            title="Sin categorías"
            message="Puedes crear el set base de una vez y ajustarlo después."
            action={
              <Button
                loading={seedMutation.isPending}
                onClick={() => seedMutation.mutate()}
                icon={<Sparkles className="h-3.5 w-3.5" />}
              >
                Crear categorías base
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {groups.map((group) => {
            const items = categories.filter((item) => item.type === group.type);
            const parents = items.filter((item) => item.parent_id === null);

            return (
              <Card key={group.type}>
                <CardHeader
                  title={group.title}
                  subtitle={group.subtitle}
                  action={
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Plus className="h-3.5 w-3.5" />}
                      onClick={() => openNew(group.type)}
                    >
                      Añadir
                    </Button>
                  }
                />
                <CardBody className="p-0">
                  {!items.length ? (
                    <EmptyState
                      icon={Shapes}
                      title={`Sin categorías de ${group.title.toLowerCase()}`}
                      className="py-10"
                    />
                  ) : (
                    <ul className="divide-y divide-line">
                      {parents.map((category) => {
                        const children = items.filter(
                          (item) => item.parent_id === category.id,
                        );
                        return (
                          <li key={category.id}>
                            <CategoryRow
                              category={category}
                              currency={currency}
                              onEdit={() => {
                                setEditing(category);
                                setFormOpen(true);
                              }}
                              onArchive={() =>
                                updateMutation.mutate({
                                  id: category.id,
                                  body: { is_archived: !category.is_archived },
                                })
                              }
                              onDelete={() => setDeleting(category)}
                            />

                            {children.length ? (
                              <ul className="border-t border-line bg-surface-2/40">
                                {children.map((child) => (
                                  <li key={child.id}>
                                    <CategoryRow
                                      category={child}
                                      currency={currency}
                                      nested
                                      onEdit={() => {
                                        setEditing(child);
                                        setFormOpen(true);
                                      }}
                                      onArchive={() =>
                                        updateMutation.mutate({
                                          id: child.id,
                                          body: { is_archived: !child.is_archived },
                                        })
                                      }
                                      onDelete={() => setDeleting(child)}
                                    />
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      <CategoryForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        category={editing}
        defaultType={defaultType}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar categoría"
        message={
          deleting?.transaction_count
            ? `«${deleting.name}» tiene ${deleting.transaction_count} movimiento(s) asociados, ` +
              "así que no se puede eliminar sin perder el histórico. Archívala en su lugar."
            : `Se eliminará la categoría «${deleting?.name}» y sus presupuestos. Esta acción no se puede deshacer.`
        }
        confirmLabel={deleting?.transaction_count ? "Intentar de todos modos" : "Eliminar"}
        loading={deleteMutation.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
}

function CategoryRow({
  category,
  currency,
  nested = false,
  onEdit,
  onArchive,
  onDelete,
}: {
  category: Category;
  currency: string;
  nested?: boolean;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const Icon = iconFor(category.icon);
  const color = category.color ?? "#898781";

  return (
    <div
      className={cn(
        "group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-2",
        nested && "pl-12",
      )}
    >
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${color}1a`, color }}
      >
        <Icon className="h-4 w-4" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-ink">{category.name}</span>
          {category.is_archived ? <Badge tone="muted">Archivada</Badge> : null}
        </span>
        <span className="tabular block text-xs text-ink-muted">
          {category.transaction_count} movimiento
          {category.transaction_count === 1 ? "" : "s"}
          {category.transaction_count > 0
            ? ` · ${formatCurrency(category.total_amount, currency, { compact: true })}`
            : ""}
        </span>
      </span>

      <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <Button
          size="icon"
          variant="ghost"
          aria-label={category.is_archived ? "Reactivar" : "Archivar"}
          title={category.is_archived ? "Reactivar" : "Archivar"}
          onClick={onArchive}
        >
          {category.is_archived ? (
            <ArchiveRestore className="h-3.5 w-3.5" />
          ) : (
            <Archive className="h-3.5 w-3.5" />
          )}
        </Button>
        <Button size="icon" variant="ghost" aria-label="Editar categoría" onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button size="icon" variant="ghost" aria-label="Eliminar categoría" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5 text-[var(--status-critical)]" />
        </Button>
      </div>
    </div>
  );
}
