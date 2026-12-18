# Statement register

The financial amounts come from annual consolidated income statements in the linked filings. All values in the CSV files are integer USD millions. The comparison documents were read separately from the primary statements. The same issuer prepared both sets of disclosures.

| Issuer | Primary source and SEC-rendered table | Check FY2023 and FY2024 | Check FY2024 and FY2025 |
| --- | --- | --- | --- |
| Apple | [FY2025 10-K, p. 29](https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/aapl-20250927.htm) · [SEC table](https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/R3.htm) | [FY2024 10-K](https://www.sec.gov/Archives/edgar/data/320193/000032019324000123/aapl-20240928.htm) | [FY2025 earnings release](https://www.sec.gov/Archives/edgar/data/320193/000032019325000077/a8-kex991q4202509272025.htm) |
| Microsoft | [FY2025 10-K, p. 50](https://www.sec.gov/Archives/edgar/data/789019/000095017025100235/msft-20250630.htm) · [SEC table](https://www.sec.gov/Archives/edgar/data/789019/000095017025100235/R2.htm) | [FY2024 10-K](https://www.sec.gov/Archives/edgar/data/789019/000095017024087843/msft-20240630.htm) | [FY2025 earnings release](https://www.microsoft.com/en-us/Investor/earnings/FY-2025-Q4/press-release-webcast) |
| Alphabet | [FY2025 10-K, p. 49](https://www.sec.gov/Archives/edgar/data/1652044/000165204426000018/goog-20251231.htm) · [SEC table](https://www.sec.gov/Archives/edgar/data/1652044/000165204426000018/R5.htm) | [FY2024 10-K](https://www.sec.gov/Archives/edgar/data/1652044/000165204425000014/goog-20241231.htm) | [FY2025 earnings release](https://www.sec.gov/Archives/edgar/data/1652044/000165204426000012/googexhibit991q42025.htm) |

## Repeat a source check

1. Open [statements.csv](statements.csv). Pick an issuer and metric. Find the exact label in the printed 10-K statement using the page above. SEC-rendered tables sometimes shorten labels, for example “Net sales” for “Total net sales.” Use the consolidated total and check the units.
2. Confirm the column dates against [sources.json](sources.json). Apple and Microsoft print the latest year first. Alphabet’s FY2025 10-K prints FY2023 first. Its SEC-rendered table reverses this order. Match on **year**, never column position alone.
3. Inspect the FY2024 10-K and the full-year columns in the FY2025 release. For Apple use twelve months, for Microsoft use year ended and for Alphabet use year ended. Exclude three-month columns, per-share data, segment results and adjusted measures. Use the GAAP statement even if another table adjusts for a tax item. Microsoft’s release calls the negative other-income line “Other expense, net.”
4. Compare [crosscheck.csv](crosscheck.csv). Parentheses mean negative amounts. For example, Microsoft FY2025 other expense is −4,901. Operating income 128,528 less 4,901 equals pretax income 123,627. Subtract 21,795 in taxes to reach net income of 101,832.
5. If values disagree, stop and examine dates, units, reclassifications and possible restatements before editing either file. Preserve the source versions and document the decision. Avoid changing a comparison simply to make a test pass.

## Extraction choices and limits

During preparation, the annual columns were selected from the financial statement text in the nine linked primary and comparison documents. Row boundaries and the mapping to the seven metric keys were selected explicitly. The selected numbers were normalized into ascending years, removing separators and preserving expense signs. The SEC-rendered links provide a convenient alternate view of the same filings.

The main file contains 21 rows with three amounts each. The comparison file contains 21 rows with four amounts each because FY2024 occurs in both comparison documents. This yields 63 distinct amounts and 84 comparisons. The two files are curated snapshots. No download or generic filing parser runs during a check. A shared misclassification or a later correction can go undetected.

The [Apple FY2025 10-K](https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/aapl-20250927.htm) describes the 53-week FY2023 in its fiscal calendar discussion. That difference may affect growth comparisons. Microsoft’s fiscal year closes in June, Apple’s on the last Saturday in September and Alphabet’s in December. The app uses each company’s reported results without annualizing or normalizing them.
