-- =====================================================================
-- Budgets cover a start and end date instead of one calendar month.
--
-- Existing budgets get the first and last day of their month.
-- budget_year / budget_month are no longer used by the app. They stay (now
-- nullable) so the previous version keeps reading old budgets until the new
-- one is deployed.
-- The API rejects overlapping budgets, which replaces the one-per-month rule.
-- Database: Amazon Aurora DSQL
-- =====================================================================

ALTER TABLE f_wallet.budgets ADD COLUMN start_date date;
ALTER TABLE f_wallet.budgets ADD COLUMN end_date date;

-- NOT VALID (required by DSQL) still checks every new or updated row, so the
-- backfill below is checked too.
ALTER TABLE f_wallet.budgets
    ADD CONSTRAINT chk_budgets_dates
    CHECK (
        start_date IS NOT NULL
        AND end_date IS NOT NULL
        AND end_date >= start_date
    ) NOT VALID;

UPDATE f_wallet.budgets
SET start_date = make_date(budget_year, budget_month, 1),
    end_date = (make_date(budget_year, budget_month, 1) + interval '1 month' - interval '1 day')::date
WHERE start_date IS NULL;

ALTER TABLE f_wallet.budgets DROP CONSTRAINT uq_budgets_user_month;
ALTER TABLE f_wallet.budgets ALTER COLUMN budget_year DROP NOT NULL;
ALTER TABLE f_wallet.budgets ALTER COLUMN budget_month DROP NOT NULL;
