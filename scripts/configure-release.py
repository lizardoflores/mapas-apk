#!/usr/bin/env python3
"""Configura firma Release desde variables de entorno y activa R8."""
import os
import re


def matching_brace(text, opening):
    depth = 0
    for index in range(opening, len(text)):
        if text[index] == '{': depth += 1
        elif text[index] == '}':
            depth -= 1
            if depth == 0: return index
    raise RuntimeError('Bloque Gradle sin cierre')


path = 'android/app/build.gradle'
if not os.path.exists(path): path = 'android/app/build.gradle.kts'
if not os.path.exists(path): raise SystemExit('No se encontró build.gradle del módulo app')
with open(path, encoding='utf-8') as stream: content = stream.read()

build_match = re.search(r'\bbuildTypes\s*\{', content)
if not build_match: raise SystemExit('No se encontró el bloque buildTypes')

if path.endswith('.kts'):
    release_config = '''\n        create("release") {\n            storeFile = file(System.getenv("ANDROID_KEYSTORE_FILE") ?: "release.keystore")\n            storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")\n            keyAlias = System.getenv("ANDROID_KEY_ALIAS")\n            keyPassword = System.getenv("ANDROID_KEY_PASSWORD")\n        }\n'''
    sign_match = re.search(r'\bsigningConfigs\s*\{', content[:build_match.start()])
    if sign_match:
        end = matching_brace(content, content.index('{', sign_match.start()))
        section = content[sign_match.start():end]
        if 'create("release")' not in section and re.search(r'\brelease\s*\{', section) is None:
            content = content[:end] + release_config + content[end:]
    else:
        content = content[:build_match.start()] + '    signingConfigs {' + release_config + '    }\n' + content[build_match.start():]
    build_match = re.search(r'\bbuildTypes\s*\{', content)
    block_open = content.index('{', build_match.start())
    block_end = matching_brace(content, block_open)
    section = content[block_open:block_end]
    rel = re.search(r'(?:getByName\(\"release\"\)|create\(\"release\"\)|\brelease)\s*\{', section)
    if not rel: raise SystemExit('No se encontró buildTypes.release')
    rel_open = block_open + rel.end() - 1
    rel_end = matching_brace(content, rel_open)
    rel_body = content[rel_open + 1:rel_end]
    if 'signingConfig' not in rel_body:
        content = content[:rel_open + 1] + '\n            signingConfig = signingConfigs.getByName("release")' + content[rel_open + 1:]
    rel_body = content[rel_open + 1:rel_end]
    if re.search(r'isMinifyEnabled\s*=\s*false', rel_body):
        rel_body = re.sub(r'isMinifyEnabled\s*=\s*false', 'isMinifyEnabled = true', rel_body, count=1)
    elif not re.search(r'isMinifyEnabled\s*=\s*true', rel_body):
        rel_body = '\n            isMinifyEnabled = true' + rel_body
    content = content[:rel_open + 1] + rel_body + content[rel_end:]
    content = content.replace('proguard-android.txt', 'proguard-android-optimize.txt')
else:
    release_config = '''\n        release {\n            storeFile file(System.getenv('ANDROID_KEYSTORE_FILE') ?: 'release.keystore')\n            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')\n            keyAlias System.getenv('ANDROID_KEY_ALIAS')\n            keyPassword System.getenv('ANDROID_KEY_PASSWORD')\n        }\n'''
    sign_match = re.search(r'\bsigningConfigs\s*\{', content[:build_match.start()])
    if sign_match:
        end = matching_brace(content, content.index('{', sign_match.start()))
        section = content[sign_match.start():end]
        if re.search(r'\brelease\s*\{', section) is None:
            content = content[:end] + release_config + content[end:]
    else:
        content = content[:build_match.start()] + '    signingConfigs {' + release_config + '    }\n' + content[build_match.start():]
    build_match = re.search(r'\bbuildTypes\s*\{', content)
    block_open = content.index('{', build_match.start())
    block_end = matching_brace(content, block_open)
    section = content[block_open:block_end]
    rel = re.search(r'\brelease\s*\{', section)
    if not rel: raise SystemExit('No se encontró buildTypes.release')
    rel_open = block_open + rel.end() - 1
    rel_end = matching_brace(content, rel_open)
    rel_body = content[rel_open + 1:rel_end]
    if 'signingConfig' not in rel_body: rel_body = '\n            signingConfig signingConfigs.release' + rel_body
    if re.search(r'minifyEnabled\s+false', rel_body):
        rel_body = re.sub(r'minifyEnabled\s+false', 'minifyEnabled true', rel_body, count=1)
    elif not re.search(r'minifyEnabled\s+true', rel_body):
        rel_body = '\n            minifyEnabled true' + rel_body
    content = content[:rel_open + 1] + rel_body + content[rel_end:]
    content = content.replace('proguard-android.txt', 'proguard-android-optimize.txt')

with open(path, 'w', encoding='utf-8') as stream: stream.write(content)
print(f'Release firmado y R8 configurados en {path}')
