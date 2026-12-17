#!/usr/bin/env python3
"""
Configura AndroidManifest.xml (permisos y <queries>) e íconos launcher
después de ejecutar `npx cap add android`.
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


def attr(name):
    return f"{{{ANDROID_NS}}}{name}"


def patch_manifest():
    if not os.path.exists(MANIFEST_PATH):
        raise FileNotFoundError(f"No se encontró {MANIFEST_PATH}. Ejecute primero: npx cap add android")

    tree = ET.parse(MANIFEST_PATH)
    root = tree.getroot()

    # Permisos
    existing_perms = {
        el.get(attr("name")) for el in root.findall("uses-permission")
    }
    for perm in REQUIRED_PERMISSIONS:
        if perm not in existing_perms:
            el = ET.Element("uses-permission", {attr("name"): perm})
            root.append(el)

    # Característica GPS opcional (permite instalar en dispositivos sin chip GPS dedicado)
    existing_features = {
        el.get(attr("name")) for el in root.findall("uses-feature")
    }
    gps_feature = "android.hardware.location.gps"
    if gps_feature not in existing_features:
        el = ET.Element(
            "uses-feature",
            {attr("name"): gps_feature, attr("required"): "false"},
        )
        root.append(el)

    # Visibilidad de paquetes e intent geo: (Android 11+)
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

    has_geo_intent = False
    for intent_el in queries_el.findall("intent"):
        data_el = intent_el.find("data")
        if data_el is not None and data_el.get(attr("scheme")) == "geo":
            has_geo_intent = True
            break
    if not has_geo_intent:
        intent_el = ET.SubElement(queries_el, "intent")
        ET.SubElement(intent_el, "action", {attr("name"): "android.intent.action.VIEW"})
        ET.SubElement(intent_el, "data", {attr("scheme"): "geo"})

    # Intent https (para abrir Waze u otras apps mediante Universal Links)
    has_https_intent = False
    for intent_el in queries_el.findall("intent"):
        data_el = intent_el.find("data")
        if data_el is not None and data_el.get(attr("scheme")) == "https":
            has_https_intent = True
            break
    if not has_https_intent:
        intent_el = ET.SubElement(queries_el, "intent")
        ET.SubElement(intent_el, "action", {attr("name"): "android.intent.action.VIEW"})
        ET.SubElement(intent_el, "data", {attr("scheme"): "https"})

    ET.indent(tree, space="    ")
    tree.write(MANIFEST_PATH, encoding="utf-8", xml_declaration=True)
    print(f"Manifest actualizado: {MANIFEST_PATH}")


def copy_icons():
    if not os.path.isdir(ICONS_SRC_DIR):
        print(f"Directorio {ICONS_SRC_DIR} no encontrado; se omiten íconos.")
        return

    copied = 0
    for density_dir in sorted(os.listdir(ICONS_SRC_DIR)):
        src_folder = os.path.join(ICONS_SRC_DIR, density_dir)
        dst_folder = os.path.join(RES_DIR, density_dir)
        if not os.path.isdir(src_folder):
            continue
        os.makedirs(dst_folder, exist_ok=True)
        for fname in sorted(os.listdir(src_folder)):
            if not fname.endswith(".png"):
                continue
            dst_file = os.path.join(dst_folder, fname)
            # Solo sobrescribe los archivos existentes en el proyecto generado o los estándar
            if os.path.exists(dst_file) or fname in (
                "ic_launcher.png",
                "ic_launcher_round.png",
                "ic_launcher_foreground.png",
                "ic_launcher_background.png",
            ):
                shutil.copy2(os.path.join(src_folder, fname), dst_file)
                copied += 1
    print(f"Íconos copiados: {copied} archivos PNG en {RES_DIR}")


if __name__ == "__main__":
    patch_manifest()
    copy_icons()
