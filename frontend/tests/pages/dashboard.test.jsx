import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { openApp } from "../helpers/app";
import { transaction } from "../helpers/data";

test("the calendar shows recurring transactions still to come", async () => {
  const { user } = await openApp("/dashboard", {
    data: {
      recurring: {
        rules: [],
        upcoming: [
          transaction({ transaction_date: "2026-06-20", description: "Rent" }),
        ],
      },
    },
  });

  await user.click(
    await screen.findByRole("button", { name: /: 1 recurring coming up$/ }),
  );
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("Rent")).toBeTruthy();
  expect(dialog.textContent).toContain("Nothing added yet on this day.");
});
