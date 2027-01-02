#!/usr/bin/env python3
"""
Configura AndroidManifest.xml (permisos y <queries> para Maps/Waze) y
sincroniza versionCode / versionName incremental (iniciando en 16.5) en build.gradle(.kts).
"""
import json
import os
import re
import shutil
import xml.etree.ElementTree as ET

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID_NS)

PACKAGE_JSON_PATH = "package.json"
MANIFEST_PATH = os.path.join("android", "app", "src", "main", "AndroidManifest.xml")
GRADLE_CANDIDATES = (
    os.path.join("android", "app", "build.gradle"),
    os.path.join("android", "app", "build.gradle.kts"),
)

REQUIRED_PERMISSIONS = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.VIBRATE",
]

REQUIRED_PACKAGES = [
    "com.google.android.apps.maps",
    "com.waze",
]


def attr(name):
    return f"{{{ANDROID_NS}}}{name}"



def sync_android_icons():
    """Copia los iconos versionados del repositorio al proyecto Android generado."""
    source_root = os.path.join("android-icons")
    resource_root = os.path.join("android", "app", "src", "main", "res")
    densities = ("mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi")
    icon_names = (
        "ic_launcher.png",
        "ic_launcher_round.png",
        "ic_launcher_background.png",
        "ic_launcher_foreground.png",
        "ic_launcher_monochrome.png",
    )

    if not os.path.isdir(resource_root):
        raise FileNotFoundError(
            f"No se encontró {resource_root}. Ejecute primero: npx cap add android"
        )

    copied = 0
    for density in densities:
        source_dir = os.path.join(source_root, f"mipmap-{density}")
        target_dir = os.path.join(resource_root, f"mipmap-{density}")
        os.makedirs(target_dir, exist_ok=True)
        for icon_name in icon_names:
            source = os.path.join(source_dir, icon_name)
            if not os.path.isfile(source):
                raise FileNotFoundError(f"Falta el icono Android: {source}")
            shutil.copy2(source, os.path.join(target_dir, icon_name))
            copied += 1

    adaptive_dir = os.path.join(resource_root, "mipmap-anydpi-v26")
    os.makedirs(adaptive_dir, exist_ok=True)
    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@mipmap/ic_launcher_background" />
  <foreground android:drawable="@mipmap/ic_launcher_foreground" />
  <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
"""
    for xml_name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        with open(os.path.join(adaptive_dir, xml_name), "w", encoding="utf-8") as f:
            f.write(adaptive_xml)

    print(f"Iconos Android sincronizados: {copied} PNG + 2 iconos adaptativos en {resource_root}")


def patch_manifest():
    if not os.path.exists(MANIFEST_PATH):
        raise FileNotFoundError(
            f"No se encontró {MANIFEST_PATH}. Ejecute primero: npx cap add android"
        )

    tree = ET.parse(MANIFEST_PATH)
    root = tree.getroot()

    existing_perms = {el.get(attr("name")) for el in root.findall("uses-permission")}
    for perm in REQUIRED_PERMISSIONS:
        if perm not in existing_perms:
            root.append(ET.Element("uses-permission", {attr("name"): perm}))

    queries_el = root.find("queries")
    if queries_el is None:
        queries_el = ET.Element("queries")
        root.append(queries_el)

    existing_pkgs = {el.get(attr("name")) for el in queries_el.findall("package")}
    for pkg in REQUIRED_PACKAGES:
        if pkg not in existing_pkgs:
            queries_el.append(ET.Element("package", {attr("name"): pkg}))

    for scheme in ("geo", "https"):
        exists = any(
            (data := intent_el.find("data")) is not None
            and data.get(attr("scheme")) == scheme
            for intent_el in queries_el.findall("intent")
        )
        if not exists:
            intent_el = ET.SubElement(queries_el, "intent")
            ET.SubElement(intent_el, "action", {attr("name"): "android.intent.action.VIEW"})
            ET.SubElement(intent_el, "data", {attr("scheme"): scheme})

    ET.indent(tree, space="  ")
    tree.write(MANIFEST_PATH, encoding="utf-8", xml_declaration=True)
    print(f"Manifest actualizado: {MANIFEST_PATH}")


def patch_app_version():
    if os.path.exists(PACKAGE_JSON_PATH):
        with open(PACKAGE_JSON_PATH, "r", encoding="utf-8") as f:
            pkg = json.load(f)
        pkg_version = str(pkg.get("version", "16.5")).strip()
    else:
        pkg_version = "16.5"

    env_version = os.environ.get("APP_VERSION_NAME", "").strip()
    version_name = env_version or pkg_version or "16.5"

    match = re.match(r"^(\d+)(?:\.(\d+))?", version_name)
    major = int(match.group(1)) if match else 16
    minor = int(match.group(2)) if (match and match.group(2) is not None) else 5

    env_code = os.environ.get("APP_VERSION_CODE", "").strip()
    version_code = int(env_code) if env_code.isdigit() else (major * 100 + minor)

    gradle_path = next((p for p in GRADLE_CANDIDATES if os.path.exists(p)), None)
    if gradle_path is None:
        raise FileNotFoundError("No se encontró android/app/build.gradle(.kts).")

    with open(gradle_path, "r", encoding="utf-8") as f:
        content = f.read()

    content, n_code = re.subn(
        r"(\bversionCode\s*=?\s*)\d+",
        lambda m: f"{m.group(1)}{version_code}",
        content,
        count=1,
    )
    content, n_name = re.subn(
        r'(\bversionName\s*=?\s*")[^"]*(")',
        lambda m: f"{m.group(1)}{version_name}{m.group(2)}",
        content,
        count=1,
    )

    if n_code != 1 or n_name != 1:
        raise RuntimeError(
            f"No se pudo actualizar versión en {gradle_path} (versionCode={n_code}, versionName={n_name})"
        )

    with open(gradle_path, "w", encoding="utf-8") as f:
        f.write(content)

    print(f"Versión aplicada: {version_name} (versionCode={version_code})")


if __name__ == "__main__":
    sync_android_icons()
    patch_manifest()
    patch_app_version()
