#!/bin/bash
# 사용: BT=<build-tools 35 폴더> PLATFORM=<android-35 폴더> android/build.sh
# 서명 키(android/release.keystore)가 바뀌면 기존 앱 위에 업데이트할 수 없으니 꼭 보관할 것
set -euo pipefail
cd "$(dirname "$0")"; B=$(mktemp -d); trap 'rm -rf "$B"' EXIT; J="$PLATFORM/android.jar"
KS=release.keystore; PW=${KEY_PASS:-travelplanner}
[ -f $KS ] || keytool -genkeypair -keystore $KS -storepass "$PW" -keypass "$PW" -alias app -keyalg RSA -keysize 2048 -validity 10950 -dname "CN=Travel Planner"
mkdir -p "$B"/{assets,gen,cls,dex} ../dist; cp -r ../web "$B/assets/web"
"$BT/aapt2" compile --dir res -o "$B/res.zip"
"$BT/aapt2" link -o "$B/a.apk" -I "$J" --manifest AndroidManifest.xml --java "$B/gen" -A "$B/assets" "$B/res.zip"
find src "$B/gen" -name '*.java' > "$B/list"
javac -nowarn -source 17 -target 17 -encoding UTF-8 -cp "$J" -d "$B/cls" @"$B/list"
"$BT/d8" --release --min-api 26 --lib "$J" --output "$B/dex" $(find "$B/cls" -name '*.class')
(cd "$B/dex" && zip -q "$B/a.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$B/a.apk" "$B/b.apk"
"$BT/apksigner" sign --ks $KS --ks-pass "pass:$PW" --out ../dist/travel-planner-1.0.0.apk "$B/b.apk"
rm -f ../dist/*.idsig
