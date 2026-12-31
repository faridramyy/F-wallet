export const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

// "1 budget", "2 budgets", "3 categories"
export const plural = (count, one, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;
