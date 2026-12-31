import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

import { ThemePicker } from "@/components/settings/ThemePicker";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TabBar } from "@/components/ui/tab-bar";
import { choose } from "../helpers/app";

test("a dropdown shows the label and returns the value", async () => {
  const onValueChange = vi.fn();
  render(
    <Select
      aria-label="Account"
      value="a"
      onValueChange={onValueChange}
      options={[
        { value: "", label: "None" },
        { section: "Cards", options: [{ value: "a", label: "Visa" }] },
      ]}
    />,
  );
  expect(screen.getByRole("combobox").textContent).toContain("Visa");

  await choose(userEvent.setup(), "Account", "None");
  expect(onValueChange).toHaveBeenCalledWith("");
});

test("a switch reports the new state", async () => {
  const onCheckedChange = vi.fn();
  render(
    <Switch aria-label="Alerts" checked onCheckedChange={onCheckedChange} />,
  );

  await userEvent.click(screen.getByRole("switch", { name: "Alerts" }));
  expect(onCheckedChange).toHaveBeenCalledWith(false);
});

test("tabs mark the open one", async () => {
  const onValueChange = vi.fn();
  render(
    <TabBar
      value="a"
      onValueChange={onValueChange}
      items={[
        { value: "a", label: "First" },
        { value: "b", label: "Second" },
      ]}
    />,
  );
  expect(screen.getByRole("tab", { selected: true }).textContent).toContain(
    "First",
  );

  await userEvent.click(screen.getByRole("tab", { name: "Second" }));
  expect(onValueChange).toHaveBeenCalledWith("b");
});

test("arrow keys move through the themes and wrap around", async () => {
  const onChange = vi.fn();
  render(<ThemePicker value="system" onChange={onChange} />);

  screen.getByRole("radio", { name: "System" }).focus();
  await userEvent.keyboard("{ArrowRight}");
  expect(onChange).toHaveBeenLastCalledWith("light");
  await userEvent.keyboard("{ArrowLeft}");
  expect(onChange).toHaveBeenLastCalledWith("dark");
});
