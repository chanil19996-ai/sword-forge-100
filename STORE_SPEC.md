# STORE_SPEC: SWORD FORGE 100 스토어 출시 풀패키지

## 목표
현재 완성된 v3 웹 게임(`src/` 코어 게임성 유지)을 **Google Play (Android)** 및 **Apple App Store (iOS)** 심사 기준에 맞춘 오프라인 네이티브 앱으로 전환하고, 법적 필수 정책 페이지·스토어 제출 문서·CI 빌드 설정까지 프로젝트 안에 완비한다.

---

## 1. 법적 필수 정책 페이지 (Vercel 정적 URL + 앱 내 오프라인 연동)
`public/` 폴더에 외부 의존성 없는 단일 정적 HTML 파일 3종을 생성해, Vercel 배포 시 즉시 스토어 제출용 공개 URL로 쓸 수 있게 하고 앱 내부에서도 오프라인으로 열람 가능하게 한다.

1. `public/privacy.html` (개인정보처리방침 — 상단 `한국어 / 日本語 / English` 언어 전환 토글 포함)
   - 수집 항목: 회원 가입·자체 서버 없음, 게임 진행 데이터는 기기 로컬 저장소에만 보관.
   - 제3자 SDK 고지: 추후 Google AdMob 보상형 광고 활성화 시 광고 식별자(ADID/IDFA), 기기 정보, 비식별 진단 데이터가 Google 개인정보처리방침에 따라 처리될 수 있음을 명시.
   - 데이터 삭제 방법: 앱 내 `[설정 → 세이브 초기화]` 또는 앱 삭제 시 즉시 영구 삭제.
   - 아동 개인정보 보호 조항 및 문의처(`[CONTACT_EMAIL]` 플레이스홀더 사용).
   - 최종 시행일: `2026-12-25` (수정 용이하게 상단 변수화).
2. `public/terms.html` (서비스 이용약관 — `한국어 / 日本語 / English`)
   - 무료 오프라인 게임, 가상 재화(골드·파편·주문서)의 현금 환전 및 거래 불가 명시.
   - 로컬 저장 방식 특성상 기기 분실·앱 삭제 시 데이터 복구 불가 안내.
   - 확률형 요소(강화·접두사 재련·3룬 공명)는 게임 내 확률표에 투명 공개됨을 명시.
3. `public/support.html` (고객 지원 및 확률 공개 페이지 — App Store Support URL용)
   - 게임 소개, 자주 묻는 질문(세이브 저장, 오프라인 플레이, 광고 보상), 확률표 요약, 문의 이메일(`[CONTACT_EMAIL]`).
4. **앱 내 연동 (`UpgradeModal.tsx` 또는 설정 드로어):**
   - `개인정보처리방침`, `이용약관`, `고객지원/확률안내`, `문의하기`, `세이브 초기화`, `앱 버전(v3.0.0)` 항목을 깔끔하게 추가한다.
   - 네이티브 앱에서는 외부 브라우저로 튀지 않고 인앱 모달/iframe 또는 Capacitor Browser로 열리도록 처리한다.

---

## 2. Capacitor 네이티브 앱 패키징 (오프라인 번들 + Apple 4.2 대응)
1. **패키지 설치 및 초기화:**
   - `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios`
   - `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/splash-screen`, `@capacitor/app`, `@capacitor/preferences`
   - `capacitor.config.ts` 작성 (`appId: 'com.swordforge100.app'`, `appName: 'SWORD FORGE 100'`, `webDir: 'dist'`, 프로덕션 `server.url` 미설정).
2. **네이티브 UX 보강 (단순 웹 래핑 거절 방지):**
   - 햅틱 연동 (`src/engine/sound.ts`), 저장소 이중 백업 (`src/engine/storage.ts`), Android 뒤로가기 (`@capacitor/app`), 백그라운드 오디오 제어, 상태바 & 스플래시, 태블릿/iPad 반응형 (`>=560px` 중앙 `max-width: 480px`).

---

## 3. 보상형 광고(AdMob) 안전 통합 — 테스트 모드 기본 활성화
1. `@capacitor-community/admob` 설치 및 `src/engine/ads.ts` 래퍼 작성.
2. Google 공식 테스트 보상형 광고 ID 기본값 + iOS ATT/UMP 스텁 + `AndroidManifest.xml`/`Info.plist` 설정.
3. 보상형 광고 위치 2곳: `ResonanceModal.tsx` (파편 +20, 5분 쿨타임) & `UpgradeModal.tsx` 상점 탭 (파괴방지권 2장, 일일 5회).

---

## 4. 앱 아이콘·스플래시 파이프라인 & 클라우드 빌드 설정
1. `assets/` (`icon-only.png` 1024×1024, `splash.png` 2732×2732) + `npm run assets:generate`.
2. `codemagic.yaml` (Android `.aab` + iOS `.ipa`).
3. `package.json` 편의 스크립트 (`cap:sync`, `cap:android`, `cap:ios`, `assets:generate`).

---

## 5. 스토어 심사 제출용 문서 자동 생성 (`docs/STORE_LAUNCH.md`)
한국어/일본어/영어 등록 문구, IARC/App Store 연령 등급 답변 가이드, 데이터 보안/개인정보 라벨 체크리스트, 배포 전 수동 교체 목록.

---

## 6. 최종 검증 및 Git 동기화
`npm run build`, `npx cap sync`, 모바일/iPad/정책 페이지 브라우저 검증, 금지 용어 0건 확인, `chanil19996-ai/sword-forge-100` `main` 푸시.
