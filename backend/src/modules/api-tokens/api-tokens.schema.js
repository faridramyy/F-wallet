import { z } from "zod";

import { apiTokenBody } from "../../../../shared/validation.js";

export const createApiTokenSchema = z.object({
  body: apiTokenBody,
  query: z.object({}),
  params: z.object({}),
});

export const apiTokenIdSchema = z.object({
  body: z.object({}),
  query: z.object({}),
  params: z.object({
    apiTokenId: z.string().uuid(),
  }),
});
