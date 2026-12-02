# BillSense tariff simulator

This public demo takes one implemented BillSense workflow, progressive electricity billing and usage comparison, and makes it accessible on GitHub Pages. It calculates rates in integer paise and shows energy by slab, fixed charges, fuel surcharge and duty.

Both tariffs are fictional. The simulation runs in the browser using typed kWh values. It requires no account, database, API key, bill upload or analytics service. The original Flask project remains on the default branch.

## Development

Run `node --test` on Node 24. Serve the `docs` directory over HTTP to run the browser demo. Adjust the two consumption values, compare the totals and review their component charges.
