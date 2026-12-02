# BillSense

The static demo compares two typed consumption scenarios and itemizes a separate bill from a synthetic file. The local document workspace lets the user review and correct extracted PDF values before calculation. All workflows use the same fictional tariffs, progressive energy slabs and integer-paise calculation. Fuel is rounded to the nearest paise on energy charges. Duty is rounded to the nearest paise on energy, fixed charge and fuel combined.

## Synthetic bill file v1

Choose one UTF-8 `.txt` or `.csv` file between 1 and 256 bytes. A TXT file must contain these three lines in order, with exact spelling and no extra fields or whitespace.

```text
BillSense synthetic bill v1
tariff=apartment
kwh=187
```

A CSV file uses the exact header `tariff,kwh` with one unquoted record and no extra columns.

```csv
tariff,kwh
apartment,187
```

- The tariff ID is `household` or `apartment`.
- `kwh` is a decimal whole number from `0` to `5000`, without leading zeroes.
- LF and CRLF line endings, one optional final line ending, and an optional UTF-8 BOM are accepted.

The import displays the tariff, usage, priced energy slabs, fixed charge, fuel surcharge, duty and total. A rejected file shows an error and clears any previous import result. Imported values do not populate the typed comparison. No file contents are sent over the network or persisted by the application.

## Synthetic PDF review v1

Use the local workspace with one text-based `.pdf` of 1 byte to 128 KiB that can be read without a password. The sample download contains these three lines of selectable text. Poppler text extraction can normalize spaces and line endings. The extracted lines must match the template in order.

```text
BillSense synthetic electricity bill v1
Tariff: apartment
Consumption: 187 kWh
```

The tariff token is 1 to 24 ASCII letters, digits or hyphens, starting with a letter. The extracted usage contains 1 to 6 digits and optionally a decimal point with 1 to 3 digits. This allows misprinted values to appear in review. Confirmation requires `household` or `apartment` and whole usage from 0 to 5,000 kWh. An unrecognized tariff leaves the selection empty. An out-of-range or fractional usage must be corrected. The preview continues to show the extracted source after corrections. Changing the PDF or editing the review fields invalidates any previous total.

The server listens on `127.0.0.1:5510`. `POST /extract` accepts raw `application/pdf` with a `Content-Length` within the file limit. A `200` response returns JSON with string fields `text`, `tariff` and `usage`. It returns `415` for unsupported content type or PDF signature, `413` for size violations, `422` for unreadable or unsupported PDFs and `503` for an unavailable local parser. Poppler reads at most the first two pages to detect multi-page files, with an eight-second timeout and a 16 KiB output buffer limit. The request and extraction run in memory, and responses use `Cache-Control: no-store`. The browser calculates only after an explicit user action. Scans, image-only pages and arbitrary utility PDFs require a different extraction path.

## Legacy source

The original Flask `POST /api/upload-pdf` route in `app.py` at `6013a57` saved a temporary file, tried `pdfplumber` and could call Gemini for low-scoring extraction when given an API key. Its heuristic included meter readings as a fallback for consumption. The reviewed runtime requires an explicit `Consumption` line in kWh and keeps the source visible for confirmation. The legacy Flask code was inspected as tracked source. The local workspace uses neither the legacy application nor its committed SQLite data.
