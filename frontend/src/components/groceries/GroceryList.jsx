import { useState } from "react";
import { Check, ListChecks, Plus, TrendingDown, X } from "lucide-react";
import { cn } from "cn";

import { AddToList } from "./AddToList";
import { ListPriceForm } from "./ListPriceForm";
import { Button } from "../ui/button";
import { EmptyState } from "../ui/empty-state";
import { IconButton } from "../ui/icon-button";
import { formatCents } from "../../lib/formatters";
import {
  cheapestStoreForList,
  formatUnitPrice,
  lastStoreId,
  productLabel,
  summarizePrices,
} from "../../lib/groceries";
import { plural } from "../../lib/text";

// One product on the list. All of the row is the tick box, so it is easy to
// hit while walking.
function ListRow({
  name,
  hint,
  checked,
  expanded,
  onTick,
  onRemove,
  children,
}) {
  return (
    <li className="animate-in duration-200 fade-in-0">
      <div className="flex items-center pr-2 sm:pr-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={name}
          aria-expanded={expanded}
          onClick={onTick}
          className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          <span
            aria-hidden="true"
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors",
              checked
                ? "border-income bg-income text-background"
                : "border-input group-hover:border-foreground",
              expanded && "border-foreground",
            )}
          >
            {checked && (
              <Check className="size-4 animate-in duration-200 zoom-in-50" />
            )}
          </span>

          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "block truncate text-sm font-medium",
                checked && "text-muted-foreground line-through",
              )}
            >
              {name}
            </span>
            {hint && (
              <span className="block truncate text-xs text-muted-foreground">
                {hint}
              </span>
            )}
          </span>
        </button>

        <IconButton
          icon={X}
          label={`Remove ${name} from the list`}
          onClick={onRemove}
        />
      </div>

      {children}
    </li>
  );
}

// The shopping list. Ticking a product asks what it cost and adds that to the
// price log.
//   items: the list, without archived products
//   productById, storeName: as in the other tabs
//   stores: active ones
//   actions: `list` from useGroceryActions
export function GroceryList({
  items,
  products,
  productById,
  prices,
  stores,
  storeName,
  currency,
  actions,
  onCreateProduct,
  onCreateStore,
}) {
  // The product whose price is being asked.
  const [openId, setOpenId] = useState(null);

  const waiting = items.filter((item) => !item.is_checked);
  const ticked = items.filter((item) => item.is_checked);
  const waitingIds = new Set(waiting.map((item) => item.product_id));

  const storeIds = new Set(stores.map((store) => store.store_id));
  const summaries = summarizePrices(
    prices.filter((price) => storeIds.has(price.store_id)),
  );
  const cheapest = cheapestStoreForList([...waitingIds], summaries);
  const storeId = lastStoreId(prices, stores);

  const bestPrice = (product) => {
    const best = summaries.get(product.product_id)?.bestRegular;
    return (
      best &&
      `Best at ${storeName(best.store_id)}, ${formatUnitPrice(best.unitCents, product.unit_kind, currency)}`
    );
  };

  const paidPrice = (item) => {
    const price = prices.find((p) => p.price_id === item.price_id);
    return (
      price &&
      `${formatCents(price.price_cents, currency)} at ${storeName(price.store_id)}`
    );
  };

  return (
    <div className="space-y-4">
      <AddToList
        products={products.filter((p) => !waitingIds.has(p.product_id))}
        onAdd={actions.add}
        onCreate={onCreateProduct}
      />

      {items.length === 0 && (
        <EmptyState
          icon={ListChecks}
          title="Your list is empty"
          description="Add what you need. In the store, tick each product and enter its price."
        />
      )}

      {cheapest && (
        <p className="flex items-start gap-2 px-1 text-sm text-muted-foreground">
          <TrendingDown className="mt-0.5 size-4 shrink-0 text-income" />
          <span>
            <span className="font-medium text-foreground">
              {storeName(cheapest.storeId)}
            </span>{" "}
            has the best price for {cheapest.count} of{" "}
            {plural(waiting.length, "product")}.
          </span>
        </p>
      )}

      {waiting.length > 0 && (
        <ul
          aria-label="To buy"
          className="divide-y divide-border rounded-xl border border-border bg-card text-card-foreground"
        >
          {waiting.map((item) => {
            const product = productById.get(item.product_id);
            const isOpen = openId === item.product_id;
            const close = () => setOpenId(null);
            const skip = () => {
              close();
              actions.tick(product);
            };

            return (
              <ListRow
                key={item.product_id}
                name={productLabel(product)}
                hint={bestPrice(product)}
                checked={false}
                expanded={isOpen}
                onTick={() => setOpenId(isOpen ? null : item.product_id)}
                onRemove={() => actions.remove(product)}
              >
                {isOpen && stores.length === 0 && (
                  <div className="animate-in space-y-3 px-4 pb-4 duration-200 fade-in-0 sm:pl-13">
                    <p className="text-sm text-muted-foreground">
                      Add a store first to save its price.
                    </p>
                    <div className="flex gap-2">
                      <Button onClick={onCreateStore}>
                        <Plus />
                        New store
                      </Button>
                      <Button variant="outline" onClick={skip}>
                        Skip price
                      </Button>
                    </div>
                  </div>
                )}

                {isOpen && stores.length > 0 && (
                  <ListPriceForm
                    product={product}
                    prices={prices}
                    stores={stores}
                    storeId={storeId}
                    currency={currency}
                    onSave={(body) => actions.logAndTick(product, body)}
                    onSkip={skip}
                    onClose={close}
                  />
                )}
              </ListRow>
            );
          })}
        </ul>
      )}

      {ticked.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-3 px-1">
            <h2 className="text-sm font-medium text-muted-foreground">
              In the cart ({ticked.length})
            </h2>
            <Button variant="ghost" size="sm" onClick={actions.clearTicked}>
              Clear cart
            </Button>
          </div>

          <ul
            aria-label="In the cart"
            className="divide-y divide-border rounded-xl border border-border bg-card text-card-foreground"
          >
            {ticked.map((item) => {
              const product = productById.get(item.product_id);

              return (
                <ListRow
                  key={item.product_id}
                  name={productLabel(product)}
                  hint={paidPrice(item)}
                  checked
                  onTick={() => actions.untick(product)}
                  onRemove={() => actions.remove(product)}
                />
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
