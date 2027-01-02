import { Router } from "express";

import requireAuth from "../../middleware/auth.js";
import validate from "../../middleware/validate.js";

import { getGroceries } from "./groceries.controller.js";
import {
  archiveStore,
  createStore,
  deleteStoreForever,
  restoreStore,
  updateStore,
} from "./stores.controller.js";
import {
  archiveProduct,
  createProduct,
  deleteProductForever,
  restoreProduct,
  updateProduct,
} from "./products.controller.js";
import {
  clearCheckedItems,
  removeListItem,
  saveListItem,
} from "./list.controller.js";
import { createPrice, deletePrice, updatePrice } from "./prices.controller.js";

import {
  createStoreSchema,
  updateStoreSchema,
  storeIdSchema,
  createProductSchema,
  updateProductSchema,
  productIdSchema,
  createPriceSchema,
  updatePriceSchema,
  priceIdSchema,
  saveListItemSchema,
  listItemIdSchema,
} from "./groceries.schema.js";

const router = Router();

router.use(requireAuth);

router.get("/", getGroceries);

router.post("/stores", validate(createStoreSchema), createStore);
router.patch("/stores/:storeId", validate(updateStoreSchema), updateStore);
router.delete("/stores/:storeId", validate(storeIdSchema), archiveStore);
router.post("/stores/:storeId/restore", validate(storeIdSchema), restoreStore);

router.delete(
  "/stores/:storeId/permanent",
  validate(storeIdSchema),
  deleteStoreForever,
);

router.post("/products", validate(createProductSchema), createProduct);
router.patch(
  "/products/:productId",
  validate(updateProductSchema),
  updateProduct,
);
router.delete(
  "/products/:productId",
  validate(productIdSchema),
  archiveProduct,
);
router.post(
  "/products/:productId/restore",
  validate(productIdSchema),
  restoreProduct,
);

router.delete(
  "/products/:productId/permanent",
  validate(productIdSchema),
  deleteProductForever,
);

router.post("/prices", validate(createPriceSchema), createPrice);
router.patch("/prices/:priceId", validate(updatePriceSchema), updatePrice);
router.delete("/prices/:priceId", validate(priceIdSchema), deletePrice);

// Register /checked BEFORE /:productId.
router.delete("/list/checked", clearCheckedItems);
router.put("/list/:productId", validate(saveListItemSchema), saveListItem);
router.delete("/list/:productId", validate(listItemIdSchema), removeListItem);

export default router;
