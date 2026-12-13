# NODE 국가개발고용기구

미래에 생길지도 모를 가상의 국가기관에 무작위로 발령받는 웹 서비스입니다.
기관, 부서, 직급, 연봉과 수당이 정해지고, 기관 등급과 특수보직으로 희소성이 붙습니다.

## 구성

- `src/lib/node-data.ts`: 기관·등급·직급·특수보직 목록과 확률
- `src/lib/node-data-en.ts`: 위 목록의 영어 번역 (없는 항목은 한국어로 표시)
- `src/lib/i18n.ts`: 한국어·영어 화면 문구
- `src/lib/draw.ts`: 시드 기반 뽑기 (공유 링크로 같은 결과 재현)
- `src/components/`: 화면, 로고 배너, 기관 관인, 픽셀 아이콘


글꼴: [Galmuri](https://github.com/quiple/galmuri) © Lee Minseo, SIL Open Font License 1.1 (`src/fonts/OFL.md`)

## 저작권

© 2026 GB-Industry. All rights reserved. 코드와 문구, 관인 그림의 무단 복제·배포·상업적 이용을 금합니다. 자세한 내용은 `LICENSE`를 보세요.

모든 기관은 가상이며 실제 정부기관과 관계가 없습니다.
