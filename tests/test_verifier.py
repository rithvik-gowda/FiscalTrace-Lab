"""Run the shipped JS verifier from Python. Derive expectations from the other extracts."""
import csv
import json
import shutil
import subprocess
import tempfile
import unittest
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

import audit

EVIDENCE = audit.ROOT / "evidence"
DRIVER = """
require('./site/data.js');
require('./site/verify.js');
const cases = JSON.parse(require('node:fs').readFileSync(0,'utf8'));
const results = cases.map(({input, changes}) => {
  const db = structuredClone(FILINGS);
  Object.assign(db.AAPL.facts['2025'], changes);
  try {return FiscalTrace.verify(input, db)}
  catch (e) {return {error:e.message}}
});
process.stdout.write(JSON.stringify(results));
"""


def case(metric="revenue", value="416161", unit="M", ticker="AAPL", year="2025", **changes):
    return dict(input=dict(metric=metric, value=value, unit=unit, ticker=ticker, year=year),
                changes=changes)


def run(cases):
    process = subprocess.run(["node", "-e", DRIVER], cwd=audit.ROOT, input=json.dumps(cases),
                             text=True, capture_output=True, encoding="utf-8", check=True)
    return json.loads(process.stdout)


def comparison_data():
    facts = {}
    with (EVIDENCE / "crosscheck.csv").open(encoding="utf8") as stream:
        for r in csv.DictReader(stream):
            for year, column in [("2023", "10K_2023"), ("2024", "10K_2024"),
                                 ("2025", "release_2025")]:
                facts.setdefault((r["issuer"], year), {})[r["metric"]] = Decimal(r[column])
    return facts


class Evidence(unittest.TestCase):
    def test_shipped_dataset_reproduces(self):
        self.assertEqual(audit.build(EVIDENCE), (audit.ROOT / "site/data.js").read_text("utf8"))

    def test_reject_bad_extracts(self):
        for before, after in [("383285", "383286"), ("10K_2023", "10K_2021"), ("-4901", "4901")]:
            with self.subTest(before=before), tempfile.TemporaryDirectory() as folder:
                temp = Path(folder)
                shutil.copytree(EVIDENCE, temp, dirs_exist_ok=True)
                other = temp / "crosscheck.csv"
                other.write_text(other.read_text().replace(before, after))
                with self.assertRaises(ValueError):
                    audit.reconcile(temp)

    def test_accounting_break_even_if_both_extracts_agree(self):
        for number in ["133050", "112010"]:
            with self.subTest(number=number), tempfile.TemporaryDirectory() as folder:
                temp = Path(folder)
                shutil.copytree(EVIDENCE, temp, dirs_exist_ok=True)
                for path in temp.glob("*.csv"):
                    path.write_text(path.read_text().replace(number, "100000"))
                with self.assertRaisesRegex(ValueError, "bridge"):
                    audit.reconcile(temp)

    def test_duplicate_row(self):
        with tempfile.TemporaryDirectory() as folder:
            temp = Path(folder)
            shutil.copytree(EVIDENCE, temp, dirs_exist_ok=True)
            path = temp / "statements.csv"
            path.write_text(path.read_text().strip() + "\n" + path.read_text().splitlines()[1])
            with self.assertRaisesRegex(ValueError, "duplicate"):
                audit.reconcile(temp)


class Decisions(unittest.TestCase):
    def test_reported_values_both_scales_and_near_misses(self):
        cases = []
        expected = []
        for (ticker, year), rows in comparison_data().items():
            for key, number in rows.items():
                for unit, scale in [("M", 1), ("B", 1000)]:
                    for shift in (0, 1):
                        # Preserve million-level precision even when the amount ends in zero.
                        value = format((number + shift) / scale, ".3f" if unit == "B" else ".0f")
                        cases.append(case(key, value, unit, ticker, year))
                        expected.append(("mismatch" if shift else "exact", int(number), year))
        self.assertEqual(len(cases), 252)
        for request, reply, (status, amount, year) in zip(cases, run(cases), expected, strict=True):
            with self.subTest(request=request):
                self.assertEqual(reply["status"], status)
                self.assertEqual(reply["rows"][0]["amount"], amount)
                self.assertEqual(reply["rows"][0]["year"], year)

    def test_every_derived_rate_against_decimal(self):
        data = comparison_data()
        cases, expected = [], []
        for (ticker, year), row in data.items():
            revenue = row["revenue"]
            ratios = {"operatingMargin": row["operating"] / revenue,
                      "netMargin": row["net"] / revenue, "grossMargin": 1 - row["cost"] / revenue}
            if year != "2023":
                ratios["growth"] = revenue / data[ticker, str(int(year)-1)]["revenue"] - 1
            for key, ratio in ratios.items():
                for precision in ("1", "0.01", "0.000001"):
                    tick = Decimal(precision)
                    correct = (ratio * 100).quantize(tick, rounding=ROUND_HALF_UP)
                    for offset in (0, 1):
                        cases.append(case(key, str(correct + offset * tick), "%", ticker, year))
                        expected.append(("mismatch" if offset else "rounded", str(correct) + "%"))
        self.assertEqual(len(cases), 198)
        for request, reply, (status, value) in zip(cases, run(cases), expected, strict=True):
            with self.subTest(request=request):
                self.assertEqual(reply["status"], status)
                self.assertEqual(reply["compared"], value)
                if request["input"]["metric"] == "growth":
                    self.assertEqual(int(reply["rows"][0]["year"]) - int(reply["rows"][1]["year"]), 1)

    def test_unavailable_comparison_year(self):
        results = run([case("growth", "0", "%", ticker, "2023") for ticker in audit.ISSUERS])
        self.assertTrue(all(r["status"] == "unavailable" for r in results))

    def test_invalid_user_input(self):
        cases = [case(value=v) for v in ("", " ", ".5", "NaN", "Infinity", "1e5", "12,12",
                                          "1.", "3.0000001", "$200", "50%", "0"*33, True, None, 3)]
        cases += [case(unit="%"), case(ticker="OTHER"), case(year="Q1"), case(year="2026"),
                  case(metric="__proto__"), case("growth", "1", "B"), case(ticker="constructor")]
        for reply in run(cases):
            self.assertIn("error", reply)

    def test_sign_and_grouping(self):
        a, b = run([case(value=" 416,161 "), case("other", "-4,901", "M", "MSFT")])
        self.assertEqual((a["status"], b["status"]), ("exact", "exact"))
        self.assertEqual(b["reference"], "-4,901 M")

    def test_million_precision_in_billions(self):
        results = run([case("tax", v, "B") for v in ("20.72", "20.720", "20.719")])
        self.assertEqual([r["status"] for r in results], ["rounded", "mismatch", "exact"])

    def test_trailing_zero_changes_decision(self):
        answers = run([case("operatingMargin", v, "%") for v in ("32", "32.00")])
        self.assertEqual([a["status"] for a in answers], ["rounded", "mismatch"])

    def test_ties_go_away_from_zero(self):
        answers = run([case("other", v, "B", other=n) for v, n in [("1.01", 1005), ("-1.01", -1005)]])
        self.assertEqual([a["status"] for a in answers], ["rounded", "rounded"])

    def test_invalid_basis_never_passes(self):
        results = run([case("netMargin", "0", "%", revenue=x) for x in (0, -1, None)])
        self.assertEqual([r.get("status") for r in results], ["unavailable", "unavailable", None])
        self.assertIn("error", results[-1])

    def test_no_double_rounding(self):
        # Raw 1.00499999% prints as 1.005% but rounds directly to 1.00%.
        result, = run([case("netMargin", "1.00", "%", net=100499999, revenue=10000000000)])
        self.assertEqual(result["compared"], "1.00%")
        self.assertEqual(result["reference"], "1.005%")


if __name__ == "__main__":
    unittest.main()
