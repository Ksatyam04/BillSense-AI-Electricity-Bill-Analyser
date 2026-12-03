# BillSense tariff simulator

BillSense calculates sample electricity bills with fictional tariffs and amounts in INR. Use the local PDF review to inspect extracted fields before calculating, or use the static tariff simulator to compare typed usage and import synthetic TXT or CSV files.

[Open the original dashboard](https://ksatyam04.github.io/BillSense-AI-Electricity-Bill-Analyser/original/) · [Compare usage and import a bill](https://ksatyam04.github.io/BillSense-AI-Electricity-Bill-Analyser/) · [Historical deployment verification](IMPORT_VERIFICATION.md)

The dashboard opens with a calculated 187 kWh example. Change the tariff or usage to recalculate, or follow **Import TXT or CSV** to itemize a synthetic sample file.

## Review a PDF locally

With Node 24 and the free Poppler `pdftotext` executable available on `PATH`, run `node review/server.mjs` and open `http://127.0.0.1:5510/`. Set `BILLSENSE_PDFTOTEXT` to the executable's full path if needed.

1. Download the synthetic PDF from the review page and choose it under **Bill document**.
2. Select **Extract fields**. Compare the selectable text shown in the preview with the editable tariff and usage fields.
3. Select **Confirm and calculate** to itemize the reviewed values. The downloaded sample is 187 kWh on the Apartment sample tariff and totals ₹1,149.04 before any corrections.

The review accepts one-page, text-based synthetic PDFs in the [specified template](SPEC.md#synthetic-pdf-review-v1), up to 128 KiB. Scans, PDFs that require a password and other bill layouts are unsupported. Use fictional data only. The browser sends the PDF to the loopback server, which pipes it to the local parser in memory. Calculation runs in the browser after confirmation. The review has no provider API, API key, database or upload storage. GitHub Pages serves the static simulator only.

## Try a static import

1. In the demo's import form, select **Download a sample file**. The same [synthetic fixture](docs/sample.txt) is included in this repository.
2. Choose the downloaded file and select **Calculate imported bill**.
3. Check that 187 kWh on the Apartment sample tariff totals ₹1,149.04. The result lists each energy slab, the fixed charge, the fuel surcharge and duty.

The checked-out simulator also accepts a UTF-8 `.csv` with the header `tariff,kwh` and one row such as `apartment,187`. See [SPEC.md](SPEC.md#synthetic-bill-file-v1) for the TXT and CSV contracts. Both formats are limited to 256 bytes and are read in the browser. Import results and typed comparisons are independent.

## Development

Run `python -m scripts.project verify` with Python, Node 24 and `pdftotext` to check tariff arithmetic, TXT and CSV validation, the six-file static artifact and the local HTTP extraction route. To serve the static simulator directly, use `python -m http.server 5500 --bind 127.0.0.1 --directory docs` and open `http://127.0.0.1:5500/`.

With Edge, `playwright-core` and `axe-core` available, run `node scripts/verify-review-browser.mjs` to reproduce the PDF correction and static import journeys at four viewport sizes. Append `--capture` for local screenshots in `test-results/`. Video capture also uses the Playwright FFmpeg installation when `PLAYWRIGHT_BROWSERS_PATH` is set.

`review/server.mjs` serves the review workspace and validates the loopback extraction request. `review/review.mjs` manages inspection, correction and confirmation. `docs/import.mjs` validates the static formats and `docs/bill.mjs` renders the static workflows. All calculations use the same integer-paise implementation in `docs/tariff.mjs`.
