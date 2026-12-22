-- Lets the app read the migration history, so it can warn at startup about
-- migrations that have not been applied.
GRANT SELECT ON f_wallet.schema_migrations TO f_wallet_app;
