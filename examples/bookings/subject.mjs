export function solve(input) {
  const { request, bookings } = input;
  return !bookings.some(booking => {
    const sameRoom = booking.room === request.room;
    const active = !booking.cancelled;
    const overlaps = booking.start < request.end && request.start < booking.end;
    return sameRoom && active && overlaps;
  });
}
