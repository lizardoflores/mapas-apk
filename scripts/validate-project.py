#!/usr/bin/env python3
"""Valida estructura, JSON, ausencia de secretos, sintaxis JS y artefacto inyectado."""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

PLACEHOLDER = "__FIREBASE_API_KEY__"
PLACEHOLDER_SLOT_RE = re.compile(r'apiKey\s*:\s*(["\x27])' + re.escape(PLACEHOLDER) + r"\1")
INJECTED_KEY_RE = re.compile(r'apiKey\s*:\s*(["\x27])(AIza[0-9A-Za-z_\-]{30,})\1')

REQUIRED_JSON = [
    "package.json",
    "capacitor.config.json",
    "www/manifest.json",
]

REQUIRED_FILES = [
    "www/index.html",
    "www/sw.js",
    "www/icons/icon-192.png",
    "www/icons/icon-512.png",
    "www/icons/icon-maskable-512.png",
    "scripts/configure-android.py",
    "scripts/inject-firebase-key.py",
    "scripts/MainActivity.java.tpl",
    "android-icons/drawable/splash_logo.png",
]

EXCLUDED_DIRS = {".git", "node_modules", "android", "dist", "__pycache__"}
BINARY_EXTS = {
    ".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".zip", ".apk", ".aab",
    ".jar", ".keystore", ".jks", ".pdf", ".woff", ".woff2", ".ttf", ".pyc",
}

SECRET_RULES = [
    ("Google API Key", re.compile(r"AIza[0-9A-Za-z_\-]{20,}")),
    ("GitHub Token", re.compile(r"(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})")),
    ("AWS Access Key", re.compile(r"AKIA[0-9A-Z]{16}")),
    ("Private Key Block", re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----")),
]


def check_required_files():
    missing = [p for p in REQUIRED_FILES if not os.path.isfile(p)]
    if missing:
        raise RuntimeError(f"Archivos faltantes: {missing}")
    print(f"OK: {len(REQUIRED_FILES)} archivos requeridos presentes.")


def check_json():
    for path in REQUIRED_JSON:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict):
            raise RuntimeError(f"{path} no es un objeto JSON válido.")
    print(f"OK: {len(REQUIRED_JSON)} archivos JSON válidos.")


def check_no_android_auto():
    with open("www/index.html", "r", encoding="utf-8") as f:
        html = f.read()
    with open("scripts/configure-android.py", "r", encoding="utf-8") as f:
        cfg = f.read()
    forbidden = ["ParadasSync", "ParadasCarAppService", "MAP_TEMPLATES"]
    hits = [t for t in forbidden if t in html or t in cfg]
    if hits:
        raise RuntimeError(f"Referencias residuales de Android Auto detectadas: {hits}")
    print("OK: sin referencias residuales de Android Auto.")


def check_no_hardcoded_secrets():
    findings = []
    scanned = 0
    for root, dirs, files in os.walk("."):
        dirs[:] = sorted(d for d in dirs if d not in EXCLUDED_DIRS)
        for fname in sorted(files):
            _, ext = os.path.splitext(fname.lower())
            if ext in BINARY_EXTS:
                continue
            path = os.path.join(root, fname)
            try:
                with open(path, "r", encoding="utf-8") as f:
                    lines = f.read().splitlines()
            except UnicodeDecodeError:
                continue
            scanned += 1
            for line_no, line in enumerate(lines, 1):
                for rule_name, pattern in SECRET_RULES:
                    if pattern.search(line):
                        findings.append(f"{path}:{line_no} [{rule_name}]")
    if findings:
        raise RuntimeError(
            "Posibles secretos hardcodeados detectados en el repositorio:\n  "
            + "\n  ".join(findings)
        )
    print(f"OK: sin secretos detectados ({scanned} archivos de texto analizados).")


def check_firebase_placeholder():
    with open("www/index.html", "r", encoding="utf-8") as f:
        html = f.read()
    raw_count = html.count(PLACEHOLDER)
    slot_matches = PLACEHOLDER_SLOT_RE.findall(html)
    if raw_count != 1 or len(slot_matches) != 1:
        raise RuntimeError(
            f"www/index.html debe contener exactamente 1 {PLACEHOLDER} dentro de apiKey "
            f"(encontrados: totales={raw_count}, válidos={len(slot_matches)})."
        )
    print(f"OK: placeholder {PLACEHOLDER} presente exactamente una vez en www/index.html.")


def _check_module_js(html_path, extra_files=()):
    node = shutil.which("node")
    if not node:
        print("WARN: Node.js no disponible; se omite verificación node --check.")
        return

    with open(html_path, "r", encoding="utf-8") as f:
        html = f.read()

    m = re.search(r'<script\s+type="module">([\s\S]*?)</script>', html)
    if not m:
        raise RuntimeError(f'No se encontró el bloque <script type="module"> en {html_path}')

    with tempfile.TemporaryDirectory() as td:
        mod_path = os.path.join(td, "app_check.mjs")
        with open(mod_path, "w", encoding="utf-8") as f:
            f.write(m.group(1))
        for target in (mod_path, *extra_files):
            res = subprocess.run([node, "--check", target], capture_output=True, text=True)
            if res.returncode != 0:
                raise RuntimeError(f"Error de sintaxis JS en {target}:\n{res.stderr}")
    print(f"OK: sintaxis de JavaScript verificada con Node.js ({html_path}).")


def check_injected_artifact(target_path):
    if not os.path.isfile(target_path):
        raise RuntimeError(f"Archivo inyectado no encontrado: {target_path}")
    with open(target_path, "r", encoding="utf-8") as f:
        html = f.read()
    if PLACEHOLDER in html:
        raise RuntimeError(f"El placeholder {PLACEHOLDER} no fue reemplazado en {target_path}.")
    matches = INJECTED_KEY_RE.findall(html)
    if len(matches) != 1:
        raise RuntimeError(
            f"Se esperaba exactamente 1 apiKey válida en {target_path} (encontradas: {len(matches)})."
        )
    injected_key = matches[0][1]
    fingerprint = hashlib.sha256(injected_key.encode("utf-8")).hexdigest()[:8]
    _check_module_js(target_path)
    print(
        f"OK: artefacto inyectado válido en {target_path} "
        f"(len={len(injected_key)}, sha256={fingerprint}, valor omitido por seguridad)."
    )


def main():
    parser = argparse.ArgumentParser(description="Valida el proyecto Paradas en Ruta v10.")
    parser.add_argument(
        "--verify-injected",
        metavar="PATH",
        help="Verifica un index.html ya inyectado (p. ej., android/app/src/main/assets/public/index.html).",
    )
    args = parser.parse_args()

    if args.verify_injected:
        check_no_hardcoded_secrets()
        check_firebase_placeholder()
        check_injected_artifact(args.verify_injected)
        print("Verificación post-inyección completa sin errores.")
        return

    check_required_files()
    check_json()
    check_no_android_auto()
    check_no_hardcoded_secrets()
    check_firebase_placeholder()
    _check_module_js("www/index.html", extra_files=("www/sw.js",))
    print("Validación completa sin errores.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
