// The browser and Node tests run the same code. No binary floating-point ratios.
globalThis.FiscalTrace = (() => {
  const metrics = {
    operatingMargin: "Operating margin",
    netMargin: "Net margin",
    grossMargin: "Gross margin",
    growth: "Revenue growth (YoY)",
    revenue: "Revenue",
    cost: "Cost of revenue",
    operating: "Operating income",
    other: "Net other income (expense)",
    pretax: "Pretax income",
    tax: "Income tax provision",
    net: "Net income"
  };
  const isRate = key => ["grossMargin", "netMargin", "operatingMargin", "growth"].includes(key);

  function parse(value) {
    if (typeof value !== "string" || value.length > 32 ||
        !/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,6})?$/.test(value.trim())) {
      throw new Error("Enter a number with up to 6 decimals, such as 31.97 or 1,250. Choose the unit separately.");
    }
    const [whole, fraction = ""] = value.trim().replaceAll(",", "").split(".");
    return { amount: BigInt(whole + fraction), places: fraction.length };
  }

  function format(amount, places, trim = false) {
    const digits = (amount < 0n ? -amount : amount).toString().padStart(places + 1, "0");
    const split = digits.length - places;
    const fraction = trim ? digits.slice(split).replace(/0+$/, "") : digits.slice(split);
    return (amount < 0n ? "-" : "") + BigInt(digits.slice(0, split)).toLocaleString("en-US") +
      (fraction ? "." + fraction : "");
  }

  function rounded(n, d, places) {
    const absolute = (n < 0n ? -n : n) * 10n ** BigInt(places);
    const units = (absolute * 2n + d) / (2n * d);
    return n < 0n ? -units : units;
  }

  function verify({ ticker, year, metric, value, unit }, database = globalThis.FILINGS) {
    if (!Object.hasOwn(database, ticker) || !Object.hasOwn(metrics, metric))
      throw new Error("Choose a listed company and metric.");
    const issuer = database[ticker];
    if (!Object.hasOwn(issuer.facts, year)) throw new Error("Choose a fiscal year in the dataset.");
    if (isRate(metric) ? unit !== "%" : !["M", "B"].includes(unit))
      throw new Error("Choose a compatible unit for this metric.");
    const { amount, places } = parse(value);
    const rows = [];
    function take(key, fy = year) {
      const number = issuer.facts[fy]?.[key];
      if (!Number.isSafeInteger(number)) throw new Error("Missing or invalid filing data.");
      rows.push({ label: issuer.labels[key], year: String(fy), amount: number });
      return BigInt(number);
    }
    let n, d, formula;
    if (!isRate(metric)) {
      n = take(metric);
      d = unit === "B" ? 1000n : 1n;
      formula = unit === "B" ? "USD millions ÷ 1,000" : "Reported in USD millions";
    } else if (metric === "growth") {
      if (!Object.hasOwn(issuer.facts, Number(year) - 1))
        return { status: "unavailable", reason: "FY2023 growth needs FY2022 revenue. Choose FY2024 or FY2025." };
      const current = take("revenue");
      d = take("revenue", Number(year) - 1);
      n = (current - d) * 100n;
      formula = "(Current revenue − prior revenue) ÷ prior revenue × 100";
    } else if (metric === "grossMargin") {
      d = take("revenue");
      n = (d - take("cost")) * 100n;
      formula = "(Revenue − cost of revenue) ÷ revenue × 100";
    } else {
      const operating = metric === "operatingMargin";
      n = take(operating ? "operating" : "net") * 100n;
      d = take("revenue");
      formula = (operating ? "Operating" : "Net") + " income ÷ revenue × 100";
    }
    if (d <= 0n) return { status: "unavailable", reason: "This calculation requires positive revenue." };
    const exact = n * 10n ** BigInt(places) === amount * d;
    const comparison = rounded(n, d, places);
    const suffix = unit === "%" ? "%" : " " + unit;
    return {
      status: exact ? "exact" : comparison === amount ? "rounded" : "mismatch",
      claimed: format(amount, places) + suffix,
      reference: format(rounded(n, d, 6), 6, true) + suffix,
      compared: format(comparison, places) + suffix,
      places, formula, rows
    };
  }

  return { verify, metrics, isRate };
})();
