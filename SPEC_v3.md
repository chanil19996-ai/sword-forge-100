# SPEC_v3: SWORD FORGE 100 (순수 검강화 & 룬 공명 리뉴얼)

## 0. 토큰 절약 및 아키텍처 제약
- `src/data/balance.ts`는 v3로 이미 교체 완료되었으므로 절대 수정하지 말고 import해서 사용한다.
- **삭제 대상:** `BossPanel.tsx`, 보스전 로직, 자동 사냥(GPS), 모루 클릭 채굴, 보물 고블린 이벤트를 완전히 제거한다.
- **파일 수 고정 (`src/` 8개 유지):**
  - `src/data/balance.ts` (수정 금지)
  - `src/engine/sound.ts` (예고 빌드업, 균열·정적, 번개 부활, 룬 공명 효과음 추가 / 보스·채굴·고블린음 제거)
  - `src/engine/storage.ts` (v1/v2 → v3 자동 세이브 마이그레이션)
  - `src/hooks/useGame.ts` (순수 강화·3보관 잠금·10강 상점·횟수제 러시·3룬 공명·연출 상태 머신)
  - `src/components/ForgeCanvas.tsx` (화면 65% 이상 차지하는 대형 대장간 캔버스 + 예고/페이크 부활 연출 + 3보관 탭)
  - `src/components/ResonanceModal.tsx` (신규 — 기존 `BossPanel.tsx` 대체, 3룬 공명 제단 + 확률표)
  - `src/components/UpgradeModal.tsx` (4탭: `상점` / `파편 업글` / `업적` / `도감·확률`)
  - `src/App.tsx` (+ `app.css`)
- **비사행성 규정 준수(필수):** UI 텍스트·아이콘 어디에도 카지노 연상 용어를 절대 사용하지 않는다. 오직 `룬 공명, 연성, 화로의 각성, 파편` 같은 판타지 용어만 사용한다.

## 1. 세이브 마이그레이션 (`storage.ts`)
- 기존 v1/v2 세이브를 불러올 때 에러 없이 v3 포맷으로 변환한다:
  - `inventory` 각 항목에 `locked: false`, `purchasedAtLevel: 0` 기본값 부여.
  - 기존 `prefix` 중 삭제된 값(`slayer`, `golden`)이 있으면 `greedy`로 안전 치환.
  - 기존 `upgrades` (`atk`, `gold`, `luck`)는 `sell = old.gold ?? 0`, `discount = old.atk ?? 0`, `luck = old.luck ?? 0`, `shard = 0`으로 이관.
  - 신규 상태 기본값: `rushTier: 'none'`, `rushRemaining: 0`, `fastMode: false`, `totalResonances: 0`, `totalRushes: 0`.

## 2. 핵심 게임 루프 & 3보관 잠금
- **0~5강 무료 파산 복구:** `level < 5`일 때 강화 버튼에 `무료 강화 (0G)` 표시. 골드가 0원이어도 강화 가능.
- **3보관함 + 잠금(🔒):** `equippedSlot` 개념을 없애고 각 보관함에 `locked` 토글을 둔다. 잠긴 검은 판매 및 파괴 위험 강화 버튼이 비활성화되어 애장품 보호.
- **횟수제 러시 모드 (`rushTier`, `rushRemaining`):**
  - `rushRemaining > 0`인 동안 강화 시 1회씩 차감.
  - 러시 중 파괴 확률 0% (강화 확률표에 `파괴 0% (러시 보호)` 강조), 성공률 보너스 및 비용 할인 자동 적용.
  - `ForgeCanvas` 테두리에 황금/화염 글로우 + 상단 배너 `[🔥 화염의 러시 — 남은 7회]` 표시.

## 3. 예고 & 페이크 부활 연출 (`ForgeCanvas.tsx` + `sound.ts`)
- `isAnimating` 상태로 연출 중 중복 클릭 방지 (일반 0.14s, 예고 0.45s, 페이크 부활 0.78s).
- 상단 또는 컨트롤 바에 **`[⚡ 빠른 연출]` (`fastMode`) 토글** 제공.
- `pickDramaType()` 반환값에 따른 연출:
  - `normal`: 기존 빠른 타격 + 파티클.
  - `omen_gold` / `omen_rainbow`: 0.45초 동안 배경 암전 + 검 주변으로 금빛/무지개 에너지 수렴 + 상승 신스 사운드 → 폭발 섬광과 함께 성공 표시.
  - `fake_revive`: 0.35초 동안 검에 붉은 균열 오버레이 + 낮게 갈라지는 균열음 + 화면 흔들림 → 0.12초 정적 → 화면을 가르는 백금 번개 플래시 + 웅장한 화음과 함께 **`⚡ 기적의 부활! +N강`** 배너와 무지개 폭죽.
- **네이티브 햅틱 훅:** `sound.ts`에 `triggerHaptic(type: 'light' | 'medium' | 'heavy' | 'success' | 'error')` 유틸을 두고, `navigator.vibrate` 폴백 연동.

## 4. 대장간 3룬 공명 (`ResonanceModal.tsx`)
- 메인 화면에서 `[✨ 룬 공명 (파편 20)]` 버튼으로 오픈 (보유 파편 >= 20이면 발광 표시).
- **UI:** 판타지 마법진/제단 프레임 안에 3개의 룬 스톤이 순차적으로 0.25s → 0.5s → 0.75s에 걸쳐 점등·고정.
- `rollResonance()` 결과에 따라 러시 발동 / 주문서 지급 / 골드 연성 / 장인의 기운 충전 즉시 반영.
- 모달 하단에 `RESONANCE_TABLE`의 6가지 결과와 정확한 확률(%)을 접이식 표로 투명 공개.

## 5. 10강 단위 검 상점 & 투명 확률표 (`UpgradeModal.tsx`)
- **탭 1 — 상점:** 주문서(축복, 파괴방지권 묶음) + 10강 단위 검 상점 (`+10` ~ `+90`, `maxLevel >= targetLevel` 해금, 중고 환불 안내 명시).
- **탭 2 — 파편 업글:** `SHARD_UPGRADES` 4종 (`황금의 감정안`, `숙련된 풀무질`, `대장장이의 축복`, `파편 연금술`).
- **탭 3 — 업적:** v3 업적 20종 + 일괄 수령 + 영구 판매가 보너스 합계 표시.
- **탭 4 — 도감·확률:** 16종 검 + 3종 히든 도감 + 접두사 7종 등장 확률표 + 3룬 공명 확률표 투명 공개.

## 6. 모바일 앱 패키징 대비 CSS (`app.css`)
- `html, body`: `touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; overscroll-behavior: none;`
- 상단/하단 여백에 `env(safe-area-inset-top)` 및 `env(safe-area-inset-bottom)` 적용.
- 중앙 `ForgeCanvas`가 세로 공간을 넉넉히(최소 55~65%) 차지하도록 레이아웃 재배치.
