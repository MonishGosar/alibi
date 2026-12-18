# Appointment availability

`solve({ request, bookings })` returns `true` if the requested room is available for the entire appointment, and `false` otherwise.

The request has a nonempty, case-sensitive string `room` and integer `start` and `end` times in minutes from midnight on the same day. Every booking has these fields plus a boolean `cancelled`. Use exactly the fields shown. Times satisfy `0 <= start < end <= 1440`.

Only active bookings for the requested room block time. Each interval includes its start and excludes its end, so adjacent appointments are allowed. Any shared minute blocks the request, including when either interval fully contains the other. Bookings may arrive in any order.
