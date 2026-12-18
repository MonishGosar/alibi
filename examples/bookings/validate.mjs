function fields(row, names) {
  return row !== null && typeof row === 'object' && !Array.isArray(row)
    && Object.keys(row).length === names.length && names.every(name => Object.hasOwn(row, name));
}

function interval(row) {
  return typeof row.room === 'string' && row.room.length > 0
    && Number.isInteger(row.start) && Number.isInteger(row.end)
    && 0 <= row.start && row.start < row.end && row.end <= 1440;
}

export function valid(input) {
  if (!fields(input, ['request', 'bookings']) || !Array.isArray(input.bookings)) return false;
  if (!fields(input.request, ['room', 'start', 'end']) || !interval(input.request)) return false;
  for (const row of input.bookings) {
    if (!fields(row, ['room', 'start', 'end', 'cancelled'])) return false;
    if (!interval(row) || typeof row.cancelled !== 'boolean') return false;
  }
  return true;
}
