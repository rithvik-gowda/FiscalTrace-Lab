# FiscalTrace Lab

Does a reported operating margin agree with the annual filing? FiscalTrace Lab checks one structured financial claim at a time. It shows the source rows, substitutes the amounts into the formula and links to the original SEC statement.

**[Open the live demo](https://fiscaltrace-lab.rithvikgowda-contact.chatgpt.site)** · [Source register](evidence/SOURCES.md) · [Test results](VALIDATION.md)

![Desktop verification of Apple’s FY2025 operating margin with the calculation and two SEC filing rows](screenshots/desktop.png)

**Coverage** · Apple, Microsoft and Alphabet · FY2023–2025 · 63 filed amounts · 33 derived rates

Open [the mobile example](screenshots/mobile.png) to see a Microsoft revenue claim flagged for a unit mismatch. For offline use, open `site/index.html` in a recent browser, keeping the six files in `site/` together. No installation, login or API key is required. Once the app is loaded, only the external source links need internet access.

The app checks structured inputs with deterministic formulas. AI assisted development. No model runs during verification or reads the claim.

## Try it in a minute

1. The opening claim says Apple’s FY2025 operating margin was **31.97%**. Click **SEC statement**. On the [statement](https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/R3.htm), find operating income of 133,050 and net sales of 416,161 in the September 27, 2025 column. Both are USD millions. Divide the first by the second and multiply by 100. The result rounds to 31.97%.
2. Pick **Wrong unit**. The [Microsoft statement](https://www.sec.gov/Archives/edgar/data/789019/000095017025100235/R2.htm) shows FY2025 revenue of $281,724 million. The example claims $281.724 million. Change the unit to **Billions** and check again. The value now matches exactly.
3. Pick **Wrong year**. The amount belongs to Apple FY2024. Change the year to 2024, verify and use **Copy result** to retain the calculation and links.
4. Pick **Growth**. Check both revenue columns in the [Alphabet statement](https://www.sec.gov/Archives/edgar/data/1652044/000165204426000018/R5.htm). Select FY2023 and run the check again. The tool withholds a decision because FY2022 is outside the dataset.

## Coverage and formulas

This release uses the three comparative years in each issuer’s FY2025 10-K. It is a fixed historical sample. Fiscal years end in September for Apple, June for Microsoft and December for Alphabet. These are consolidated figures. Different year-ends make same-year comparisons imperfect.

| Reported amounts in USD millions | Calculations from those amounts |
| --- | --- |
| Revenue, cost of revenue, operating income, net other income or expense, pretax income, income tax provision and net income | Gross margin, operating margin, net margin and annual revenue growth |

There are **63 reported amounts** from seven rows × three issuers × three fiscal years. **33 additional rates** can be calculated from them, comprising 27 margins and six growth rates. Calculated rates do not add new filing facts.

| Metric | Formula |
| --- | --- |
| Gross margin | (Revenue − cost of revenue) ÷ revenue × 100 |
| Operating margin | Operating income ÷ revenue × 100 |
| Net margin | Net income ÷ revenue × 100 |
| Annual revenue growth | (Current revenue − prior revenue) ÷ prior revenue × 100 |

The app uses reported fiscal periods. Apple FY2023 contained 53 weeks and FY2024 and FY2025 each had 52. Growth is unadjusted. A company may label a dollar subtotal “Gross margin.” The app’s gross margin is a percentage.

## How to interpret a decision

Enter a signed number such as `-321`, `1,250` or `31.97`. Use a decimal point and up to six decimal places. Choose the unit separately. A percentage is entered as 31.97 for 31.97%. USD billions equal USD millions divided by 1,000.

- **Exact match** means the number equals the amount or fraction implied by the stored figures. The filings themselves report to the nearest displayed unit.
- **Matches after rounding** means the exact fraction rounds to the precision typed. Trailing zeros matter. Apple’s operating margin passes at `32` percent and fails at `32.00` percent. A coarse claim can hide a meaningful discrepancy.
- **Doesn’t match** means the amounts differ at that precision. For dollar claims the app checks for an exact hit in the other unit or another covered year. That suggests a possible cause. The reviewer decides what happened.
- **Insufficient data** means the comparison year is missing or a denominator is unsuitable. Invalid input is rejected separately.

The engine stores decimal claims as scaled integers and computes ratios with JavaScript BigInt. It rounds once for comparison, with halfway cases going away from zero. The reference display rounds separately to at most six decimal places. A rounded display never becomes a calculation input.

## How evidence reaches the screen

1. [statements.csv](evidence/statements.csv) records selected annual statement rows. [crosscheck.csv](evidence/crosscheck.csv) records corresponding amounts from FY2024 filings and FY2025 releases. [sources.json](evidence/sources.json) maps each issuer to its page, dates, filing and statement links.
2. [audit.py](audit.py) checks row keys, signs and values against the second extract, then reconciles operating income plus net other income to pretax income, and pretax income less tax to net income. It compares the resulting dataset with [data.js](site/data.js).
3. [verify.js](site/verify.js) selects the required amounts and evaluates the claim. [app.js](site/app.js) displays the decision, dates, source rows and receipt. Editing a field clears the previous verdict. If browser clipboard access is unavailable, the receipt can be selected manually.
4. The checker processes the entered claim locally. It has no live EDGAR fetch, model call, database, saved history or analytics integration. The hosting provider handles page requests and may run browser security checks. External links go to the named publisher.

## Reproduce the checks

Use Python 3.10+ and a recent Node.js release. Tested versions are in [VALIDATION.md](VALIDATION.md). From this directory run the following commands. On Windows, `py` can replace `python`.

```sh
python -B audit.py
python -B -m unittest discover -s tests -v
```

The core checks use the standard libraries only. Python invokes Node on the same JavaScript verifier the browser uses. Tests compare that output with separately computed Python Decimal results. The checks run offline on saved extracts. To recheck against live documents, follow the [source register](evidence/SOURCES.md).

The expected result is 63 reconciled amounts, 18 accounting checks and 14 passing test methods. Two test grids cover 225 matching cases and 225 deliberate mismatches. These are controlled variations on the same data. They do not estimate error rates in naturally occurring claims.

After reviewing changes to the evidence, run `python -B audit.py --write` to regenerate the browser data, then rerun both commands.

### Browser regression tests

Install Google Chrome first. In a disposable checkout, install the optional Playwright dependency and run the local tests. The suite starts and closes a temporary loopback server.

```sh
npm install --no-save --no-package-lock playwright@1.62.1
node tests/browser.cjs
```

## Package and verify a release

Run `python -B package_demo.py` to produce `dist/FiscalTrace.html` and `dist/FiscalTrace-site.zip`. The ZIP contains only the six static assets with index.html at the root. Either the ZIP or the site folder can be used for a static host. Packaging performs no upload.

The [public release](https://fiscaltrace-lab.rithvikgowda-contact.chatgpt.site) is hosted through ChatGPT Sites. To repeat the checks against the live deployment with Chrome and Playwright installed, run the following command. It uses fresh browser contexts and requires internet access.

```sh
node tests/public.cjs https://fiscaltrace-lab.rithvikgowda-contact.chatgpt.site
```

## Limitations and provenance

This release covers a fixed historical sample. It does not extract free text, evaluate a model’s accuracy, enforce approvals, monitor updated filings or provide investment advice. A human must verify that the claim uses the right company, accounting basis, fiscal period and context. AI assistance was used for research, coding, testing and documentation.
