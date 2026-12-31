import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { AccountDialog } from "@/components/accounts/AccountDialog";
import { choose, renderInApp } from "../helpers/app";
import { visa } from "../helpers/data";

const open = (props = {}) => {
  const onSave = vi.fn(async () => {});
  const onClose = vi.fn();
  const user = renderInApp(
    <AccountDialog open onSave={onSave} onClose={onClose} {...props} />,
  );
  return { user, onSave, onClose };
};

test("sends amounts in cents and closes", async () => {
  const { user, onSave, onClose } = open();

  await user.type(screen.getByLabelText("Account name"), "Savings");
  await user.clear(screen.getByLabelText("Opening balance"));
  await user.type(screen.getByLabelText("Opening balance"), "-12.50");
  await user.click(screen.getByRole("button", { name: "Create account" }));

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(onSave.mock.calls[0][0]).toMatchObject({
    account_name: "Savings",
    account_type: "checking",
    opening_balance_cents: -1250,
    credit_limit_cents: null,
  });
});

test("card details appear for credit cards and are dropped otherwise", async () => {
  const { user, onSave } = open({ account: visa });
  expect(screen.getByLabelText("Last four digits").value).toBe("1234");

  await choose(user, "Account type", "Cash");
  expect(screen.queryByLabelText("Last four digits")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() => expect(onSave).toHaveBeenCalled());
  expect(onSave.mock.calls[0][0]).toMatchObject({
    account_type: "cash",
    card_last_four: null,
    credit_limit_cents: null,
  });
});

test("a failed save shows why and keeps the form", async () => {
  const { user, onClose } = open({
    onSave: async () => {
      throw new Error("An account with this name already exists.");
    },
  });

  await user.type(screen.getByLabelText("Account name"), "Visa");
  await user.click(screen.getByRole("button", { name: "Create account" }));

  expect(await screen.findByText(/already exists/)).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Account name").value).toBe("Visa");
});

test("asks before typed changes are thrown away", async () => {
  const { user, onClose } = open();

  await user.type(screen.getByLabelText("Account name"), "X");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await user.click(await screen.findByRole("button", { name: "Keep editing" }));
  expect(onClose).not.toHaveBeenCalled();

  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await user.click(
    await screen.findByRole("button", { name: "Discard changes" }),
  );
  await waitFor(() => expect(onClose).toHaveBeenCalled());
});
