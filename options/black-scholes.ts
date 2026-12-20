// 유럽형 옵션 기초 계산기 (Black-Scholes-Merton, 연속 배당수익률 q 포함).
// 단위: 가격은 기초자산 통화, r·q·sigma는 연율 소수(0.05 = 5%), t는 연 단위 잔존만기.
// 교육·연구용. 미국형 조기행사, 이산 배당, 변동성 스마일, 거래비용은 반영하지 않는다.

export type OptionType = "call" | "put";
export type Side = "long" | "short";

/** 가격 결정에 필요한 시장 입력값. */
export interface MarketInputs {
  /** 기초자산 현재가 (> 0) */
  readonly spot: number;
  /** 행사가 (> 0) */
  readonly strike: number;
  /** 잔존만기, 연 단위 (> 0). 90일 ≈ 90 / 365 */
  readonly t: number;
  /** 무위험 이자율, 연속복리 소수. 기본 0 */
  readonly r?: number;
  /** 연속 배당수익률, 소수. 기본 0 */
  readonly q?: number;
  /** 연율 변동성, 소수 (> 0) */
  readonly sigma: number;
}

export interface OptionInputs extends MarketInputs {
  readonly type: OptionType;
}

export interface Greeks {
  /** 기초자산 1 변화당 가격 변화 */
  readonly delta: number;
  /** 기초자산 1 변화당 delta 변화 */
  readonly gamma: number;
  /** 변동성 1%p 변화당 가격 변화 */
  readonly vega: number;
  /** 1일(365일 기준) 경과당 가격 변화 */
  readonly theta: number;
  /** 금리 1%p 변화당 가격 변화 */
  readonly rho: number;
}

interface LegBase {
  readonly side: Side;
  /** 수량(계약 또는 주식 수). 기본 1 */
  readonly quantity?: number;
  /** 계약승수(예: 미국 주식옵션 100). 기본 1 */
  readonly multiplier?: number;
}

export interface OptionLeg extends LegBase {
  readonly type: OptionType;
  readonly strike: number;
  /** 주당 프리미엄 */
  readonly premium: number;
}

export interface StockLeg extends LegBase {
  readonly type: "stock";
  /** 주당 매입(매도) 가격 */
  readonly entryPrice: number;
}

export type Leg = OptionLeg | StockLeg;

export interface ImpliedVolSearch {
  readonly lo: number;
  readonly hi: number;
  readonly tol: number;
  readonly maxIter: number;
}

const SQRT_2PI = Math.sqrt(2 * Math.PI);
const DAYS_PER_YEAR = 365;
const PERCENT = 100;

const DEFAULT_IV_SEARCH: ImpliedVolSearch = { lo: 1e-4, hi: 5, tol: 1e-8, maxIter: 200 };

function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}

/** 표준정규분포 확률밀도함수. */
export function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / SQRT_2PI;
}

// erfc 체비쇼프 근사 계수(Horner 순서: c0 + u·(c1 + u·(…))).
const ERFC_COEFFICIENTS = [
  -1.26551223, 1.00002368, 0.37409196, 0.09678418, -0.18628806, 0.27886807, -1.13520398, 1.48851587,
  -0.82215223, 0.17087277,
] as const;

// erfc 체비쇼프 근사(Numerical Recipes, 상대오차 < 1.2e-7).
function erfc(x: number): number {
  const z = Math.abs(x);
  const u = 1 / (1 + 0.5 * z);
  const poly = ERFC_COEFFICIENTS.reduceRight((accumulator, c) => c + u * accumulator, 0);
  const result = u * Math.exp(-z * z + poly);
  return x >= 0 ? result : 2 - result;
}

/** 표준정규분포 누적분포함수. */
export function normCdf(x: number): number {
  return 0.5 * erfc(-x / Math.SQRT2);
}

function validate({ spot, strike, t, sigma }: MarketInputs): void {
  if (!(spot > 0)) {
    throw new RangeError("spot must be > 0");
  }
  if (!(strike > 0)) {
    throw new RangeError("strike must be > 0");
  }
  if (!(t > 0)) {
    throw new RangeError("t (years to expiry) must be > 0; use payoff() at expiry");
  }
  if (!(sigma > 0)) {
    throw new RangeError("sigma must be > 0");
  }
}

interface Terms {
  readonly d1: number;
  readonly d2: number;
  readonly dfq: number;
  readonly dfr: number;
  readonly r: number;
  readonly q: number;
}

function terms(inputs: MarketInputs): Terms {
  validate(inputs);
  const { spot, strike, t, sigma, r = 0, q = 0 } = inputs;
  const vt = sigma * Math.sqrt(t);
  const d1 = (Math.log(spot / strike) + (r - q + 0.5 * sigma * sigma) * t) / vt;
  return { d1, d2: d1 - vt, dfq: Math.exp(-q * t), dfr: Math.exp(-r * t), r, q };
}

/** 이론 프리미엄(옵션 1주 기준). */
export function price(inputs: OptionInputs): number {
  const { type, spot, strike } = inputs;
  const { d1, d2, dfq, dfr } = terms(inputs);
  switch (type) {
    case "call": {
      return spot * dfq * normCdf(d1) - strike * dfr * normCdf(d2);
    }
    case "put": {
      return strike * dfr * normCdf(-d2) - spot * dfq * normCdf(-d1);
    }
    default: {
      return assertNever(type);
    }
  }
}

/** 그릭스. vega·rho는 1%p, theta는 1일 기준으로 환산한다. */
export function greeks(inputs: OptionInputs): Greeks {
  const { type, spot, strike, t, sigma } = inputs;
  const { d1, d2, dfq, dfr, r, q } = terms(inputs);
  const pdf = normPdf(d1);
  const sqrtT = Math.sqrt(t);
  const gamma = (dfq * pdf) / (spot * sigma * sqrtT);
  const vega = (spot * dfq * pdf * sqrtT) / PERCENT;
  const decay = -(spot * dfq * pdf * sigma) / (2 * sqrtT);

  switch (type) {
    case "call": {
      return {
        delta: dfq * normCdf(d1),
        gamma,
        vega,
        theta:
          (decay - r * strike * dfr * normCdf(d2) + q * spot * dfq * normCdf(d1)) / DAYS_PER_YEAR,
        rho: (strike * t * dfr * normCdf(d2)) / PERCENT,
      };
    }
    case "put": {
      return {
        delta: -dfq * normCdf(-d1),
        gamma,
        vega,
        theta:
          (decay + r * strike * dfr * normCdf(-d2) - q * spot * dfq * normCdf(-d1)) / DAYS_PER_YEAR,
        rho: (-strike * t * dfr * normCdf(-d2)) / PERCENT,
      };
    }
    default: {
      return assertNever(type);
    }
  }
}

/** 만기 내재가치(옵션 1주 기준). */
export function payoff(type: OptionType, strike: number, spotAtExpiry: number): number {
  switch (type) {
    case "call": {
      return Math.max(spotAtExpiry - strike, 0);
    }
    case "put": {
      return Math.max(strike - spotAtExpiry, 0);
    }
    default: {
      return assertNever(type);
    }
  }
}

function sideSign(side: Side): 1 | -1 {
  switch (side) {
    case "long": {
      return 1;
    }
    case "short": {
      return -1;
    }
    default: {
      return assertNever(side);
    }
  }
}

/** 한 포지션(leg)의 만기 손익. 수수료·세금·증거금 이자는 제외한다. */
export function legPnlAtExpiry(leg: Leg, spotAtExpiry: number): number {
  const units = (leg.quantity ?? 1) * (leg.multiplier ?? 1);
  const perUnit =
    leg.type === "stock"
      ? spotAtExpiry - leg.entryPrice
      : payoff(leg.type, leg.strike, spotAtExpiry) - leg.premium;
  return sideSign(leg.side) * perUnit * units;
}

/** 여러 leg로 구성한 전략의 만기 손익. */
export function strategyPnlAtExpiry(legs: readonly Leg[], spotAtExpiry: number): number {
  return legs.reduce((sum, leg) => sum + legPnlAtExpiry(leg, spotAtExpiry), 0);
}

/** 단일 옵션 매수의 만기 손익분기 기초자산 가격. */
export function breakeven(type: OptionType, strike: number, premium: number): number {
  switch (type) {
    case "call": {
      return strike + premium;
    }
    case "put": {
      return strike - premium;
    }
    default: {
      return assertNever(type);
    }
  }
}

export interface ParityInputs extends Omit<MarketInputs, "sigma"> {
  readonly call: number;
  readonly put: number;
}

/** 풋콜 패리티 잔차: C − P − (S·e^{−qT} − K·e^{−rT}). 이론상 0. */
export function parityGap({ call, put, spot, strike, t, r = 0, q = 0 }: ParityInputs): number {
  return call - put - (spot * Math.exp(-q * t) - strike * Math.exp(-r * t));
}

/** 시장 프리미엄에서 내재변동성 역산(이분법). 탐색 범위로 설명되지 않는 가격이면 오류. */
export function impliedVol(
  inputs: Omit<OptionInputs, "sigma">,
  marketPrice: number,
  search: Partial<ImpliedVolSearch> = {},
): number {
  const { tol, maxIter, ...bounds } = { ...DEFAULT_IV_SEARCH, ...search };
  let { lo, hi } = bounds;
  const gap = (sigma: number): number => price({ ...inputs, sigma }) - marketPrice;
  let gapLo = gap(lo);
  if (gapLo > 0 || gap(hi) < 0) {
    throw new RangeError("market price outside the range implied by sigma in [lo, hi]");
  }
  for (let index = 0; index < maxIter; index++) {
    const mid = 0.5 * (lo + hi);
    const gapMid = gap(mid);
    if (Math.abs(gapMid) < tol || hi - lo < tol) {
      return mid;
    }
    if (gapMid < 0 === gapLo < 0) {
      lo = mid;
      gapLo = gapMid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}
