export const toCents = (value) => Math.round(Number(value) * 100);

export function formatKSh(cents) {
  const whole = cents % 100 === 0;
  return `KSh ${(cents / 100).toLocaleString("en-KE", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export const lineUnitCents = (line) =>
  line.unitCents + line.options.reduce((sum, o) => sum + o.extraCents, 0);

export const lineTotalCents = (line) => lineUnitCents(line) * line.quantity;