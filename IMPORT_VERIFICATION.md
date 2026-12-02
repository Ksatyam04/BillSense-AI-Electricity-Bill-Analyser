# BillSense import verification

## Deployed demo

On 2026-12-02 UTC, the GitHub Pages deployment for `modernize/synthetic-demo` reported success at revision `2f61e443bcc2501577cfb024f2dca1277393c68e`. All six deployed files matched the Git blobs at that revision and the bytes from the local source revision `d7c54a3bc17b2151c62075596dee8451ef78b70a`. The browser loaded the exact public URL, downloaded and imported its sample, calculated a fresh bill, rejected invalid inputs and recovered on retry. [Live demo](https://ksatyam04.github.io/BillSense-AI-Electricity-Bill-Analyser/) · [GitHub deployment status](https://api.github.com/repos/Ksatyam04/BillSense-AI-Electricity-Bill-Analyser/deployments/8223787107/statuses)

The static site accepts only the exact three-line BillSense v1 UTF-8 `.txt` format (1–256 bytes). PDFs, scans, images, CSV and arbitrary text layouts are unsupported. The six-file asset check passed, and the observed browser traffic consisted of the same-origin static asset GETs and the sample download. File validation and billing run in the browser. The deployment requires no Flask, database, sign-in, PDF parser or inference API. The legacy Flask PDF route, `pdfplumber`, optional Gemini fallback and SQLite storage are outside this deployment.

## Observed workflow

The sample came from the demo's download link. The browser received actual synthetic files for the other cases through the file input. The fresh fixture used the required header, `tariff=apartment` and `kwh=215`. The out-of-range fixture changed only the kWh line to `kwh=5001`.

| Input | Browser result |
| --- | --- |
| Downloaded `sample.txt`, Apartment sample, 187 kWh | ₹1,149.04 |
| `apartment-215.txt`, Apartment sample, 215 kWh | ₹1,403.41 across six line items |
| `apartment-5001.txt` | “Use a whole kWh value from 0 to 5,000 without leading zeros.” The previous total and charge rows cleared. |
| Synthetic `.pdf` extension probe | “Choose a BillSense synthetic .txt file.” No imported total or charge rows. |
| Select the valid fixture again | ₹1,403.41. The typed comparison stayed at ₹1,226.26 versus ₹88.40, a difference of ₹1,137.86. |

The fresh fixture used 75 kWh at ₹3.20, 100 kWh at ₹6.10 and 40 kWh at ₹8.40. The energy charges were ₹240.00, ₹610.00 and ₹336.00. Adding the ₹115.00 fixed charge, ₹35.58 fuel surcharge and ₹66.83 duty reconciles to ₹1,403.41. All figures use the fictional Apartment sample tariff.

## Capture and reproduction

The unchanged local and deployed pages were exercised in Microsoft Edge 158.0.4370.45 with Playwright 1.65.1 at 1440×900, 1920×1080, 768×1024 and 390×844. The run checked keyboard focus and submit, hidden initial and rejected totals, absence of horizontal overflow, and the axe-core 4.10.3 scan, which returned zero violations in the populated state at each size. This was viewport testing in desktop Edge.

The two capture receipts identify the browser, UTC run times, source revision, served asset hashes, fixture hashes and screenshots. They are stored locally in the ignored `test-results/` directory.

- Local baseline receipt at `L02-local-2026-12-02T14-51-27-135Z/capture-receipt.json`
- Deployed capture receipt at `L02-deployed-2026-12-02T14-51-38-060Z/capture-receipt.json`

The deployed receipt also binds a 21.2-second silent 1440×900 `workflow.webm`. It played in Edge, and the playback frames showed the selected file, the itemized bill and the rejection. The recordings and screenshots are local review material. Owner review is pending.

Run `python -m scripts.project verify` for the seven unit tests and the static artifact check. With Edge and the existing `playwright-core` and `axe-core` installations available to Node, run the browser checks from the project root. Start the local HTTP server from [README.md](README.md#development) for the local run.

```powershell
node scripts/verify-import-browser.mjs local
node scripts/verify-import-browser.mjs deployed
```

Append `--capture` for private screenshots and receipts, plus the recording on the deployed run. Use the existing Playwright FFmpeg cache for video capture if it is outside the default browser cache.
