import { useState } from "react";
import { FileText, PiggyBank, TrendingDown, TrendingUp } from "lucide-react";

import { ReportBudget } from "./ReportBudget";
import { RankedBars } from "../charts/RankedBars";
import { LoadState } from "../common/LoadState";
import { SectionCard } from "../common/SectionCard";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { EmptyState } from "../ui/empty-state";
import { StatCard, StatGrid } from "../ui/stat-card";
import { useAppData } from "../providers/useAppData";
import { useApiData } from "../../hooks/useApiData";
import {
  formatCents,
  formatMonthName,
  formatMonthYear,
  formatPercent,
} from "../../lib/formatters";
import { plural } from "../../lib/text";

function keptCaption({ income_cents, net_cents }) {
  if (income_cents === 0) return "No income";
  if (net_cents < 0) return "Spent more than you earned";
  return `${formatPercent(net_cents / income_cents)} of income kept`;
}

function Report({ report, currency }) {
  const { categories, merchants, net_cents: net } = report;
  const total = categories.reduce((sum, item) => sum + item.cents, 0);
  const rankings = [
    { title: "Spending by category", items: categories },
    { title: "Top merchants", items: merchants },
  ].filter(({ items }) => items.length > 0);

  return (
    <div className="space-y-6">
      <StatGrid columns={3}>
        <StatCard
          label="Left over"
          value={formatCents(net, currency)}
          description={keptCaption(report)}
          icon={PiggyBank}
          tone={net < 0 ? "expense" : "income"}
          valueClassName={net < 0 ? "text-destructive" : undefined}
        />
        <StatCard
          label="Income"
          value={formatCents(report.income_cents, currency)}
          icon={TrendingUp}
          tone="income"
        />
        <StatCard
          label="Spending"
          value={formatCents(report.spending_cents, currency)}
          icon={TrendingDown}
          tone="expense"
        />
      </StatGrid>

      <ReportBudget year={report.year} month={report.month} />

      {rankings.length === 0 && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No spending in this month.
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-2 md:gap-8">
        {rankings.map(({ title, items }) => (
          <section key={title} className="min-w-0">
            <h3 className="mb-4 text-sm font-semibold">{title}</h3>
            <RankedBars items={items} total={total} currency={currency} />
          </section>
        ))}
      </div>
    </div>
  );
}

function ReportDialog({ year, month, onClose }) {
  const { currency } = useAppData();
  const { data, error } = useApiData(`/reports/${year}/${month}`);
  const report = data?.report;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="shrink-0 border-b border-border p-4 pr-12 sm:px-6">
          <DialogTitle className="text-xl font-semibold tracking-tight">
            {formatMonthYear(year, month)}
          </DialogTitle>
          <DialogDescription>
            {report
              ? `${plural(report.transaction_count, "transaction")}, transfers not counted as spending`
              : "Monthly report"}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 overflow-y-auto p-4 sm:p-6">
          {report ? (
            <Report report={report} currency={currency} />
          ) : (
            <LoadState error={error} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// One report per finished month. Figures include later edits.
export function ReportsTab() {
  const { data, error } = useApiData("/reports");
  const [open, setOpen] = useState(null);
  // Newest first, as the API sends them.
  const years = [...new Set(data?.reports.map((r) => r.report_year))];

  return (
    <SectionCard
      title="Monthly reports"
      description="A report is added when a month ends"
      contentClassName="space-y-6"
    >
      {!data ? (
        <LoadState error={error} />
      ) : data.reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No reports yet"
          description="The first one appears when a month with transactions ends."
        />
      ) : (
        years.map((year) => (
          <section key={year}>
            <h3 className="mb-3 text-sm font-semibold text-muted-foreground tabular-nums">
              {year}
            </h3>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {data.reports
                .filter((report) => report.report_year === year)
                .map((report) => (
                  <li key={report.report_month}>
                    <button
                      type="button"
                      aria-label={formatMonthYear(year, report.report_month)}
                      onClick={() => setOpen(report)}
                      className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left text-sm font-medium transition-colors outline-none hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="rounded-lg bg-muted p-2 text-muted-foreground">
                        <FileText className="size-4" aria-hidden="true" />
                      </span>
                      <span className="truncate">
                        {formatMonthName(year, report.report_month)}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))
      )}

      {open && (
        <ReportDialog
          year={open.report_year}
          month={open.report_month}
          onClose={() => setOpen(null)}
        />
      )}
    </SectionCard>
  );
}
