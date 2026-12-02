# BillSense tariff simulator

BillSense calculates sample electricity bills in the browser. Use **Consumption** to compare two typed kWh values, or **Import a synthetic bill** to itemize one bill from a local file. Both tariffs are fictional and amounts are in INR.

[Open the deployed BillSense demo](https://ksatyam04.github.io/BillSense-AI-Electricity-Bill-Analyser/) · [Import verification and deployment record](IMPORT_VERIFICATION.md)

## Try the import

1. In the demo's import form, select **Download a sample file**. The same [synthetic fixture](docs/sample.txt) is included in this repository.
2. Choose the downloaded file and select **Calculate imported bill**.
3. Check that 187 kWh on the Apartment sample tariff totals ₹1,149.04. The result lists each energy slab, the fixed charge, the fuel surcharge and duty.

The import accepts the three-line UTF-8 `.txt` format in [SPEC.md](SPEC.md), up to 256 bytes. PDFs, scans, images, CSV files and other text layouts are unsupported. Use fictional data only. The browser reads the file locally without uploading or persisting its contents. Import results and typed comparisons are independent.

## Development

Run `python -m scripts.project verify` with Python and Node 24 for the tariff, import and static demo checks. Serve the `docs` directory over HTTP with `python -m http.server 5500 --bind 127.0.0.1 --directory docs` and open `http://127.0.0.1:5500/` for local browser verification.

`docs/import.mjs` validates the selected file and passes its tariff and kWh to `docs/tariff.mjs`, the same integer-paise calculator used by the typed comparison. `docs/bill.mjs` renders both workflows. GitHub Pages serves the six static files in `docs/`. The demo requires no Flask server, database, account, API key or external inference. The legacy Flask PDF route depended on `pdfplumber` and had an optional Gemini fallback. Its SQLite data and backend integrations are outside the deployed runtime.
