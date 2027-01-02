import { useState } from "react";
import { Archive, ArrowDownLeft, ArrowUpRight, Plus, Tags } from "lucide-react";

import { Button } from "../ui/button";
import { EmptyState } from "../ui/empty-state";
import { TabBar } from "../ui/tab-bar";
import { ArchivedList } from "../common/ArchivedList";
import { SortableList } from "../common/SortableList";
import { CategoryBlock } from "./CategoryBlock";
import { CategoryDialog } from "./CategoryDialog";
import { CategoryToolbar } from "./CategoryToolbar";
import { CountLabel } from "../common/PageToolbar";
import { useAppData } from "../providers/useAppData";
import { updateLists, useRecordActions } from "../../hooks/useRecordActions";
import { useSaveOrder } from "../../hooks/useSaveOrder";
import { getMonthBudgetUse, getMonthContext } from "../../lib/analytics";
import {
  buildCategoryTree,
  flattenCategoryTree,
  moveWithinParent,
  rollUpBudgetUsage,
} from "../../lib/categories";

// The Categories section: one switch for Expenses / Income / Archived.
export function CategoriesTab({ section, onSectionChange }) {
  const {
    categories,
    setCategories,
    archivedCategories,
    setArchivedCategories,
    accounts,
    budgets,
    transactions,
    currency,
    reload,
  } = useAppData();

  // "expense" | "income" | "archived"
  const [view, setView] = useState("expense");
  const isArchived = view === "archived";
  const filter = isArchived ? "expense" : view;
  // null = closed, {} = creating, { category } = editing
  const [dialog, setDialog] = useState(null);

  const editingCategory = dialog?.category ?? null;
  // Top-level categories of the chosen type, each with its sub-categories.
  const tree = buildCategoryTree(categories, filter);

  const { current } = getMonthContext();
  const { allocations, spent } = getMonthBudgetUse(
    budgets,
    transactions,
    current.year,
    current.month,
  );
  // The current budget's use (this month's spending without a budget);
  // a parent's bar includes its sub-categories.
  const limits = Object.fromEntries(
    allocations.map((allocation) => [
      allocation.category_id,
      Number(allocation.allocated_cents ?? 0),
    ]),
  );
  const budgetUsage = rollUpBudgetUsage(tree, spent, limits);

  const countOf = (type) =>
    categories.filter((c) => c.category_type === type).length;

  // Looked up once per render instead of once per card.
  const accountNames = new Map(
    accounts.map((a) => [a.account_id, a.account_name]),
  );

  const actions = useRecordActions({
    path: "/categories",
    noun: "category",
    idKey: "category_id",
    nameKey: "category_name",
    archiveNote: (name) =>
      `Are you sure you want to archive "${name}"? It will no longer appear in your active categories.`,
    deleteNote:
      "Its transactions stay but become uncategorized, and it is removed from every budget.",
    ...updateLists("category_id", setCategories, setArchivedCategories),
    // Transactions and budgets changed too.
    onDeleted: reload,
  });

  const { savingOrder, saveOrder } = useSaveOrder({
    listKey: "categories",
    noun: "category",
    idKey: "category_id",
    list: categories,
    setList: setCategories,
  });

  // Reorders one sibling list (top-level categories when
  // parentId is null). Parents move with their sub-categories; the other
  // category type keeps its positions.
  function handleReorder(parentId, from, to) {
    const reorderedVisible = flattenCategoryTree(
      moveWithinParent(tree, parentId, from, to),
    );
    const visibleIds = new Set(reorderedVisible.map((c) => c.category_id));

    // display_order follows list position, as the server will save it, so
    // the new order shows immediately instead of after the response.
    let cursor = 0;
    const reordered = categories
      .map((item) =>
        visibleIds.has(item.category_id) ? reorderedVisible[cursor++] : item,
      )
      .map((item, index) => ({ ...item, display_order: index }));

    saveOrder(reordered);
  }

  const openCreate = () => setDialog({});

  return (
    <>
      <CategoryToolbar
        section={section}
        onSectionChange={onSectionChange}
        actions={
          !isArchived && (
            <Button onClick={openCreate}>
              <Plus />
              New category
            </Button>
          )
        }
      >
        <TabBar
          aria-label="Categories to show"
          value={view}
          onValueChange={setView}
          variant="page"
          className="max-lg:w-full"
          items={[
            {
              value: "expense",
              icon: ArrowUpRight,
              label: <CountLabel label="Expenses" count={countOf("expense")} />,
            },
            {
              value: "income",
              icon: ArrowDownLeft,
              label: <CountLabel label="Income" count={countOf("income")} />,
            },
            {
              value: "archived",
              icon: Archive,
              label: (
                <CountLabel
                  label="Archived"
                  count={archivedCategories.length}
                />
              ),
            },
          ]}
        />
      </CategoryToolbar>

      {isArchived ? (
        <ArchivedList
          noun="category"
          plural="categories"
          onRestore={actions.restore}
          onDelete={actions.deleteForever}
          items={archivedCategories.map((category) => ({
            id: category.category_id,
            title: category.category_name,
            subtitle:
              category.category_type === "income" ? "Income" : "Expense",
            archivedAt: category.archived_at,
            source: category,
          }))}
        />
      ) : (
        <>
          {tree.length === 0 ? (
            <EmptyState
              icon={Tags}
              title={
                categories.length === 0
                  ? "No categories yet"
                  : `No ${filter} categories yet`
              }
              description={
                categories.length === 0
                  ? "Create your first category to organize your transactions."
                  : `Create a new ${filter} category to get started.`
              }
            >
              <Button onClick={openCreate}>
                <Plus />
                Create category
              </Button>
            </EmptyState>
          ) : (
            <SortableList
              items={tree}
              getId={(node) => node.category.category_id}
              disabled={savingOrder}
              onReorder={(from, to) => handleReorder(null, from, to)}
              layout="grid"
              // Columns, so a short card leaves no gap beside a tall one.
              className="gap-4 *:mb-4 *:break-inside-avoid xl:columns-2"
              renderItem={(node, sortable) => (
                <CategoryBlock
                  node={node}
                  {...sortable}
                  accountNames={accountNames}
                  budgetUsage={budgetUsage}
                  currency={currency}
                  onEdit={(item) => setDialog({ category: item })}
                  onArchive={actions.archive}
                  onReorder={handleReorder}
                  disabled={savingOrder}
                />
              )}
            />
          )}
        </>
      )}

      {dialog && (
        <CategoryDialog
          category={editingCategory}
          categories={categories}
          accounts={accounts}
          onClose={() => setDialog(null)}
          onSave={(body) => actions.save(editingCategory, body)}
        />
      )}
    </>
  );
}
