#!/usr/bin/env python3
"""
Configura AndroidManifest.xml (permisos, <queries> y atributos de ícono)
y aplica los íconos adaptativos y heredados de Paradas en Ruta.
"""
import os
import shutil
import xml.etree.ElementTree as ET

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID_NS)

MANIFEST_PATH = os.path.join("android", "app", "src", "main", "AndroidManifest.xml")
RES_DIR = os.path.join("android", "app", "src", "main", "res")
ICONS_SRC_DIR = "android-icons"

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

ADAPTIVE_ICON_FILES = (
    "ic_launcher.png",
    "ic_launcher_round.png",
    "ic_launcher_foreground.png",
    "ic_launcher_background.png",
    "ic_launcher_monochrome.png",
)

IC_LAUNCHER_BG_COLOR_XML = """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#1D4ED8</color>
</resources>
"""

ADAPTIVE_ICON_XML = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
"""


def attr(name):
    return f"{{{ANDROID_NS}}}{name}"


def patch_manifest():
    if not os.path.exists(MANIFEST_PATH):
        raise FileNotFoundError(f"No se encontró {MANIFEST_PATH}. Ejecute primero: npx cap add android")

    tree = ET.parse(MANIFEST_PATH)
    root = tree.getroot()

    # Garantizar atributos de ícono en <application>
    app_el = root.find("application")
    if app_el is not None:
        app_el.set(attr("icon"), "@mipmap/ic_launcher")
        app_el.set(attr("roundIcon"), "@mipmap/ic_launcher_round")

    # Permisos
    existing_perms = {
        el.get(attr("name")) for el in root.findall("uses-permission")
    }
    for perm in REQUIRED_PERMISSIONS:
        if perm not in existing_perms:
            root.append(ET.Element("uses-permission", {attr("name"): perm}))

    # Característica GPS opcional
    existing_features = {
        el.get(attr("name")) for el in root.findall("uses-feature")
    }
    gps_feature = "android.hardware.location.gps"
    if gps_feature not in existing_features:
        root.append(
            ET.Element("uses-feature", {attr("name"): gps_feature, attr("required"): "false"})
        )

    # Visibilidad de paquetes e intents (Android 11+)
    queries_el = root.find("queries")
    if queries_el is None:
        queries_el = ET.Element("queries")
        root.append(queries_el)

    existing_pkgs = {
        el.get(attr("name")) for el in queries_el.findall("package")
    }
    for pkg in REQUIRED_PACKAGES:
        if pkg not in existing_pkgs:
            queries_el.append(ET.Element("package", {attr("name"): pkg}))

    for scheme in ("geo", "https"):
        exists = any(
            (data := intent_el.find("data")) is not None and data.get(attr("scheme")) == scheme
            for intent_el in queries_el.findall("intent")
        )
        if not exists:
            intent_el = ET.SubElement(queries_el, "intent")
            ET.SubElement(intent_el, "action", {attr("name"): "android.intent.action.VIEW"})
            ET.SubElement(intent_el, "data", {attr("scheme"): scheme})

    ET.indent(tree, space="    ")
    tree.write(MANIFEST_PATH, encoding="utf-8", xml_declaration=True)
    print(f"Manifest actualizado: {MANIFEST_PATH}")


def copy_icons():
    if not os.path.isdir(ICONS_SRC_DIR):
        raise FileNotFoundError(f"Directorio {ICONS_SRC_DIR} no encontrado.")

    copied = 0
    for density_dir in sorted(os.listdir(ICONS_SRC_DIR)):
        src_folder = os.path.join(ICONS_SRC_DIR, density_dir)
        dst_folder = os.path.join(RES_DIR, density_dir)
        if not os.path.isdir(src_folder):
            continue
        os.makedirs(dst_folder, exist_ok=True)
        for fname in sorted(os.listdir(src_folder)):
            if fname in ADAPTIVE_ICON_FILES:
                shutil.copy2(os.path.join(src_folder, fname), os.path.join(dst_folder, fname))
                copied += 1

    # Actualizar color de respaldo ic_launcher_background
    values_dir = os.path.join(RES_DIR, "values")
    os.makedirs(values_dir, exist_ok=True)
    bg_color_path = os.path.join(values_dir, "ic_launcher_background.xml")
    with open(bg_color_path, "w", encoding="utf-8") as f:
        f.write(IC_LAUNCHER_BG_COLOR_XML)

    # Escribir descriptores de ícono adaptativo (API 26+ y monocromo API 33+)
    anydpi_dir = os.path.join(RES_DIR, "mipmap-anydpi-v26")
    os.makedirs(anydpi_dir, exist_ok=True)
    for xml_name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        xml_path = os.path.join(anydpi_dir, xml_name)
        with open(xml_path, "w", encoding="utf-8") as f:
            f.write(ADAPTIVE_ICON_XML)

    print(f"Íconos copiados: {copied} PNGs en {RES_DIR}")
    print(f"Color de fondo actualizado: {bg_color_path}")
    print(f"Descriptores adaptativos escritos en: {anydpi_dir}")


if __name__ == "__main__":
    patch_manifest()
    copy_icons()
