import { useMemo, useState } from "react";
import {
  ListChecks,
  Plus,
  Receipt,
  Search,
  ShoppingBasket,
  Store,
  TrendingDown,
} from "lucide-react";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { TabBar } from "../components/ui/tab-bar";
import { CountLabel, PageToolbar } from "../components/common/PageToolbar";
import { BestPriceList } from "../components/groceries/BestPriceList";
import { GroceryList } from "../components/groceries/GroceryList";
import { PriceLog } from "../components/groceries/PriceLog";
import { ManageList } from "../components/groceries/ManageList";
import { PriceDialog } from "../components/groceries/PriceDialog";
import { ProductDialog } from "../components/groceries/ProductDialog";
import { StoreDialog } from "../components/groceries/StoreDialog";
import { useNotifications } from "../components/providers/useNotifications";
import { useAppData } from "../components/providers/useAppData";
import { useGroceryActions } from "../hooks/useGroceryActions";
import { getUnitKind, productLabel, summarizePrices } from "../lib/groceries";

export function GroceriesPage() {
  const { toast } = useNotifications();
  // Loaded once at startup (see AppDataProvider); no fetching in this page.
  const { currency, groceries } = useAppData();
  const { stores, products, prices, list } = groceries;

  // Opens on the list while there is something to buy.
  const [activeTab, setActiveTab] = useState(() =>
    list.some((item) => !item.is_checked) ? "list" : "best",
  );
  const [search, setSearch] = useState("");
  // null = closed, { item? , defaults? } = open
  const [priceDialog, setPriceDialog] = useState(null);
  // null = closed, { item? } = open; { name, forList: true } also puts the new
  // product on the list
  const [productDialog, setProductDialog] = useState(null);
  const [storeDialog, setStoreDialog] = useState(null);

  const productById = useMemo(
    () => new Map(products.map((p) => [p.product_id, p])),
    [products],
  );
  const storeById = useMemo(
    () => new Map(stores.map((s) => [s.store_id, s])),
    [stores],
  );
  const summaries = useMemo(() => summarizePrices(prices), [prices]);

  const storeName = (id) => storeById.get(id)?.store_name ?? "Unknown store";

  const query = search.trim().toLowerCase();
  const matches = (...texts) =>
    !query || texts.some((text) => text?.toLowerCase().includes(query));

  const activeProducts = products.filter((p) => !p.is_archived);
  const activeStores = stores.filter((s) => !s.is_archived);

  // An archived product leaves the list until it is restored.
  const listItems = list.filter(
    (item) => !productById.get(item.product_id)?.is_archived,
  );

  const toBuy = listItems.filter((item) => !item.is_checked).length;

  const visibleProducts = activeProducts.filter((p) =>
    matches(p.product_name, p.brand),
  );
  const visiblePrices = prices.filter((price) => {
    const product = productById.get(price.product_id);
    return matches(
      product?.product_name,
      product?.brand,
      storeName(price.store_id),
    );
  });

  const {
    products: productActions,
    stores: storeActions,
    savePrice,
    deletePrice,
    list: listActions,
  } = useGroceryActions();

  function openLogPrice(defaults = {}) {
    if (activeProducts.length === 0) {
      return toast.error("Add a product first.");
    }
    if (activeStores.length === 0) {
      return toast.error("Add a store first.");
    }
    setPriceDialog({ defaults });
  }

  async function handleSaveProduct(body) {
    const product = await productActions.save(productDialog.item, body);
    if (productDialog.forList) listActions.add(product);
  }

  const handleDeletePrice = (price) =>
    deletePrice(price, {
      product: productLabel(productById.get(price.product_id)),
      store: storeName(price.store_id),
    });

  const logPriceButton = (
    <Button onClick={() => openLogPrice()}>
      <Plus />
      Log price
    </Button>
  );

  const tabActions = {
    best: logPriceButton,
    log: logPriceButton,
    products: (
      <Button onClick={() => setProductDialog({})}>
        <Plus />
        New product
      </Button>
    ),
    stores: (
      <Button onClick={() => setStoreDialog({})}>
        <Plus />
        New store
      </Button>
    ),
  };

  const showSearch = activeTab === "best" || activeTab === "log";

  return (
    <div className="space-y-6">
      <PageToolbar actions={tabActions[activeTab]}>
        <TabBar
          aria-label="Groceries view"
          value={activeTab}
          onValueChange={setActiveTab}
          variant="page"
          items={[
            {
              value: "list",
              icon: ListChecks,
              label: <CountLabel label="List" count={toBuy} />,
            },
            {
              value: "best",
              icon: TrendingDown,
              label: (
                <>
                  <span className="xl:hidden">Best</span>
                  <span className="max-xl:hidden">Best prices</span>
                </>
              ),
            },
            {
              value: "log",
              icon: Receipt,
              label: <CountLabel label="Log" count={prices.length} />,
            },
            {
              value: "products",
              icon: ShoppingBasket,
              label: (
                <CountLabel label="Products" count={activeProducts.length} />
              ),
            },
            {
              value: "stores",
              icon: Store,
              label: <CountLabel label="Stores" count={activeStores.length} />,
            },
          ]}
        />

        {showSearch && (
          <div className="relative min-w-0 lg:max-w-64 lg:flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search products or stores"
              aria-label="Search products or stores"
              className="pl-8"
            />
          </div>
        )}
      </PageToolbar>

      {activeTab === "list" && (
        <GroceryList
          items={listItems}
          products={activeProducts}
          productById={productById}
          prices={prices}
          stores={activeStores}
          storeName={storeName}
          currency={currency}
          actions={listActions}
          onCreateProduct={(name) => setProductDialog({ name, forList: true })}
          onCreateStore={() => setStoreDialog({})}
        />
      )}

      {activeTab === "best" && (
        <BestPriceList
          products={visibleProducts}
          summaries={summaries}
          storeName={storeName}
          currency={currency}
          onLogPrice={(product) =>
            openLogPrice({ product_id: product.product_id })
          }
          onAddProduct={() => setProductDialog({})}
        />
      )}

      {activeTab === "log" && (
        <PriceLog
          prices={visiblePrices}
          productById={productById}
          storeName={storeName}
          currency={currency}
          onEdit={(price) => setPriceDialog({ item: price })}
          onDelete={handleDeletePrice}
        />
      )}

      {activeTab === "products" && (
        <ManageList
          noun="product"
          emptyIcon={ShoppingBasket}
          emptyText="Add the things you buy, like milk, eggs or chicken."
          onEdit={(product) => setProductDialog({ item: product })}
          onArchive={productActions.archive}
          onRestore={productActions.restore}
          onDelete={productActions.deleteForever}
          items={products.map((product) => ({
            id: product.product_id,
            title: product.product_name,
            subtitle: [
              product.brand,
              `Measured by ${getUnitKind(product.unit_kind).label.toLowerCase()}`,
            ]
              .filter(Boolean)
              .join(" · "),
            archived: product.is_archived,
            archivedAt: product.archived_at,
            source: product,
          }))}
        />
      )}

      {activeTab === "stores" && (
        <ManageList
          noun="store"
          emptyIcon={Store}
          emptyText="Add the stores where you shop."
          onEdit={(store) => setStoreDialog({ item: store })}
          onArchive={storeActions.archive}
          onRestore={storeActions.restore}
          onDelete={storeActions.deleteForever}
          items={stores.map((store) => ({
            id: store.store_id,
            title: store.store_name,
            subtitle: store.location,
            archived: store.is_archived,
            archivedAt: store.archived_at,
            source: store,
          }))}
        />
      )}

      {priceDialog && (
        <PriceDialog
          price={priceDialog.item}
          defaults={priceDialog.defaults}
          products={products}
          stores={stores}
          currency={currency}
          onClose={() => setPriceDialog(null)}
          onSave={(body) => savePrice(priceDialog.item, body)}
        />
      )}

      {productDialog && (
        <ProductDialog
          product={productDialog.item}
          name={productDialog.name}
          onClose={() => setProductDialog(null)}
          onSave={handleSaveProduct}
        />
      )}

      {storeDialog && (
        <StoreDialog
          store={storeDialog.item}
          onClose={() => setStoreDialog(null)}
          onSave={(body) => storeActions.save(storeDialog.item, body)}
        />
      )}
    </div>
  );
}
