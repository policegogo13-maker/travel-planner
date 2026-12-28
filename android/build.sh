#!/bin/bash
# 사용: ANDROID_HOME=<SDK 폴더> android/build.sh   (Gradle 8.13 이상, JDK 17 이상)
set -euo pipefail
cd "$(dirname "$0")"
[ -f release.keystore ] || { echo "android/release.keystore(기존 서명 키)가 없습니다"; exit 1; }
gradle --console=plain -q assembleRelease
mkdir -p ../dist; cp build/outputs/apk/release/*.apk ../dist/travel-planner-1.1.0.apk
