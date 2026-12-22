import { z } from "zod";

import { settingsBody } from "../../../../shared/validation.js";

export const updateSettingsSchema = z.object({
  body: settingsBody,
  query: z.object({}),
  params: z.object({}),
});
