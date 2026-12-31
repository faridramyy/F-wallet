import express from "express";
import cors from "cors";
import morgan from "morgan";
import env from "./config/env.js";

import v1Routes from "./routes/v1.routes.js";
import notFound from "./middleware/not-found.js";
import errorHandler from "./middleware/error-handler.js";
import { createError } from "./utils/http-error.js";

const app = express();

// Nothing asks for a password, so other websites open in the browser must not
// be able to use the API: their requests carry their own Origin or Host.
app.use((req, res, next) => {
  const { origin } = req.headers;
  const isLocal = ["localhost", "127.0.0.1"].includes(req.hostname);

  if (isLocal && (!origin || origin === env.corsOrigin)) return next();
  next(createError("Not allowed from this address.", 403));
});

app.use(
  cors({
    origin: env.corsOrigin,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
    exposedHeaders: ["Idempotent-Replayed"],
  }),
);

if (env.nodeEnv !== "test") {
  app.use(morgan(env.nodeEnv === "production" ? "tiny" : "dev"));
}
app.use(express.json());

app.use("/api/v1", v1Routes);

app.use(notFound);
app.use(errorHandler);

export default app;
