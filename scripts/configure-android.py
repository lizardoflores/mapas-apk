#!/usr/bin/env python3
"""
Configura AndroidManifest.xml (permisos, <queries> y atributos de ícono),
sincroniza versionCode/versionName desde package.json en build.gradle(.kts)
y aplica los íconos adaptativos y heredados de Ruta5-NS.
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
RES_DIR = os.path.join("android", "app", "src", "main", "res")
ICONS_SRC_DIR = "android-icons"
GRADLE_CANDIDATES = (
    os.path.join("android", "app", "build.gradle"),
    os.path.join("android", "app", "build.gradle.kts"),
)

REQUIRED_PERMISSIONS = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.WAKE_LOCK",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.VIBRATE",
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_LOCATION",
    "android.permission.ACCESS_BACKGROUND_LOCATION",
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
    <color name="ic_launcher_background">#166534</color>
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
        raise FileNotFoundError(
            f"No se encontró {MANIFEST_PATH}. Ejecute primero: npx cap add android"
        )

    tree = ET.parse(MANIFEST_PATH)
    root = tree.getroot()

    app_el = root.find("application")
    if app_el is not None:
        app_el.set(attr("icon"), "@mipmap/ic_launcher")
        app_el.set(attr("roundIcon"), "@mipmap/ic_launcher_round")

    existing_perms = {el.get(attr("name")) for el in root.findall("uses-permission")}
    for perm in REQUIRED_PERMISSIONS:
        if perm not in existing_perms:
            root.append(ET.Element("uses-permission", {attr("name"): perm}))

    existing_features = {el.get(attr("name")) for el in root.findall("uses-feature")}
    gps_feature = "android.hardware.location.gps"
    if gps_feature not in existing_features:
        root.append(
            ET.Element(
                "uses-feature",
                {attr("name"): gps_feature, attr("required"): "false"},
            )
        )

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
            ET.SubElement(
                intent_el, "action", {attr("name"): "android.intent.action.VIEW"}
            )
            ET.SubElement(intent_el, "data", {attr("scheme"): scheme})

    if app_el is not None:
        service_name = "com.lizardo.ruta5ns.RouteAlertService"
        service = next((el for el in app_el.findall("service") if el.get(attr("name")) == service_name), None)
        if service is None:
            service = ET.SubElement(app_el, "service", {attr("name"): service_name})
        service.set(attr("exported"), "false")
        service.set(attr("foregroundServiceType"), "location")

    ET.indent(tree, space="    ")
    tree.write(MANIFEST_PATH, encoding="utf-8", xml_declaration=True)
    print(f"Manifest actualizado: {MANIFEST_PATH}")


def patch_app_version():
    if not os.path.exists(PACKAGE_JSON_PATH):
        raise FileNotFoundError(f"No se encontró {PACKAGE_JSON_PATH}.")

    with open(PACKAGE_JSON_PATH, "r", encoding="utf-8") as f:
        pkg = json.load(f)

    version_name = str(pkg.get("version", "17.0.0")).strip()
    major_match = re.match(r"^(\d+)", version_name)
    version_code = int(os.environ.get("VERSION_CODE", major_match.group(1) if major_match else 17))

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
            f"No se pudo actualizar versión en {gradle_path} (versionCode={n_code}, versionName={n_name})."
        )

    with open(gradle_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(content)

    wrapper = os.path.join("android", "gradle", "wrapper", "gradle-wrapper.properties")
    if os.path.exists(wrapper):
        with open(wrapper, "r", encoding="utf-8") as wf: wrapper_text = wf.read()
        wrapper_text = re.sub(r"distributionUrl=.*", "distributionUrl=https\\://services.gradle.org/distributions/gradle-8.10.2-all.zip", wrapper_text)
        with open(wrapper, "w", encoding="utf-8", newline="\n") as wf: wf.write(wrapper_text)

    rules_src = "android-proguard-rules.pro"
    rules_dst = os.path.join("android", "app", "proguard-rules.pro")
    if os.path.exists(rules_src): shutil.copy2(rules_src, rules_dst)

    print(
        f"Versión Android actualizada en {gradle_path}: versionCode={version_code}, versionName={version_name}"
    )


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
                shutil.copy2(
                    os.path.join(src_folder, fname),
                    os.path.join(dst_folder, fname),
                )
                copied += 1

    values_dir = os.path.join(RES_DIR, "values")
    os.makedirs(values_dir, exist_ok=True)
    bg_color_path = os.path.join(values_dir, "ic_launcher_background.xml")
    with open(bg_color_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(IC_LAUNCHER_BG_COLOR_XML)

    anydpi_dir = os.path.join(RES_DIR, "mipmap-anydpi-v26")
    os.makedirs(anydpi_dir, exist_ok=True)
    for xml_name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        xml_path = os.path.join(anydpi_dir, xml_name)
        with open(xml_path, "w", encoding="utf-8", newline="\n") as f:
            f.write(ADAPTIVE_ICON_XML)

    native_src = "native/android"
    java_root = os.path.join("android", "app", "src", "main", "java", "com", "lizardo", "ruta5ns")
    os.makedirs(java_root, exist_ok=True)
    for java_file in ("RouteAlertsPlugin.java", "RouteAlertService.java", "DocumentFilesPlugin.java"):
        shutil.copy2(os.path.join(native_src, java_file), os.path.join(java_root, java_file))

    activity = os.path.join(java_root, "MainActivity.java")
    if not os.path.exists(activity):
        with open(activity, "w", encoding="utf-8") as f:
            f.write("package com.lizardo.ruta5ns;\n\nimport android.os.Bundle;\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {\n    @Override public void onCreate(Bundle savedInstanceState) {\n        registerPlugin(RouteAlertsPlugin.class);\n        registerPlugin(DocumentFilesPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n}\n")
    else:
        with open(activity, "r", encoding="utf-8") as f: activity_text = f.read()
        if "import android.os.Bundle;" not in activity_text:
            activity_text = activity_text.replace("package com.lizardo.ruta5ns;", "package com.lizardo.ruta5ns;\n\nimport android.os.Bundle;")
        if "import com.getcapacitor.BridgeActivity;" not in activity_text:
            activity_text = activity_text.replace("package com.lizardo.ruta5ns;", "package com.lizardo.ruta5ns;\n\nimport com.getcapacitor.BridgeActivity;")
        registrations = "        registerPlugin(RouteAlertsPlugin.class);\n        registerPlugin(DocumentFilesPlugin.class);\n"
        if "public void onCreate" not in activity_text:
            method = "\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n" + registrations + "        super.onCreate(savedInstanceState);\n    }\n"
            pos = activity_text.rfind("}")
            activity_text = activity_text[:pos] + method + activity_text[pos:]
        else:
            if "registerPlugin(RouteAlertsPlugin.class)" not in activity_text:
                activity_text = activity_text.replace("super.onCreate(savedInstanceState);", "        registerPlugin(RouteAlertsPlugin.class);\n        super.onCreate(savedInstanceState);")
            if "registerPlugin(DocumentFilesPlugin.class)" not in activity_text:
                activity_text = activity_text.replace("super.onCreate(savedInstanceState);", "        registerPlugin(DocumentFilesPlugin.class);\n        super.onCreate(savedInstanceState);")
        with open(activity, "w", encoding="utf-8") as f: f.write(activity_text)

    print(f"Íconos copiados: {copied} PNGs en {RES_DIR}")
    print(f"Color de fondo actualizado: {bg_color_path}")
    print(f"Descriptores adaptativos escritos en: {anydpi_dir}")


if __name__ == "__main__":
    patch_manifest()
    patch_app_version()
    copy_icons()
