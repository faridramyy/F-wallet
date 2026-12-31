# Frontend

React 19 with Vite, Tailwind CSS 4 and React Router. Buttons, dialogs and menus
are in `components/ui`; some are built on Base UI.

## Pages

| Address         | File                         |
| --------------- | ---------------------------- |
| `/dashboard`    | `pages/DashboardPage.jsx`    |
| `/transactions` | `pages/TransactionsPage.jsx` |
| `/accounts`     | `pages/AccountsPage.jsx`     |
| `/categories`   | `pages/CategoryPage.jsx`     |
| `/groceries`    | `pages/GroceriesPage.jsx`    |
| `/settings`     | `pages/SettingsPage.jsx`     |
| anything else   | `pages/NotFoundPage.jsx`     |

`/transactions?account=<id>` opens the list filtered to one account. That is
where a card on the Accounts page leads.

The menu is defined in `lib/navigation.js`, the addresses in `App.jsx`. A new
page needs both: an address that is not in the menu shows `NotFoundPage`, which
has no menu or header and does not wait for the data.

## Data

`AppDataProvider` loads everything once when the app opens: `GET /bootstrap`,
and about two years of transactions. Older ones come with "Load more".

Pages do not load data themselves. They read it with `useAppData()`, and after
a change they update that shared copy, so all pages stay the same without
loading again. Data only one tab needs (reports, deleted transactions, the
activity log) is loaded by that tab with `useApiData`.

`api` in `lib/api.js` sends the requests and turns an error answer into an `Error` with
its message, which the page shows as a toast.

## Shared behaviour

| Use                                  | For                                                                        |
| ------------------------------------ | -------------------------------------------------------------------------- |
| `useFormDialog` with `FormDialog`    | A form in a dialog: fields, checks, saving, unsaved changes                |
| `useAction`                          | Anything that asks first, calls the API and shows a toast                  |
| `useRecordActions`                   | Save, archive, restore and delete (accounts, categories, products, stores) |
| `useGroceryActions`                  | Every change to the grocery data                                           |
| `useSaveOrder` with `SortableList`   | Dragging to reorder                                                        |
| `useApiData`                         | Data only one tab needs                                                    |
| `components/common`, `components/ui` | Look here before writing a new part                                        |

Render a form dialog only while it is open, so it always starts fresh.

## Where to look

| To change                               | Look in                                    |
| --------------------------------------- | ------------------------------------------ |
| Totals, charts, which budget is current | `lib/analytics.js`, `lib/budget-period.js` |
| Account balances and card debt          | `lib/accounts.js`                          |
| Hiding amounts (the eye button)         | `lib/privacy.js`                           |
| Comparing grocery prices                | `lib/groceries.js`                         |
| How much history is loaded              | `lib/analytics.js`, `lib/transactions.js`  |
| What a form accepts                     | `shared/validation.js`                     |
| Categories inside categories            | `lib/categories.js`                        |
| Coming recurring transactions           | `lib/recurring.js`, `shared/schedule.js`   |
| Filters on the transactions page        | `lib/transaction-filters.js`               |
| How money, dates and titles are written | `lib/formatters.js`, `lib/text.js`         |
| Days and months as text (`2026-11-22`)  | `lib/date-keys.js`                         |
| Colors, light and dark theme            | `index.css`                                |
| Icon and color of each transaction type | `lib/transaction-kinds.js`                 |
| Dragging to reorder                     | `components/common/SortableList.jsx`       |

"Today" is the date in the timezone from Settings, not the computer's. Use
`userNow()` or `todayKey()`, never `new Date()`, to get it.
