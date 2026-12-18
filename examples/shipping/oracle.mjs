export function expected(input) {
  const charges = input.parcels.map(({ grams, volumeCm3 }) => {
    const afterFirst = Math.max(
      Math.floor((grams - 1) / 500),
      Math.floor((volumeCm3 - 1) / 2500)
    );
    switch (input.zone) {
      case "remote": return 850 + 175 * afterFirst;
      case "national": return 650 + 125 * afterFirst;
      case "local": return 425 + 85 * afterFirst;
    }
  });
  const total = charges.reduce((a, b) => a + b, 0);
  const fee = input.zone === "remote" ? 375 : 0;
  if (input.service === "standard") {
    const allowance = input.goodsCents < 10000 ? 0 : 900;
    return fee + Math.max(0, total - allowance);
  }
  return fee + Math.floor((5 * total + 2) / 4);
}
