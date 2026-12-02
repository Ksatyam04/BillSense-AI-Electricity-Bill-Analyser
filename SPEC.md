# BillSense

The reviewed static demo compares two typed consumption scenarios and itemizes a separate bill from a synthetic file. Both workflows use the same fictional tariffs, progressive energy slabs and integer-paise calculation. Fuel is rounded to the nearest paise on energy charges. Duty is rounded to the nearest paise on energy, fixed charge and fuel combined.

## Synthetic bill file v1

Choose one UTF-8 `.txt` file between 1 and 256 bytes. The file must contain these three lines in order, with exact spelling and no extra fields or whitespace.

```text
BillSense synthetic bill v1
tariff=apartment
kwh=187
```

- The tariff ID is `household` or `apartment`.
- `kwh` is a decimal whole number from `0` to `5000`, without leading zeroes.
- LF and CRLF line endings, one optional final line ending, and an optional UTF-8 BOM are accepted.

The import displays the tariff, usage, priced energy slabs, fixed charge, fuel surcharge, duty and total. A rejected file shows an error and clears any previous import result. Imported values do not populate the typed comparison. No file contents are sent over the network or persisted by the application.

## Legacy source

The original Flask `POST /api/upload-pdf` route saved a temporary PDF and tried local text extraction with `pdfplumber`, with an optional Gemini fallback. The legacy app used a committed SQLite database. The static demo supports only the format above and runs independently of the Flask app and its integrations.
