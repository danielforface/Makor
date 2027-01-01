"""Build Makor archives offline from a reviewed file list. Python 3.10+."""

import argparse
import hashlib
import json
import re
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# https://nodejs.org/dist/v24.24.0/SHASUMS256.txt, entry win-x64/node.exe
NODE_SHA256 = "48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e"
# https://github.com/nodejs/node/blob/v24.24.0/LICENSE, LF line endings
LICENSE_SHA256 = "0d3371e921ea91519c5fb046f169eb2fb3ac3a9cee53d06a7e87604425dc491b"
REQUIRED = """
.gitignore README.md PILOT.md Makor-Demo-HE.html package.json
Start-Makor.cmd Run-Tests.cmd start.sh
build-demo.mjs common.mjs engine.mjs evaluation.mjs gemini.mjs
holdout.mjs policy.mjs server.mjs
public/app.js public/index.html public/mark.svg public/style.css
fixtures/bench.json fixtures/holdout.json
test/api.test.mjs test/engine.test.mjs test/gemini.test.mjs test/policy.test.mjs
qa/browser.py qa/screenshots.py scripts/package.py
.gitattributes .github/workflows/ci.yml SECURITY.md START-HERE-HE.html
docs/OPERATIONS.md docs/ARCHITECTURE.md docs/README.en.md docs/makor.svg
scripts/build_guide.py
""".split()
SCREENSHOTS = ("docs/triage.png", "docs/policy.png")
# This detects common accidental pastes. Review all release files before publishing.
SECRET = re.compile(
    rb"AIza[\w-]{35}|github_pat_[\w]{50,}|gh[pousr]_[\w]{30,}"
    rb"|-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----"
)


def checked_path(base, name):
    path = base / name
    if not path.is_file() or path.resolve() != path or path.is_symlink():
        raise ValueError(f"Expected a regular file without symlinks: {path}")
    return path


def read_text_file(base, name):
    data = checked_path(base, name).read_bytes()
    if b"\0" in data or SECRET.search(data):
        raise ValueError(f"Review unexpected binary content or credential in {name}")
    data.decode("utf-8")  # Reject accidental non-text content.
    # Normalize worktrees with different Git line ending settings.
    data = data.replace(b"\r\n", b"\n")
    return data.replace(b"\n", b"\r\n") if name.endswith(".cmd") else data


def member(name):
    # Fixed order, timestamps and Unix mode bits on every platform.
    info = zipfile.ZipInfo("Makor/" + name, date_time=(1980, 1, 1, 0, 0, 0))
    info.create_system = 3
    info.external_attr = (
        0o100755 if name in {"start.sh", "runtime/node.exe"} else 0o100644
    ) << 16
    info.compress_type = zipfile.ZIP_DEFLATED
    return info


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def write_zip(path, files, runtime=None):
    with zipfile.ZipFile(path, "w") as bundle:
        for name in sorted(files):
            bundle.writestr(member(name), files[name])
        if runtime:
            license_text = read_text_file(runtime, "LICENSE.txt")
            if hashlib.sha256(license_text).hexdigest() != LICENSE_SHA256:
                raise ValueError("LICENSE.txt does not match Node.js 24.24.0")
            bundle.writestr(member("runtime/LICENSE.txt"), license_text)
            exe = checked_path(runtime, "node.exe")
            digest = hashlib.sha256()
            with (
                exe.open("rb") as src,
                bundle.open(member("runtime/node.exe"), "w") as dst,
            ):
                for block in iter(lambda: src.read(1024 * 1024), b""):
                    digest.update(block)
                    dst.write(block)
            if digest.hexdigest() != NODE_SHA256:
                raise ValueError(
                    "node.exe does not match official Node.js 24.24.0 Windows x64"
                )
    with zipfile.ZipFile(path) as bundle:
        corrupt = bundle.testzip()
        if corrupt:
            raise ValueError(f"Archive validation failed for {corrupt}")


def build(out, runtime):
    files = {name: read_text_file(ROOT, name) for name in REQUIRED}
    for name in SCREENSHOTS:
        data = checked_path(ROOT, name).read_bytes()
        if not data.startswith(b"\x89PNG\r\n\x1a\n") or SECRET.search(data):
            raise ValueError(f"Expected a reviewed PNG screenshot in {name}")
        files[name] = data
    version = json.loads(files["package.json"])["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?", version):
        raise ValueError("Invalid package version")
    out.mkdir(parents=True, exist_ok=True)
    # Publish only after every requested archive passes its checks.
    with tempfile.TemporaryDirectory(dir=out) as temp:
        stage = Path(temp)
        artifacts = [stage / f"Makor-{version}-Source.zip"]
        write_zip(artifacts[0], files)
        if runtime:
            artifacts.append(stage / f"Makor-{version}-Windows-x64.zip")
            write_zip(artifacts[-1], files, runtime.resolve())
        sums = stage / "SHA256SUMS.txt"
        sums.write_bytes(
            "".join(f"{sha256(p)}  {p.name}\n" for p in artifacts).encode("ascii")
        )
        for artifact in artifacts + [sums]:
            destination = out / artifact.name
            artifact.replace(destination)
            print(destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--out",
        type=Path,
        default=ROOT / "dist",
        help="Output directory (default: dist under the Makor project)",
    )
    parser.add_argument(
        "--runtime",
        type=Path,
        help="Also package Windows x64 using node.exe v24.24.0 and LICENSE.txt from this directory",
    )
    args = parser.parse_args()
    try:
        build(args.out, args.runtime)
    except (OSError, ValueError, KeyError, zipfile.BadZipFile) as exc:
        parser.exit(1, f"Packaging failed: {exc}\n")
