export function solve(input) {
  const rates = {
    local: [425, 85],
    national: [650, 125],
    remote: [850, 175]
  };
  const [first, extra] = rates[input.zone];
  let freight = 0;
  for (const parcel of input.parcels) {
    const mass = Math.max(parcel.grams, parcel.volumeCm3 / 5);
    const blocks = Math.ceil(mass / 500);
    freight += first + (blocks - 1) * extra;
  }
  if (input.service === "express") {
    freight += Math.round(freight / 4);
  } else if (input.goodsCents >= 10000) {
    freight -= Math.min(900, freight);
  }
  const handling = input.zone === "remote" ? 375 : 0;
  return freight + handling;
}
