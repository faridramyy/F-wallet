import { z } from "zod";

import {
  priceBody,
  productBody,
  storeBody,
} from "../../../../shared/validation.js";
import { idParam } from "../../utils/schema.js";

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
