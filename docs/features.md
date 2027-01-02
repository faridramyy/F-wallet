# Features

## Dashboard

One month at a time; the arrows go to other months. It shows totals, cash flow,
insights, spending pace, spending by category, accounts, the budget, what is
coming up and recent transactions.

The **calendar** shows each day's transactions. Recurring ones have a repeat
icon, and are faded while they are still to come. They are only shown there,
and do not count in any total before their date. Press a day to see all of it.
Paused rules, and rules on an archived account or category, are not shown.

## Transactions

- **History**: search and filter by account, category, type and dates.
- **Recurring**: transactions that repeat, from daily to yearly, until a date, a
  number of times, or forever. They are created some days ahead (Settings) and
  added to the account on their date. If the app was closed on that date, they
  are added when it opens. A rule can be paused, and one coming
  transaction skipped. The form shows the next dates before you save.
- **Reports**: one for every finished month, worked out when you open it. It
  compares spending with the budget of that month. Spending in a category
  without a limit counts toward its parent's limit.
- **Deleted**: put a transaction back, or delete it for good.

An expense can be refunded, in parts too, up to its amount. A refund lowers
spending; it is not income. A transfer moves money between two accounts, and is
neither income nor spending. When the two accounts have different currencies,
the form asks for the exchange rate and shows what arrives.

## Accounts

Checking, savings, credit card and cash. Press a card to see that account's
transactions. Drag the handle to change the order.

A credit card shows what you owe and how much of its limit is used. Net money
is what all accounts hold minus card debt. An account can be left out of it in
its form.

Archiving hides an account and keeps its history. Deleting it for good also
deletes its transactions, transfers and refunds, which changes the balance of
the other accounts involved.

## Categories & Budgets

The card at the top is the current budget: what is left, or how far over it is.
Without a budget for today it shows this month's spending.

Below it, each category shows its spending and limit. A parent category counts
its sub-categories too. The bar is green, then amber from 80% of the limit.
When it is over, the bright red part is what went over the limit. Press a
category to see its transactions of this month, sub-categories included. The
"…" menu edits or archives a category. Drag the handle to change the order.

A category can have a default account, which a new transaction then picks by
itself. Deleting a category for good keeps its transactions, without a category.

A budget has a start and an end date, and budgets may not overlap. With
"reset every month", its limits apply to each month from the start date instead
of the whole period. What is left does not carry over to the next month.

## Groceries

The **list** is what you still have to buy. Type a product to add it; a new one
is made on the spot. In the store, tick a product and enter its price: the
store and package of last time are already filled in, and the price goes into
the log. The price can also be skipped. Ticked products wait under "In the
cart" until you clear it, and ticking one by mistake is undone by pressing it
again; its price then stays in the log. Above the list you see which store has
the best price for most of it. The page opens on the list while there is
something to buy.

Record what a product costs in each store. Prices are compared per kilogram,
litre or item, so different package sizes can be compared. Sale prices are
compared separately from regular ones.

A store or product can be archived: it is hidden and gets no new prices, but
keeps its old ones. Deleting it for good deletes its prices too.

## Settings

Currency, timezone, date format, theme, which notifications to get, how many
days ahead recurring transactions are created, API tokens and the activity log.

The activity log says what was changed and when: which record, which of its
fields, and the API token if one was used. It never holds amounts or notes, and
can be cleared.

## Hiding amounts

The eye button at the top hides every amount as `$••••`, for when someone can
see your screen. This browser remembers it. Percentages, bars and charts stay,
and so do the amounts inside a form you open to edit.

## Notifications

The bell shows recurring payments coming up, categories at 80% of their budget
or more, Apple Pay payments that could not be recorded or used an unknown card,
and finished monthly reports. Each kind can be turned off in Settings. The X
dismisses one and "Clear all" dismisses all of them. A dismissed budget alert
comes back next month, or when the limit is passed. This browser remembers which
ones were dismissed.

A recurring transaction also has its own reminder switch. It only works while
"Recurring transaction reminders" is on in Settings.

## No connection

A message says "No internet connection" until the connection is back. Nothing
can be saved before that. A page that could not be downloaded says so in a
message and has a button to reload; the menu keeps working.

## Wrong addresses

An address the app does not have shows "Page not found", with a button to the
dashboard.
