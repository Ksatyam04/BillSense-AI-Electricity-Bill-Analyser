# BillSense tariff simulator

BillSense calculates sample electricity bills in the browser. Use **Consumption** to compare two typed kWh values, or **Import a synthetic bill** to itemize one bill from a local file. Both tariffs are fictional and amounts are in INR.

## Try the import

1. Download the [synthetic sample](docs/sample.txt) from the import form.
2. Choose the downloaded file and select **Calculate imported bill**.
3. Check that 187 kWh on the Apartment sample tariff totals ₹1,149.04. The result lists each energy slab, the fixed charge, the fuel surcharge and duty.

The import accepts the three-line UTF-8 `.txt` format in [SPEC.md](SPEC.md), up to 256 bytes. PDF files, scans and other bill formats are unsupported. Use fictional data only. The browser reads the file locally without uploading or persisting its contents. Import results and typed comparisons are independent.

## Development

Run `python -m scripts.project verify` with Python and Node 24 for the tariff, import and static demo checks. Serve the `docs` directory over HTTP with `python -m http.server 5500 --bind 127.0.0.1 --directory docs` and open `http://127.0.0.1:5500/` for local browser verification.

`docs/import.mjs` validates the selected file and passes its tariff and kWh to `docs/tariff.mjs`, the same integer-paise calculator used by the typed comparison. `docs/bill.mjs` renders both workflows. The static demo requires no Flask server, database, account or external API. The legacy Flask PDF route and committed SQLite data are outside this demo's runtime. Local verification covers this checkout. Deployment verification follows the separate release task.
