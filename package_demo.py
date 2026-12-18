"""Package the reviewed static assets. No network access or publishing step."""
import base64
import zipfile
from pathlib import Path
import audit

ROOT = Path(__file__).resolve().parent
SITE = ROOT / "site"
ASSETS = ("index.html", "data.js", "verify.js", "app.js", "style.css", "mark.svg")


def read(name):
    return (SITE / name).read_text(encoding="utf-8")


def package(dest):
    if audit.build(ROOT / "evidence") != read("data.js"):
        raise ValueError("Reconcile the evidence before packaging.")
    dest.mkdir(exist_ok=True, parents=True)
    # Whitelist only public assets, no tests, raw working files or local paths.
    with zipfile.ZipFile(dest / "FiscalTrace-site.zip", "w", zipfile.ZIP_DEFLATED) as bundle:
        for name in ASSETS:
            item = zipfile.ZipInfo(name)
            item.external_attr = 0o100644 << 16
            bundle.writestr(item, read(name), compress_type=zipfile.ZIP_DEFLATED)
    html = read("index.html")
    logo = base64.b64encode(read("mark.svg").encode()).decode("ascii")
    html = html.replace('"mark.svg"', '"data:image/svg+xml;base64,' + logo + '"')
    html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + read("style.css") + '\n</style>')
    for script in ("data.js", "verify.js", "app.js"):
        html = html.replace(f'<script defer src="{script}"></script>', "")
        html = html.replace("</body>", "<script>\n" + read(script) + "\n</script>\n</body>")
    (dest / "FiscalTrace.html").write_bytes(html.encode("utf-8"))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", nargs="?", type=Path, default=ROOT / "dist")
    package(parser.parse_args().destination)
