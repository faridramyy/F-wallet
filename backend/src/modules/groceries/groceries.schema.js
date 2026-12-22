import { z } from "zod";

import {
  priceBody,
  productBody,
  storeBody,
} from "../../../../shared/validation.js";

const uuidParam = (name) =>
  z.object({
    body: z.object({}),
    query: z.object({}),
    params: z.object({ [name]: z.string().uuid() }),
  });

export const createStoreSchema = z.object({
  body: storeBody.create,
  query: z.object({}),
  params: z.object({}),
});

export const updateStoreSchema = z.object({
  body: storeBody.update,
  query: z.object({}),
  params: z.object({ storeId: z.string().uuid() }),
});

export const storeIdSchema = uuidParam("storeId");

export const createProductSchema = z.object({
  body: productBody.create,
  query: z.object({}),
  params: z.object({}),
});

export const updateProductSchema = z.object({
  body: productBody.update,
  query: z.object({}),
  params: z.object({ productId: z.string().uuid() }),
});

export const productIdSchema = uuidParam("productId");

export const createPriceSchema = z.object({
  body: priceBody.create,
  query: z.object({}),
  params: z.object({}),
});

export const updatePriceSchema = z.object({
  body: priceBody.update,
  query: z.object({}),
  params: z.object({ priceId: z.string().uuid() }),
});

export const priceIdSchema = uuidParam("priceId");
