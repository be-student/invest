import assert from "node:assert/strict";
import { test } from "node:test";

import {
  breakeven,
  greeks,
  impliedVol,
  type Leg,
  legPnlAtExpiry,
  type MarketInputs,
  normCdf,
  type OptionInputs,
  type OptionType,
  parityGap,
  payoff,
  price,
  strategyPnlAtExpiry,
} from "./black-scholes.ts";

function near(actual: number, expected: number, tol: number, message = ""): void {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${message} expected ${String(expected)}, got ${String(actual)}`,
  );
}

const base = {
  spot: 100,
  strike: 100,
  t: 1,
  r: 0.05,
  q: 0,
  sigma: 0.2,
} as const satisfies MarketInputs;
const types: readonly OptionType[] = ["call", "put"];

test("normCdf 기준값", () => {
  near(normCdf(0), 0.5, 1e-7);
  near(normCdf(1.96), 0.9750021, 1e-6);
  near(normCdf(-1), 0.1586553, 1e-6);
});

test("교과서 기준 프리미엄 (S=K=100, r=5%, σ=20%, T=1)", () => {
  near(price({ ...base, type: "call" }), 10.4506, 1e-3, "call");
  near(price({ ...base, type: "put" }), 5.5735, 1e-3, "put");
});

test("Hull 예제 (S=42, K=40, r=10%, σ=20%, T=0.5)", () => {
  const inputs: MarketInputs = { spot: 42, strike: 40, t: 0.5, r: 0.1, sigma: 0.2 };
  near(price({ ...inputs, type: "call" }), 4.76, 5e-3, "call");
  near(price({ ...inputs, type: "put" }), 0.81, 5e-3, "put");
});

test("풋콜 패리티 (배당 포함)", () => {
  const inputs: MarketInputs = { ...base, q: 0.02, strike: 110, t: 0.75 };
  const call = price({ ...inputs, type: "call" });
  const put = price({ ...inputs, type: "put" });
  near(parityGap({ ...inputs, call, put }), 0, 1e-6);
});

test("그릭스가 수치 미분과 일치", () => {
  for (const type of types) {
    const inputs: OptionInputs = { ...base, q: 0.01, type };
    const g = greeks(inputs);
    const h = 1e-3;
    const p = (patch: Partial<MarketInputs>): number => price({ ...inputs, ...patch });
    near(g.delta, (p({ spot: 100 + h }) - p({ spot: 100 - h })) / (2 * h), 1e-5, `${type} delta`);
    near(
      g.gamma,
      (p({ spot: 100 + h }) - 2 * p({}) + p({ spot: 100 - h })) / (h * h),
      1e-3,
      `${type} gamma`,
    );
    near(
      g.vega,
      (p({ sigma: 0.2 + h }) - p({ sigma: 0.2 - h })) / (2 * h) / 100,
      1e-5,
      `${type} vega`,
    );
    near(g.rho, (p({ r: 0.05 + h }) - p({ r: 0.05 - h })) / (2 * h) / 100, 1e-5, `${type} rho`);
    // theta = 시간 경과(잔존만기 감소)에 따른 변화
    near(g.theta, -(p({ t: 1 + h }) - p({ t: 1 - h })) / (2 * h) / 365, 1e-6, `${type} theta`);
  }
});

test("그릭스 부호와 범위", () => {
  const c = greeks({ ...base, type: "call" });
  const p = greeks({ ...base, type: "put" });
  assert.ok(c.delta > 0 && c.delta < 1);
  assert.ok(p.delta < 0 && p.delta > -1);
  near(c.delta - p.delta, 1, 1e-9, "q=0이면 콜델타-풋델타=1");
  near(c.gamma, p.gamma, 1e-12, "감마 동일");
  near(c.vega, p.vega, 1e-12, "베가 동일");
  assert.ok(c.theta < 0, "롱 콜 세타 음수");
});

test("만기 내재가치와 손익분기", () => {
  assert.equal(payoff("call", 100, 120), 20);
  assert.equal(payoff("call", 100, 90), 0);
  assert.equal(payoff("put", 100, 90), 10);
  assert.equal(payoff("put", 100, 120), 0);
  assert.equal(breakeven("call", 100, 5), 105);
  assert.equal(breakeven("put", 100, 5), 95);
});

test("단일 leg 만기 손익 (계약승수 포함)", () => {
  const longCall: Leg = {
    type: "call",
    side: "long",
    strike: 100,
    premium: 5,
    quantity: 2,
    multiplier: 100,
  };
  assert.equal(legPnlAtExpiry(longCall, 120), (20 - 5) * 200);
  assert.equal(legPnlAtExpiry(longCall, 80), -5 * 200, "최대손실 = 프리미엄");
  assert.equal(legPnlAtExpiry(longCall, 105), 0, "손익분기");
  const shortPut: Leg = { type: "put", side: "short", strike: 100, premium: 4 };
  assert.equal(legPnlAtExpiry(shortPut, 110), 4, "최대이익 = 프리미엄");
  assert.equal(legPnlAtExpiry(shortPut, 90), -6);
});

test("전략 손익: 커버드콜과 불 콜 스프레드", () => {
  const coveredCall: readonly Leg[] = [
    { type: "stock", side: "long", entryPrice: 100 },
    { type: "call", side: "short", strike: 110, premium: 3 },
  ];
  assert.equal(strategyPnlAtExpiry(coveredCall, 130), 13, "상단 이익 = 행사가-매입가+프리미엄");
  assert.equal(strategyPnlAtExpiry(coveredCall, 90), -7);

  const bullCall: readonly Leg[] = [
    { type: "call", side: "long", strike: 100, premium: 6 },
    { type: "call", side: "short", strike: 110, premium: 2 },
  ];
  assert.equal(strategyPnlAtExpiry(bullCall, 80), -4, "최대손실 = 순지불");
  assert.equal(strategyPnlAtExpiry(bullCall, 150), 6, "최대이익 = 폭-순지불");
  assert.equal(strategyPnlAtExpiry(bullCall, 104), 0, "손익분기");
});

test("내재변동성 역산", () => {
  for (const type of types) {
    const withoutSigma = { spot: 100, strike: 95, t: 1, r: 0.05, q: 0.01, type };
    const market = price({ ...withoutSigma, sigma: 0.55 });
    near(impliedVol(withoutSigma, market), 0.55, 1e-6, `${type} IV`);
  }
  assert.throws(() => impliedVol({ ...base, type: "call" }, 200), /outside/);
});

test("런타임 입력 검증", () => {
  assert.throws(() => price({ ...base, type: "call", t: 0 }), /t \(years/);
  assert.throws(() => price({ ...base, type: "call", sigma: 0 }), /sigma/);
  assert.throws(() => price({ ...base, type: "call", spot: -1 }), /spot/);
});

test("컴파일 타임 타입 검사", () => {
  // @ts-expect-error 존재하지 않는 옵션 종류는 타입 오류
  assert.throws(() => price({ ...base, type: "straddle" }), /Unexpected/);
  // @ts-expect-error 주식 leg에는 premium이 아니라 entryPrice가 필요
  const badStock: Leg = { type: "stock", side: "long", premium: 100 };
  assert.equal(badStock.type, "stock");
});
