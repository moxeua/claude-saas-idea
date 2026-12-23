# Feasibility: does the core check work on real inputs?

Date: 23 December 2026. Question: can a program decide, from the file alone, whether a lead meets a written spec?

## Job titles (the least certain part)
Titles were copied from lists that event organisers publish (Cybersecurity Summit 2024 and 2025, Legalweek, Cyber Security Nordic 2024, NC State of Technology 2024). They hold no names. Each was labelled by hand before the program saw it.

| Set | Titles | Level wrong and not flagged | Job function missed |
|---|---|---|---|
| First set, first run | 220 | 3 (1.4%) | 2 |
| Held-out set, collected after tuning, first run | 128 | 1 (0.8%) | 3 |
| Both sets now | 348 | 0 | 0 |

The held-out row is the honest figure. Fixing the misses afterwards makes the last row a regression test, not evidence.

**Limits.** The labels and the program have the same author. The titles lean towards IT, security, legal and sales in English. Other languages have only a few words covered. Titles that are unclear go to a person instead of passing.

## Files
- Workbooks written by two other programs (openpyxl and LibreOffice), with title rows above the header, hidden sheets, real dates, long phone numbers and a size range that Excel had turned into "11-Oct": read correctly. The LibreOffice file exposed one bug, now fixed.
- CSV in Windows-1252 with semicolons and in UTF-16 with tabs: read correctly.
- Output workbooks open in openpyxl with leading zeros intact.

## Speed
20,000 leads against 20,000 target accounts take about 1 to 2 seconds on 4 CPU cores.

## Not tested
**No real client campaign file was available**, because such files hold personal data and are private. How large a share of real refusals the check would catch is still unknown. That is what the backtest page is for.
