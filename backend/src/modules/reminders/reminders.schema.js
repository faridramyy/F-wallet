import { z } from "zod";

import { idParam } from "../../utils/schema.js";

export const reminderIdSchema = z.object({ params: idParam("reminderId") });
