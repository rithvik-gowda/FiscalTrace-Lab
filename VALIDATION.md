# Validation record

This record covers the [public FiscalTrace Lab release](https://fiscaltrace-lab.rithvikgowda-contact.chatgpt.site). Checks ran on Windows with Python 3.13.9, Node.js 24.22.1, Playwright 1.62.1 and headless Google Chrome 159.0.8154.110.

| Check | Observed result | Meaning |
| --- | --- | --- |
| Saved data reconciliation | 63 amounts agreed with 84 comparison cells | The second extract contains FY2024 twice. Both comparisons are from the same issuer. |
| Accounting relationships | 18 of 18 passed | Pretax and after-tax income reconciled in all nine company-years. |
| Browser dataset | Matched the Python build | The shipped data file reproduced from the reviewed inputs. |
| Core test suite | 14 test methods passed | Includes generated cases and deliberate bad inputs. |
| Standalone HTML and local site | Passed at 390 px and 1,280 px respectively | The single-file download and extracted index work without a server. |
| Unpacked site ZIP over local HTTP | Passed at 320, 390, 800 and 1,280 px | Relative asset paths worked from a subdirectory. No horizontal document overflow in the checked states. |
| Public HTTPS | HTTP 200 in two fresh, signed-out Chrome contexts | Desktop at 1280 × 720 and emulated Pixel 7 at 412 × 839 handled examples, corrections, invalid precision, missing data, the method dialog and layout checks. |

Before publishing, all 63 filed values were matched again by original row label and fiscal year to the three [FY2025 10-Ks](evidence/SOURCES.md). The release was restricted to six static files. File names, embedded URLs, data and application code were checked for personal information, credentials and unexpected requests. The host adds a Cloudflare browser challenge script. The public hostname includes the account’s site handle.

## What was exercised

The [core suite](tests/test_verifier.py) runs the shipped JavaScript through Node. It uses separate comparison data and Python Decimal arithmetic for expected results.

- For all 63 reported values, 252 case executions cover millions and billions, both correct and shifted by one million at fixed precision.
- For all 33 derived rates, 198 case executions cover zero, two and six decimal places, both correct and one last-place increment higher.
- Additional tests cover malformed input, grouping, negative amounts, unavailable FY2022 data, invalid denominators, positive and negative ties and double rounding. Temporary files simulate corruption, duplicate keys and cases where both extracts agree on a broken accounting relationship.

The two grids comprise 225 expected matches and 225 deliberate mismatches. All produced the expected decisions. They reuse the same 63 facts. An early run revealed seven incorrectly labeled near misses in the test generator. Restoring three decimal places to billion-denominated fixtures preserved the intended million-dollar precision. A regression test distinguishes 20.72, 20.720 and 20.719 billion for Apple FY2025 income tax expense.

The [local browser suite](tests/browser.cjs) checks the initial result, displayed equations, source destinations, method dialog, sample buttons, corrections, stale-result clearing, validation and missing data. It simulates clipboard success and denial so the test cannot overwrite the user's clipboard. It checks for uncaught page errors and unexpected external requests. Source documents were accessed separately during preparation.

The [public browser suite](tests/public.cjs) checks the hosted version without signing in and compares its files with the local release, allowing the host's challenge script in the page. The [desktop](screenshots/desktop.png) and [mobile](screenshots/mobile.png) screenshots were captured from the updated live site. The desktop capture included a keyboard check for opening and dismissing the method dialog, returning focus to its button and tabbing to the company selector.

## Repeat the release check

Run the commands in [README.md](README.md), then from the project folder run the following with the optional browser dependencies available.

```sh
python -B package_demo.py
python -m zipfile -e dist/FiscalTrace-site.zip dist/check
node tests/browser.cjs dist/check dist/FiscalTrace.html
node tests/public.cjs https://fiscaltrace-lab.rithvikgowda-contact.chatgpt.site
```

### Delivered file fingerprints

| File | SHA-256 |
| --- | --- |
| FiscalTrace-site.zip | `4b4d76eeb225a4029e9eac2276b19f1cf002e8acb7ebd5c0c06b9bc89c77a29d` |
| FiscalTrace.html | `59b02c9c51f677c39a9be8351856338fd8d6d76edbd31a300c87f9a874361e19` |

These identify the delivered files. Different ZIP compression libraries can change the archive fingerprint without changing the content.

## What remains unverified

The checks do not measure real-world model accuracy or validate issuer accounting judgments. Coverage is limited to the saved consolidated data. The app has not been tested on a physical phone, in Safari or Firefox, or with a real system clipboard. No adoption, accessibility certification or time savings have been measured.
