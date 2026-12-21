#!/usr/bin/env python3
"""Inyecta FIREBASE_API_KEY desde variable de entorno en un artefacto de compilación.

Por seguridad, el destino por defecto es android/app/src/main/assets/public/index.html
para evitar escribir la clave real dentro del archivo rastreado www/index.html.
Nunca imprime el valor de la clave en la salida estándar ni en errores.
"""
import argparse
import hashlib
import os
import re
import sys

PLACEHOLDER = "__FIREBASE_API_KEY__"
API_KEY_PATTERN = re.compile(r"^AIza[0-9A-Za-z_\-]{30,}$")
SLOT_PATTERN = re.compile(r'(apiKey\s*:\s*)(["\x27])' + re.escape(PLACEHOLDER) + r"\2")
DEFAULT_TARGET = os.path.join("android", "app", "src", "main", "assets", "public", "index.html")


def fail(message: str) -> None:
    print(f"ERROR: {message}", file=sys.stderr)
    sys.exit(1)


def is_tracked_source(path: str) -> bool:
    norm = os.path.normpath(os.path.abspath(path))
    cwd_source = os.path.normpath(os.path.abspath(os.path.join("www", "index.html")))
    if norm == cwd_source:
        return True
    parts = norm.split(os.sep)
    return len(parts) >= 2 and parts[-2] == "www" and parts[-1] == "index.html"


def inject_key(target: str, env_var: str, allow_source_modify: bool) -> None:
    api_key = os.environ.get(env_var, "").strip()
    if not api_key:
        fail(
            f"La variable de entorno {env_var} está vacía o no definida. "
            "Configure el secret correspondiente en GitHub Actions "
            "(Settings > Secrets and variables > Actions)."
        )

    if not API_KEY_PATTERN.match(api_key):
        fail(
            f"El valor de {env_var} no cumple el formato esperado de Google API Key "
            f"(longitud obtenida: {len(api_key)} caracteres)."
        )

    if not os.path.isfile(target):
        fail(f"No se encontró el archivo destino: {target}")

    if is_tracked_source(target) and not allow_source_modify:
        fail(
            f"Se bloqueó la escritura directa en {target} para evitar subir la clave a Git. "
            "Use el artefacto generado en android/app/src/main/assets/public/index.html "
            "o indique --allow-source-modify explícitamente bajo su responsabilidad."
        )

    with open(target, "r", encoding="utf-8", newline="") as f:
        content = f.read()

    raw_count = content.count(PLACEHOLDER)
    matches = list(SLOT_PATTERN.finditer(content))
    if raw_count != 1 or len(matches) != 1:
        fail(
            f"Se esperaba exactamente 1 ocurrencia de {PLACEHOLDER} dentro de apiKey en {target}; "
            f"se encontraron {raw_count} ocurrencias totales y {len(matches)} válidas."
        )

    updated = SLOT_PATTERN.sub(lambda m: f'{m.group(1)}"{api_key}"', content, count=1)

    if PLACEHOLDER in updated:
        fail("El placeholder permaneció en el archivo tras el reemplazo.")

    with open(target, "w", encoding="utf-8", newline="") as f:
        f.write(updated)

    fingerprint = hashlib.sha256(api_key.encode("utf-8")).hexdigest()[:8]
    print(
        f"OK: {env_var} inyectada en {target} "
        f"(len={len(api_key)}, sha256={fingerprint}, valor omitido por seguridad)."
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Inyecta FIREBASE_API_KEY en el archivo compilado sin modificar fuentes rastreadas."
    )
    parser.add_argument(
        "--target",
        default=DEFAULT_TARGET,
        help=f"Ruta del index.html destino (por defecto: {DEFAULT_TARGET}).",
    )
    parser.add_argument(
        "--env-var",
        default="FIREBASE_API_KEY",
        help="Nombre de la variable de entorno con la API key.",
    )
    parser.add_argument(
        "--allow-source-modify",
        action="store_true",
        help="Permite modificar www/index.html directamente (no recomendado en repositorios Git).",
    )
    args = parser.parse_args()
    inject_key(args.target, args.env_var, args.allow_source_modify)


if __name__ == "__main__":
    main()
