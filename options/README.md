# 옵션 기초 계산기

작성일: 2026-12-20 (KST). 교육·연구용 계산 도구이며 매매 추천이나 자동매매가 아니다. 실제 시세나 개인 포지션은 포함하지 않는다.

AI·반도체 종목 연구에서 옵션을 다룰 때(예: 13F의 콜 보유 해석, 커버드콜·스프레드 손익 검토) 공통으로 쓰는 계산을 한곳에 모았다. TypeScript(strict)로 작성했고, Node.js 22.18+의 타입 제거 실행으로 빌드 없이 바로 돌아간다. 런타임 의존성은 없다.

## 개념 요약

| 용어 | 뜻 |
|---|---|
| 콜(call) | 만기에 행사가(K)로 기초자산을 **살** 권리. 만기 가치 `max(S−K, 0)` |
| 풋(put) | 만기에 행사가로 기초자산을 **팔** 권리. 만기 가치 `max(K−S, 0)` |
| 프리미엄 | 옵션 가격. 매수자가 지불하고 매도자가 받는다. 내재가치 + 시간가치 |
| 손익분기 | 콜 매수 `K + 프리미엄`, 풋 매수 `K − 프리미엄` (만기 기준) |
| 델타 | 기초자산 1 변화당 옵션 가격 변화. 콜 0~1, 풋 −1~0 |
| 감마 | 기초자산 1 변화당 델타 변화. 등가격·만기 임박 시 큼 |
| 베가 | 변동성 1%p 변화당 옵션 가격 변화 |
| 세타 | 하루 경과당 옵션 가격 변화(보통 매수자에게 음수) |
| 로 | 금리 1%p 변화당 옵션 가격 변화 |
| 내재변동성(IV) | 시장 프리미엄을 설명하는 변동성. 모델에 역으로 대입해 구한다 |

13F의 옵션 "보고 가치"는 기초자산 가치이지 프리미엄이 아니다([investor-13f](../wiki/investor-13f.md) 참고). 이 계산기로 대략적인 프리미엄 규모를 별도로 가늠할 수 있지만 실제 행사가·만기는 13F에 나오지 않는다.

## 사용법

```ts
import { impliedVol, price, greeks, strategyPnlAtExpiry, type Leg } from "./options/black-scholes.ts";

const opt = { type: "call", spot: 100, strike: 110, t: 0.25, r: 0.04, q: 0, sigma: 0.5 } as const;
price(opt); // 이론 프리미엄(주당)
greeks(opt); // { delta, gamma, vega(1%p), theta(1일), rho(1%p) }
const { sigma: _, ...market } = opt;
impliedVol(market, 6.2); // 시장가 6.2의 내재변동성

// 커버드콜 만기 손익 (주식 100주 매입가 100, 110 콜 1계약 매도 프리미엄 3)
const coveredCall: readonly Leg[] = [
  { type: "stock", side: "long", entryPrice: 100, quantity: 100 },
  { type: "call", side: "short", strike: 110, premium: 3, multiplier: 100 },
];
strategyPnlAtExpiry(coveredCall, 125); // 1300
```

입력 단위: `t`는 연 단위(90일 ≈ 90/365), `r`·`q`·`sigma`는 소수(5% = 0.05).

`Leg`는 `type`으로 구분하는 유니온 타입이다. 옵션 leg는 `strike`·`premium`, 주식 leg는 `entryPrice`가 필수이며, 잘못 섞으면 컴파일 단계에서 오류가 난다.

## 개발 검사

```sh
npm ci
npm run check   # 포맷 → 타입체크 → 린트 → 테스트를 한 번에
```

| 스크립트 | 내용 |
|---|---|
| `typecheck` | `tsc --noEmit`. `strict`에 `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`, 미사용 변수·인자 금지 등을 더했다 |
| `lint` | ESLint `--max-warnings=0`. typescript-eslint `strictTypeChecked`·`stylisticTypeChecked`, unicorn 추천 규칙, 반환 타입 명시·switch 망라 검사·`strict-boolean-expressions` 등 |
| `format:check` | Prettier |
| `test` | `node --test` (타입 오류를 기대하는 `@ts-expect-error` 테스트 포함) |

GitHub Actions(`.github/workflows/check.yml`)가 PR과 main 푸시마다 같은 검사를 실행한다. 과거 연구 아카이브(`research/`, `scripts/`)는 당시 결과 재현용 원본이라 검사 대상에서 뺐다.

## 가정과 한계

- 유럽형 Black-Scholes-Merton, 연속 배당수익률 `q`. 미국 개별주식 옵션은 대부분 미국형이므로 배당 전 콜 조기행사, 깊은 내가격 풋의 조기행사 가치가 빠진다.
- 변동성은 만기까지 상수. 실제 시장의 변동성 스마일·스큐, 실적 발표 전후 IV 급등락은 반영하지 않는다.
- 만기 손익은 수수료, 세금, 매수·매도 호가 차이, 증거금 이자를 제외한다.
- 정규분포 CDF 근사의 상대오차는 약 1.2e-7로, 연구용 계산에는 충분하다.
- 검증: 교과서 기준값(S=K=100, r=5%, σ=20%, T=1 → 콜 10.4506, 풋 5.5735; Hull 예제 콜 4.76, 풋 0.81), 풋콜 패리티, 그릭스와 수치 미분 비교, 내재변동성 왕복 계산.
