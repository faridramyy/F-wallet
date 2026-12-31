import { useState } from "react";
import { ChevronRight, FileText } from "lucide-react";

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
import { useAppData } from "../providers/useAppData";
import { useApiData } from "../../hooks/useApiData";
import { formatCents, formatMonthYear } from "../../lib/formatters";

function Amounts({ title, items, currency }) {
  if (items.length === 0) return null;

  return (
    <section>
      <h3 className="mb-2 text-sm font-medium">{title}</h3>
      <dl className="space-y-1.5 text-sm">
        {items.map((item) => (
          <div key={item.name} className="flex justify-between gap-4">
            <dt className="min-w-0 truncate text-muted-foreground">
              {item.name}
            </dt>
            <dd className="shrink-0 tabular-nums">
              {formatCents(item.cents, currency)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ReportDialog({ year, month, onClose }) {
  const { currency } = useAppData();
  const { data, error } = useApiData(`/reports/${year}/${month}`);
  const report = data?.report;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{formatMonthYear(year, month)}</DialogTitle>
          <DialogDescription>
            {report
              ? `${report.transaction_count} ${report.transaction_count === 1 ? "transaction" : "transactions"}, transfers not counted as spending`
              : "Monthly report"}
          </DialogDescription>
        </DialogHeader>

        {report ? (
          <div className="space-y-5">
            <Amounts
              title="Totals"
              currency={currency}
              items={[
                { name: "Income", cents: report.income_cents },
                { name: "Spending", cents: report.spending_cents },
                { name: "Left over", cents: report.net_cents },
              ]}
            />
            <Amounts
              title="Spending by category"
              currency={currency}
              items={report.categories}
            />
            <Amounts
              title="Top merchants"
              currency={currency}
              items={report.merchants}
            />
          </div>
        ) : (
          <LoadState error={error} />
        )}
      </DialogContent>
    </Dialog>
  );
}

// One report per finished month. Figures include later edits.
export function ReportsTab() {
  const { data, error } = useApiData("/reports");
  const [open, setOpen] = useState(null);

  return (
    <SectionCard
      title="Monthly reports"
      description="A report is added when a month ends"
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
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          {data.reports.map((report) => (
            <li key={`${report.report_year}-${report.report_month}`}>
              <button
                type="button"
                onClick={() => setOpen(report)}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium outline-none hover:bg-muted/40 focus-visible:bg-muted"
              >
                {formatMonthYear(report.report_year, report.report_month)}
                <ChevronRight className="size-4 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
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
