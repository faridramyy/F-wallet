import { z } from "zod";

import {
  groceryListBody,
  priceBody,
  productBody,
  storeBody,
} from "../../../../shared/validation.js";
import { idParam } from "../../utils/schema.js";

export const listItemIdSchema = z.object({ params: idParam("productId") });
export const saveListItemSchema = listItemIdSchema.extend({
  body: groceryListBody,
});

// The schemas for adding, changing and addressing one kind of record.
const schemas = (body, param) => {
  const params = idParam(param);
  return [
    z.object({ body: body.create }),
    z.object({ body: body.update, params }),
    z.object({ params }),
  ];
};

export const [createStoreSchema, updateStoreSchema, storeIdSchema] = schemas(
  storeBody,
  "storeId",
);
export const [createProductSchema, updateProductSchema, productIdSchema] =
  schemas(productBody, "productId");
export const [createPriceSchema, updatePriceSchema, priceIdSchema] = schemas(
  priceBody,
  "priceId",
);
