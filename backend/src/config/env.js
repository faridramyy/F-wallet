import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDirectory = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(currentDirectory, "../../.env"),
});

const env = {
  nodeEnv: process.env.NODE_ENV,
  host: process.env.HOST ?? "127.0.0.1",
  port: Number(process.env.PORT),
  corsOrigin: process.env.CORS_ORIGIN,

  database: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    database: process.env.DB_DATABASE_NAME,
    maxConnections: Number(process.env.DB_MAX_CONNECTIONS),
  },

  // Only on the Raspberry Pi: the Tailscale account that may use the app.
  tailscaleLogin: process.env.TAILSCALE_LOGIN,

  // There is no sign-in: everyone who reaches the API is this user, which is
  // why it listens on this computer only, or asks for tailscaleLogin.
  user: { sub: process.env.LOCAL_USER_ID, email: process.env.LOCAL_USER_EMAIL },
};

export default env;
