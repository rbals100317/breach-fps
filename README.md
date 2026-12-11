# BREACH — Tactical FPS

CPU와 즐기는 독립 제작 브라우저 3D FPS. CS 계열의 라운드 기반 폭파전에서 영감을 받았으며, 고유 맵과 절차적 모델을 사용합니다.

[브라우저에서 플레이](https://rbals100317.github.io/breach-fps/) · [단일 HTML 실행판](https://rbals100317.github.io/breach-fps/BREACH.html)

## 실행

`dist/BREACH.html`을 내려받아 Chrome 또는 Edge로 열면 별도 설치 없이 플레이할 수 있습니다. 엔진, 맵, 게임 코드를 포함한 단일 파일입니다. 선택적 온라인 글꼴을 불러올 수 없으면 시스템 글꼴을 사용합니다.

개발용 실행은 Node.js에서 `npm start`를 실행한 뒤 http://127.0.0.1:4173 을 엽니다. `index.html`은 모듈 방식이므로 HTTP 서버로 실행하세요. 소스를 수정한 뒤 `node build-standalone.mjs`로 단일 실행판을 다시 만들 수 있습니다. Three.js r170은 `dist/vendor`에 포함되어 있습니다.

## 게임

- 데스매치: 플레이어 + CPU 7명. 개인전, 20킬 또는 5분. 사망 후 3초 재출격, 재출격 보호 2초.
- 폭파전: 플레이어 + 아군 CPU 4명 대 적 CPU 5명. 7라운드 선승, 6라운드 이후 공수 교대. 준비 12초, 라운드 105초, 설치 3초, 해체 6초, 폭발 40초.
- 무기 4종: AR-4, VECTOR-9, SPECTRE, P12. 재장전, 탄약, 반동, 이동 정확도, 헤드샷, 방어구.
- CPU: A* 경로 탐색, 가시선 판정, 반응 지연, 교전, 폭탄 회수·설치·해체. 세 가지 난이도. 학습 모델을 사용하지 않는 규칙 기반 AI입니다.
- 그래픽 설정, 감도·볼륨, 점수판, 로컬 기록 저장, 합성 효과음.

WASD 이동 / 마우스 시점 / 좌클릭 사격 / 우클릭 조준 / Space 점프 / Ctrl 또는 C 앉기 / Shift 달리기 / R 재장전 / 1·2 무기 / E 길게 설치·해체 / B 구매 / Tab 점수판 / Esc 정지.

데스크톱 마우스·키보드와 WebGL2를 지원하는 최신 브라우저를 대상으로 합니다. 온라인 멀티플레이나 모바일 터치 조작은 포함하지 않습니다. 물리 충돌은 지상 이동 기준이며 엄폐물 위로 올라가는 기능은 없습니다. CPU 무기 선택과 장비는 자동으로 제공되며 플레이어 구매와는 독립적입니다.

## 검증

`npm run build` 후 `npm test` — 경로 탐색, 벽 충돌, 피해·재장전·리스폰, 폭탄 설치·해체, 시간 초과, 공수 교대, 경기 종료와 단일 HTML 구문을 검증합니다. main 브랜치에 변경을 올리면 GitHub Actions에서 빌드와 검사를 통과한 파일을 GitHub Pages에 배포합니다.

## 외부 구성요소

Three.js r170 (MIT): `dist/vendor/THREE-LICENSE.txt`. 선택적 Google Fonts: Barlow Condensed, Noto Sans KR. 맵, 무기, CPU 모델은 코드로 생성한 고유 단순화 모델입니다.
