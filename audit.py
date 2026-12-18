"""Reconcile two local extracts and reproduce the static browser dataset."""
import argparse
import csv
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
YEARS = ("2023", "2024", "2025")
METRICS = ("revenue", "cost", "operating", "other", "pretax", "tax", "net")
ISSUERS = ("AAPL", "MSFT", "GOOG")


def rows(folder, filename):
    index = {}
    with (folder / filename).open(encoding="utf-8", newline="") as source:
        reader = csv.DictReader(source)
        columns = (["statement_row", *YEARS] if filename == "statements.csv" else
                   ["10K_2023", "10K_2024", "release_2024", "release_2025"])
        if reader.fieldnames != ["issuer", "metric", *columns]:
            raise ValueError(f"{filename}: wrong headers")
        for row in reader:
            key = row["issuer"], row["metric"]
            if key in index or None in row or not all(row.values()):
                raise ValueError(f"{filename}: duplicate or malformed row {key}")
            index[key] = row
    expected = {(ticker, metric) for ticker in ISSUERS for metric in METRICS}
    if set(index) != expected:
        raise ValueError(f"{filename}: unexpected or missing keys {set(index) ^ expected}")
    return index


def reconcile(folder):
    data = json.loads((folder / "sources.json").read_text(encoding="utf-8"))
    if set(data) != set(ISSUERS):
        raise ValueError("Incorrect issuer list")
    main = rows(folder, "statements.csv")
    checks = rows(folder, "crosscheck.csv")
    for ticker, issuer in data.items():
        for key in ("url", "prior", "release", "table"):
            if not issuer[key].startswith(("https://www.sec.gov/Archives/edgar/data/",
                                           "https://www.microsoft.com/en-us/Investor/")):
                raise ValueError(f"Unexpected source for {ticker}")
        issuer["labels"] = {}
        issuer["facts"] = {}
        for year in YEARS:
            if date.fromisoformat(issuer["end"][year]).year != int(year):
                raise ValueError(f"Bad year end for {ticker} FY{year}")
            facts = issuer["facts"][year] = {}
            for metric in METRICS:
                row = main[ticker, metric]
                issuer["labels"][metric] = row["statement_row"]
                amount = facts[metric] = int(row[year])
                for key, other in checks[ticker, metric].items():
                    if key.endswith("_" + year) and amount != int(other):
                        raise ValueError(f"{ticker} {metric} FY{year}: {amount} vs {other} in {key}")
            if facts["operating"] + facts["other"] != facts["pretax"]:
                raise ValueError(f"{ticker} FY{year}: pretax bridge failed")
            if facts["pretax"] - facts["tax"] != facts["net"]:
                raise ValueError(f"{ticker} FY{year}: net income bridge failed")
    return data


def build(folder):
    return ("// Generated from evidence/ by audit.py --write\n"
            "globalThis.FILINGS = " + json.dumps(reconcile(folder), indent=2) + ";\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Regenerate site/data.js")
    args = parser.parse_args()
    payload = build(ROOT / "evidence")
    output = ROOT / "site" / "data.js"
    if args.write:
        output.write_bytes(payload.encode("utf-8"))
    if output.read_text(encoding="utf-8") != payload:
        raise SystemExit("site/data.js differs from evidence. Review before using --write.")
    print("Reconciled 63 annual amounts against 84 comparison cells. "
          "18 accounting checks passed. Browser data matches.")
