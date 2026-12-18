// Mark occupied minutes directly so endpoint handling is independent of the overlap formula.
export function expected(input) {
  const occupied = new Uint8Array(1440);
  for (const entry of input.bookings) {
    if (entry.cancelled || entry.room !== input.request.room) continue;
    occupied.fill(1, entry.start, entry.end);
  }
  return !occupied.subarray(input.request.start, input.request.end).includes(1);
}
