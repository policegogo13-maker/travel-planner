# 여행 플래너
코스·지도 / 가계부·예산·정산 / 환율 / 준비물 / 탑승권 앨범. 서버와 회원가입 없이 기기 안에만 저장합니다.

- `dist/travel-planner-1.0.0.apk` 안드로이드 설치 파일 (Android 8.0 이상)
- `web/` 웹앱(PWA). https 주소에 폴더째 올리면 아이폰·PC에서도 앱으로 설치할 수 있습니다.
  PC에서 바로 보기: `cd web && python -m http.server 8000` 후 http://localhost:8000
- `android/build.sh` APK 빌드. `android/release.keystore`는 업데이트에 꼭 필요한 서명 키이므로 보관하고 공개하지 마세요.
- `node --test test/core.test.js` 계산 테스트

지도·검색 © OpenStreetMap contributors (Nominatim), 환율 Exchange Rate API, 지도 화면 Leaflet
