import { useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "cn";

import { Input } from "../ui/input";
import { productLabel } from "../../lib/groceries";

const MAX_SUGGESTIONS = 5;

// Type a product to put it on the list. Enter takes the first suggestion, and
// the cursor stays in the field for the next one.
//   products: active ones that are not waiting on the list already
//   onAdd(product), onCreate(name): a product that does not exist yet
export function AddToList({ products, onAdd, onCreate }) {
  const [text, setText] = useState("");
  const name = text.trim();
  const query = name.toLowerCase();

  const matches = query
    ? products
        .filter((p) => productLabel(p).toLowerCase().includes(query))
        // Names that start with the text first: "milk" before "oat milk".
        .sort(
          (a, b) =>
            b.product_name.toLowerCase().startsWith(query) -
            a.product_name.toLowerCase().startsWith(query),
        )
        .slice(0, MAX_SUGGESTIONS)
    : [];

  const choices = matches.map((product) => ({
    key: product.product_id,
    label: productLabel(product),
    pick: () => onAdd(product),
  }));

  if (name && !matches.some((p) => p.product_name.toLowerCase() === query)) {
    choices.push({
      key: "new",
      label: `New product "${name}"`,
      pick: () => onCreate(name),
    });
  }

  const choose = (choice) => {
    choice.pick();
    setText("");
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (choices.length > 0) choose(choices[0]);
      }}
      className="rounded-xl border border-border bg-card p-2 text-card-foreground"
    >
      <div className="relative">
        <Plus className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Add a product, e.g. milk"
          aria-label="Add a product to the list"
          autoComplete="off"
          enterKeyHint="done"
          className="pl-8"
        />
      </div>

      {choices.length > 0 && (
        <ul className="mt-2 animate-in space-y-0.5 duration-150 fade-in-0">
          {choices.map((choice, index) => (
            <li key={choice.key}>
              <button
                type="button"
                // Keeps the cursor, and the phone's keyboard, in the field.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(choice)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:py-2.5",
                  index === 0 && "bg-accent/60",
                )}
              >
                <Plus className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{choice.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
