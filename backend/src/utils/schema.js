import { z } from "zod";

// The params of an address with one record's id, e.g. /accounts/:accountId.
export const idParam = (name) => z.object({ [name]: z.string().uuid() });
