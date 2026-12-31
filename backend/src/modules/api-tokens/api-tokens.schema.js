import { z } from "zod";

import { apiTokenBody } from "../../../../shared/validation.js";
import { idParam } from "../../utils/schema.js";

export const createApiTokenSchema = z.object({ body: apiTokenBody });
export const apiTokenIdSchema = z.object({ params: idParam("apiTokenId") });
