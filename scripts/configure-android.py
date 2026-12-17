#!/usr/bin/env python3
"""
Configura el proyecto Capacitor Android con:
1. Permisos, <queries>, meta-data y CarAppService para Android Auto (POI).
2. Dependencia androidx.car.app:app:1.4.0 y minSdkVersion >= 23.
3. Recursos XML (automotive_app_desc.xml, ic_car_refresh.xml) y clases Java nativas.
4. Íconos adaptativos y heredados de Paradas en Ruta.
"""
import os
import re
import shutil
import xml.etree.ElementTree as ET

ANDROID_NS = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID_NS)

APP_DIR = os.path.join("android", "app")
MAIN_DIR = os.path.join(APP_DIR, "src", "main")
MANIFEST_PATH = os.path.join(MAIN_DIR, "AndroidManifest.xml")
RES_DIR = os.path.join(MAIN_DIR, "res")
JAVA_SRC_ROOT = os.path.join(MAIN_DIR, "java")
APP_GRADLE_PATH = os.path.join(APP_DIR, "build.gradle")
VARS_GRADLE_PATH = os.path.join("android", "variables.gradle")

ICONS_SRC_DIR = "android-icons"
AUTO_SRC_DIR = "android-auto"

CAR_APP_DEPENDENCY = 'implementation "androidx.car.app:app:1.4.0"'
MIN_REQUIRED_SDK = 23

REQUIRED_PERMISSIONS = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.VIBRATE",
    "androidx.car.app.MAP_TEMPLATES",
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


def ensure_meta_data(app_el, name, key_attr, value):
    for meta in app_el.findall("meta-data"):
        if meta.get(attr("name")) == name:
            meta.set(attr(key_attr), value)
            return
    ET.SubElement(app_el, "meta-data", {attr("name"): name, attr(key_attr): value})


def patch_manifest():
    if not os.path.exists(MANIFEST_PATH):
        raise FileNotFoundError(f"No se encontró {MANIFEST_PATH}. Ejecute primero: npx cap add android")

    tree = ET.parse(MANIFEST_PATH)
    root = tree.getroot()

    app_el = root.find("application")
    if app_el is None:
        raise ValueError("AndroidManifest.xml no contiene elemento <application>.")

    # Íconos de la aplicación
    app_el.set(attr("icon"), "@mipmap/ic_launcher")
    app_el.set(attr("roundIcon"), "@mipmap/ic_launcher_round")

    # Metadatos requeridos por Android Auto (templates + Car App API Level 1)
    ensure_meta_data(app_el, "com.google.android.gms.car.application", "resource", "@xml/automotive_app_desc")
    ensure_meta_data(app_el, "androidx.car.app.minCarApiLevel", "value", "1")

    # Servicio Android Auto (categoría POI)
    service_name = ".auto.ParadasCarAppService"
    service_el = None
    for svc in app_el.findall("service"):
        if svc.get(attr("name")) == service_name:
            service_el = svc
            break
    if service_el is None:
        service_el = ET.SubElement(
            app_el,
            "service",
            {
                attr("name"): service_name,
                attr("exported"): "true",
                attr("label"): "@string/app_name",
            },
        )
    else:
        service_el.set(attr("exported"), "true")
        service_el.set(attr("label"), "@string/app_name")

    has_car_filter = any(
        any(a.get(attr("name")) == "androidx.car.app.CarAppService" for a in inf.findall("action"))
        for inf in service_el.findall("intent-filter")
    )
    if not has_car_filter:
        inf = ET.SubElement(service_el, "intent-filter")
        ET.SubElement(inf, "action", {attr("name"): "androidx.car.app.CarAppService"})
        ET.SubElement(inf, "category", {attr("name"): "androidx.car.app.category.POI"})

    # Permisos
    existing_perms = {el.get(attr("name")) for el in root.findall("uses-permission")}
    for perm in REQUIRED_PERMISSIONS:
        if perm not in existing_perms:
            root.append(ET.Element("uses-permission", {attr("name"): perm}))

    # Característica GPS opcional
    existing_features = {el.get(attr("name")) for el in root.findall("uses-feature")}
    gps_feature = "android.hardware.location.gps"
    if gps_feature not in existing_features:
        root.append(ET.Element("uses-feature", {attr("name"): gps_feature, attr("required"): "false"}))

    # Visibilidad de paquetes e intents (Android 11+)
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
            (data := intent_el.find("data")) is not None and data.get(attr("scheme")) == scheme
            for intent_el in queries_el.findall("intent")
        )
        if not exists:
            intent_el = ET.SubElement(queries_el, "intent")
            ET.SubElement(intent_el, "action", {attr("name"): "android.intent.action.VIEW"})
            ET.SubElement(intent_el, "data", {attr("scheme"): scheme})

    ET.indent(tree, space="    ")
    tree.write(MANIFEST_PATH, encoding="utf-8", xml_declaration=True)
    print(f"Manifest actualizado (con Android Auto POI): {MANIFEST_PATH}")


def patch_gradle():
    # Asegurar minSdkVersion >= 23 en variables.gradle (requisito de androidx.car.app:app:1.4.0)
    if os.path.exists(VARS_GRADLE_PATH):
        with open(VARS_GRADLE_PATH, "r", encoding="utf-8") as f:
            vtext = f.read()

        def bump_min_sdk(match):
            current = int(match.group(1))
            if current < MIN_REQUIRED_SDK:
                return f"minSdkVersion = {MIN_REQUIRED_SDK}"
            return match.group(0)

        new_vtext = re.sub(r"minSdkVersion\s*=\s*(\d+)", bump_min_sdk, vtext)
        if new_vtext != vtext:
            with open(VARS_GRADLE_PATH, "w", encoding="utf-8") as f:
                f.write(new_vtext)
            print(f"minSdkVersion actualizado a {MIN_REQUIRED_SDK} en {VARS_GRADLE_PATH}")
        else:
            print(f"minSdkVersion OK en {VARS_GRADLE_PATH}")

    # Añadir dependencia androidx.car.app:app:1.4.0 en android/app/build.gradle
    if not os.path.exists(APP_GRADLE_PATH):
        raise FileNotFoundError(f"No se encontró {APP_GRADLE_PATH}")

    with open(APP_GRADLE_PATH, "r", encoding="utf-8") as f:
        gtext = f.read()

    if "androidx.car.app:app" in gtext:
        print(f"Dependencia androidx.car.app ya presente en {APP_GRADLE_PATH}")
        return

    matches = list(re.finditer(r"(?m)^dependencies\s*\{", gtext))
    if not matches:
        raise ValueError(f"No se encontró bloque dependencies {{}} en {APP_GRADLE_PATH}")

    insert_pos = matches[-1].end()
    new_gtext = gtext[:insert_pos] + f"\n    {CAR_APP_DEPENDENCY}" + gtext[insert_pos:]
    with open(APP_GRADLE_PATH, "w", encoding="utf-8") as f:
        f.write(new_gtext)
    print(f"Dependencia añadida en {APP_GRADLE_PATH}: {CAR_APP_DEPENDENCY}")


def copy_auto_sources():
    if not os.path.isdir(AUTO_SRC_DIR):
        raise FileNotFoundError(f"Directorio {AUTO_SRC_DIR} no encontrado.")

    # Copiar res/xml y res/drawable
    for subdir in ("xml", "drawable"):
        src = os.path.join(AUTO_SRC_DIR, "res", subdir)
        dst = os.path.join(RES_DIR, subdir)
        if os.path.isdir(src):
            os.makedirs(dst, exist_ok=True)
            for fname in sorted(os.listdir(src)):
                shutil.copy2(os.path.join(src, fname), os.path.join(dst, fname))

    # Copiar MainActivity.java y clases cl/paradas/ruta/auto/*.java
    java_src = os.path.join(AUTO_SRC_DIR, "java")
    copied_java = 0
    for root, _, files in os.walk(java_src):
        rel = os.path.relpath(root, java_src)
        dst_dir = os.path.join(JAVA_SRC_ROOT, rel)
        os.makedirs(dst_dir, exist_ok=True)
        for fname in sorted(files):
            if fname.endswith(".java"):
                shutil.copy2(os.path.join(root, fname), os.path.join(dst_dir, fname))
                copied_java += 1

    print(f"Archivos Java de Android Auto y puente Capacitor copiados: {copied_java}")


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

    values_dir = os.path.join(RES_DIR, "values")
    os.makedirs(values_dir, exist_ok=True)
    with open(os.path.join(values_dir, "ic_launcher_background.xml"), "w", encoding="utf-8") as f:
        f.write(IC_LAUNCHER_BG_COLOR_XML)

    anydpi_dir = os.path.join(RES_DIR, "mipmap-anydpi-v26")
    os.makedirs(anydpi_dir, exist_ok=True)
    for xml_name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        with open(os.path.join(anydpi_dir, xml_name), "w", encoding="utf-8") as f:
            f.write(ADAPTIVE_ICON_XML)

    print(f"Íconos copiados: {copied} PNGs en {RES_DIR}")


if __name__ == "__main__":
    patch_manifest()
    patch_gradle()
    copy_auto_sources()
    copy_icons()
