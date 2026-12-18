# Parcel shipping quote

Return the total shipping fee as an integer in cents. Input is a JSON object with exactly four fields.

- `zone` is `local`, `national` or `remote`.
- `service` is `standard` or `express`.
- `goodsCents` is the merchandise value, an integer from 0 to 1,000,000 inclusive.
- `parcels` contains 1 to 8 objects. Each has exactly two integer fields, `grams` from 1 to 30,000 and `volumeCm3` from 1 to 150,000, inclusive.

For each parcel use the greater of actual mass and dimensional mass (volume in cubic centimetres divided by 5, in grams). Round up to whole 500 g blocks separately for each parcel.

| Zone | First block per parcel | Each additional block |
| --- | ---: | ---: |
| local | 425 | 85 |
| national | 650 | 125 |
| remote | 850 | 175 |

Sum parcel charges. For express, add 25% of the sum, rounded to the nearest cent with halves rounded up. For standard orders worth at least 10,000 cents, deduct up to 900 cents from the sum once, limited to the sum itself. Finally add 375 cents per remote shipment for either service.
