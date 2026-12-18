export function valid(input) {
  const record = (value, keys) =>
    value !== null && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every(key => Object.prototype.hasOwnProperty.call(value, key));
  const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  return record(input, ["zone", "service", "goodsCents", "parcels"]) &&
    ["local", "national", "remote"].includes(input.zone) &&
    ["standard", "express"].includes(input.service) &&
    integer(input.goodsCents, 0, 1000000) &&
    Array.isArray(input.parcels) && integer(input.parcels.length, 1, 8) &&
    Array.from(input.parcels).every(p =>
      record(p, ["grams", "volumeCm3"]) &&
      integer(p.grams, 1, 30000) && integer(p.volumeCm3, 1, 150000));
}
