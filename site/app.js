"use strict";
const $ = id => document.getElementById(id);
const { verify, metrics, isRate } = FiscalTrace;
const samples = [
  ["AAPL", "2025", "operatingMargin", "31.97", "%"],
  ["MSFT", "2025", "revenue", "281.724", "M"],
  ["AAPL", "2025", "net", "93,736", "M"],
  ["GOOG", "2025", "growth", "15.09", "%"]
];

for (const [code, issuer] of Object.entries(FILINGS)) {
  $("ticker").add(new Option(issuer.name + " (" + code + ")", code));
  const block = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = issuer.name + " · " + issuer.statement + ", p. " + issuer.page;
  block.append(title);
  for (const [key, name] of [["url", "2025 10-K"], ["prior", "2024 10-K"], ["release", "FY2025 release"]]) {
    const anchor = document.createElement("a");
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.href = issuer[key];
    anchor.textContent = name;
    block.append(anchor);
  }
  $("links").append(block);
}
for (const [key, label] of Object.entries(metrics)) $("metric").add(new Option(label, key));

function setUnit() {
  const rate = isRate($("metric").value);
  const former = $("unit").value;
  $("unit").replaceChildren();
  if (rate) $("unit").add(new Option("Percent (%)", "%"));
  else {
    $("unit").add(new Option("Millions (M)", "M"));
    $("unit").add(new Option("Billions (B)", "B"));
    if (former === "B") $("unit").value = "B";
  }
  $("unit").disabled = rate;
  $("hint").textContent = rate ? "For 31.97%, enter 31.97. Trailing zeros count." :
    "Use USD. For $1.25 billion, enter 1.25 and select billions.";
}

const states = {
  exact: ["✓", "Exact match"],
  rounded: ["✓", "Matches after rounding"],
  mismatch: ["!", "Doesn’t match"],
  unavailable: ["?", "Insufficient data"],
  pending: ["·", "Ready to check"],
  invalid: ["!", "Check your input"]
};

let receipt = "";
function show(status, reason) {
  $("verdict").className = status;
  [$("icon").textContent, $("status").textContent] = states[status];
  $("reason").textContent = reason;
  $("detail").hidden = $("copy").hidden = true;
  $("receipt").hidden = true;
  $("copy").lastChild.textContent = " Copy result";
  $("error").textContent = "";
  $("value").removeAttribute("aria-invalid");
  receipt = "";
}

function explain(input, result, issuer) {
  const precision = result.places === 1 ? "1 decimal place" : result.places + " decimal places";
  if (result.status === "exact") return "The claim agrees with the filing data at full stored precision.";
  if (result.status === "rounded") return "At " + precision + ", the reference value rounds to " + result.compared + ".";
  if (!isRate(input.metric)) {
    const unit = input.unit === "M" ? "B" : "M";
    if (verify({ ...input, unit }).status === "exact")
      return "Check the unit. This number matches in " + (unit === "M" ? "millions" : "billions") + " of USD.";
    for (const year of Object.keys(issuer.facts)) {
      if (year !== input.year && verify({ ...input, year }).status === "exact")
        return "Check the year. This amount matches FY" + year + " instead of FY" + input.year + ".";
    }
  }
  return "At " + precision + ", the expected value is " + result.compared + ".";
}

// Display the same source operands the verifier selected. Never recompute a verdict here.
function equation(input, result) {
  const [a, b] = result.rows.map(row => row.amount.toLocaleString("en-US"));
  const value = result.reference;
  if (input.metric === "growth") return "(" + a + " − " + b + ") ÷ " + b + " × 100 ≈ " + value;
  if (input.metric === "grossMargin") return "(" + a + " − " + b + ") ÷ " + a + " × 100 ≈ " + value;
  if (isRate(input.metric)) return a + " ÷ " + b + " × 100 ≈ " + value;
  if (input.unit === "B") return a + " ÷ 1,000 = " + value;
  return result.rows[0].label + " = " + value;
}

function check(scroll) {
  const input = Object.fromEntries(["ticker", "metric", "year", "value", "unit"].map(id => [id, $(id).value]));
  const { ticker, year, metric } = input;
  const issuer = FILINGS[ticker];
  let result;
  try { result = verify(input); }
  catch (error) {
    show("invalid", "Enter a valid claim to see its evidence.");
    $("error").textContent = error.message;
    $("value").setAttribute("aria-invalid", "true");
    if (scroll) $("value").focus();
    return;
  }
  if (result.status === "unavailable") show(result.status, result.reason);
  else {
    const reason = explain(input, result, issuer);
    show(result.status, reason);
    $("claimed").textContent = result.claimed;
    $("referenceLabel").textContent = isRate(metric) ? "Calculated" : "Filed";
    $("reference").textContent = result.reference;
    $("rows").replaceChildren();
    const evidence = [];
    for (const row of result.rows) {
      const tr = $("rows").insertRow();
      const amount = row.amount.toLocaleString("en-US");
      const period = "FY" + row.year;
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = row.label;
      tr.append(heading);
      tr.insertCell().textContent = period;
      tr.insertCell().textContent = amount;
      evidence.push(row.label + " · " + period + " · USD " + amount + " million");
    }
    const ends = [...new Set(result.rows.map(r => issuer.end[r.year]))].join(" and ");
    $("formula").textContent = result.formula;
    $("equation").textContent = equation(input, result);
    $("methodLabel").textContent = isRate(metric) ? "Calculation" : input.unit === "B" ? "Unit conversion" : "Reported amount";
    $("source").textContent = issuer.name + " FY2025 10-K · p. " + issuer.page;
    $("source").href = issuer.url;
    $("table").href = issuer.table;
    $("location").textContent = issuer.statement + " · Year" + (result.rows.length > 1 && metric === "growth" ? "s" : "") + " ended " + ends;
    receipt = ["FiscalTrace Lab · " + issuer.name + " FY" + year + " · " + metrics[metric],
      "Claim " + result.claimed + " | Reference " + result.reference + (isRate(metric) ? "" : " USD"),
      states[result.status][1] + ". " + reason, ...evidence, result.formula, $("equation").textContent,
      $("source").textContent, $("location").textContent, issuer.table, issuer.url].join("\n");
    $("copy").hidden = $("detail").hidden = false;
  }
  if (scroll && window.matchMedia("(max-width: 780px)").matches) {
    $("response").focus({ preventScroll: true });
    $("resultTitle").scrollIntoView({block: "start"});
  }
}

function sample(index, scroll) {
  const [ticker, year, metric, value, unit] = samples[index];
  $("ticker").value = ticker;
  $("year").value = year;
  $("metric").value = metric;
  setUnit();
  $("value").value = value;
  $("unit").value = unit;
  check(scroll);
}

$("metric").addEventListener("change", setUnit);
$("form").addEventListener("input", () => show("pending", "Check the updated claim to view the result and source."));
$("form").addEventListener("submit", event => { event.preventDefault(); check(true); });
for (const button of $("samples").children) button.onclick = () => sample(button.dataset.id, true);
$("info").onclick = () => $("method").showModal();
$("dismiss").onclick = () => $("method").close();
$("copy").onclick = async () => {
  const current = receipt;
  try {
    await navigator.clipboard.writeText(current);
    if (receipt === current) $("copy").lastChild.textContent = " Copied";
  } catch {
    if (receipt !== current) return;
    $("receipt").hidden = false;
    $("receipt").value = current;
    $("receipt").select();
    $("copy").lastChild.textContent = " Select text";
  }
};
sample(0, false);
