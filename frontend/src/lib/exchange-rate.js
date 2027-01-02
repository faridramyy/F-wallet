// Cents in one currency turned into another with a typed rate ("1.3654"),
// rounded to the nearest cent. BigInt, because decimals lose cents. Returns
// null when the rate is not a number above zero, or the result is too big.
export function convertCents(cents, rate) {
  const text = String(rate).trim();

  if (!/^\d+(\.\d*)?$/.test(text)) return null;

  const [whole, fraction = ""] = text.split(".");
  const units = BigInt(whole + fraction);
  const scale = 10n ** BigInt(fraction.length);

  if (units === 0n) return null;

  const converted = (BigInt(cents) * units * 2n + scale) / (scale * 2n);

  return converted > BigInt(Number.MAX_SAFE_INTEGER) ? null : Number(converted);
}

// The shortest rate that turns `sentCents` into exactly `receivedCents`. Only
// the two amounts are saved, so editing a transfer finds its rate again.
export function rateBetween(sentCents, receivedCents) {
  let rate;

  for (let digits = 0; digits <= 20; digits += 1) {
    rate = (receivedCents / sentCents).toFixed(digits);
    if (convertCents(sentCents, rate) === receivedCents) break;
  }

  return rate;
}
