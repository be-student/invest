---
name: check-log
description: "append-only 원문 점검 결과 및 문서 갱신 이력"
metadata:
  updated: 2026-12-10
  timezone: Asia/Seoul
---

| 점검일 KST | ID | 결과 | 데이터/공개 기준 | 다음 점검 |
|---|---|---|---|---|
| 2026-12-08 | S01–S21 | MIGRATED | README 초기 자료 이관; 원문 재검증 아님 | [[release-calendar]] |
| 2026-12-08 | S19/S20 | VERIFIED | 월간 2026-10, 주간 2026-11-27, 보고서 발행 2026-11-11 | 2026-12-09 |
| 2026-12-08 | S22/S23 | VERIFIED | FRED/ALFRED 2026~2027 일정, 2026-11-11 10:36 CST 갱신 | 2026-12-09 |
| 2026-12-08 | S24 | VERIFIED | 실적콜 일정 공지 2026-11-19 | 2026-12-18 |

추가 점검은 새 행에 기록. NO_CHANGE, FAILED, UPDATED, SCHEDULE_CHANGED, VERIFIED 상태 사용. 확인 실패 시 이전 성공 확인일 유지.

| 2026-12-08 | SEC 13F | PARTIAL | 16개 운용사 21개 SEC 공시 인덱스 확인, 원본 XML 다운로드 실패; 직접 링크 및 수동 스크립트 등록 | 2027-02-01, 원본은 수동 재시도 |

| 2026-12-08 | SEC 13F 대체 출처 | PARTIAL | Duquesne 전체 65행, 다른 15곳 110개 선택 행, 합계 검증 및 CSV 저장. SEC XML/일괄 다운로드 미확보 | 수동 원문 재확인 |

| 2026-12-09 | HBM price / capacity | UPDATED | 102 수치, 12 가격 행, 20 출처; 실제 계약/투입량 비공개, 06.ai 직접 접속 실패. 기존 모형 재검증 필요 | 2026-12-18 수동 |

| 2026-12-09 | DOT-CHECKPOINT | UPDATED | 삼성 IR/Broadcom/Micron/FRED/SEC/TrendForce 공개 일정·요약 재확인, 기존 연구 연결; 나머지 예상 일정은 이관 | 2026-12-10 |

| 2026-12-10 | MEMORY-CYCLE-FLOW | UPDATED/PARTIAL | SK/Micron 계약, TrendForce 12/9 가격, KRX 보도, BIS 원문 재확인; 양사 가치 산식 검산; CapEx/신용/ETF 원자료 미재확인 | 2026-12-10, 2026-12-18 |
