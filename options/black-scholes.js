'use strict';
// 유럽형 옵션 기초 계산기 (Black-Scholes-Merton, 연속 배당수익률 q 포함).
// 단위: 가격은 기초자산 통화, r·q·sigma는 연율 소수(0.05 = 5%), t는 연 단위 잔존만기.
// 교육·연구용. 미국형 조기행사, 이산 배당, 변동성 스마일, 거래비용은 반영하지 않는다.

const SQRT_2PI = Math.sqrt(2 * Math.PI);

// 정규분포 PDF/CDF. CDF는 erfc 체비쇼프 근사(Numerical Recipes, 상대오차 < 1.2e-7).
function normPdf(x) {
  return Math.exp(-0.5 * x * x) / SQRT_2PI;
}

function erfc(x) {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
    t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}

function normCdf(x) {
  return 0.5 * erfc(-x / Math.SQRT2);
}

function checkType(type) {
  if (type !== 'call' && type !== 'put') throw new Error(`type must be 'call' or 'put', got ${type}`);
}

function checkInputs({ spot, strike, t, sigma }) {
  if (!(spot > 0)) throw new Error('spot must be > 0');
  if (!(strike > 0)) throw new Error('strike must be > 0');
  if (!(t > 0)) throw new Error('t (years to expiry) must be > 0; use payoff() at expiry');
  if (!(sigma > 0)) throw new Error('sigma must be > 0');
}

function d1d2({ spot, strike, t, r = 0, q = 0, sigma }) {
  checkInputs({ spot, strike, t, sigma });
  const vt = sigma * Math.sqrt(t);
  const d1 = (Math.log(spot / strike) + (r - q + 0.5 * sigma * sigma) * t) / vt;
  return { d1, d2: d1 - vt };
}

// 이론 프리미엄(옵션 1주 기준).
function price(opt) {
  const { type, spot, strike, t, r = 0, q = 0 } = opt;
  checkType(type);
  const { d1, d2 } = d1d2(opt);
  const dfq = Math.exp(-q * t);
  const dfr = Math.exp(-r * t);
  return type === 'call'
    ? spot * dfq * normCdf(d1) - strike * dfr * normCdf(d2)
    : strike * dfr * normCdf(-d2) - spot * dfq * normCdf(-d1);
}

// 그릭스. 관행 단위로 환산:
//   delta: 기초자산 1 변화당 가격 변화, gamma: 기초자산 1 변화당 delta 변화,
//   vega: 변동성 1%p 변화당, theta: 1일(365일 기준) 경과당, rho: 금리 1%p 변화당.
function greeks(opt) {
  const { type, spot, strike, t, r = 0, q = 0, sigma } = opt;
  checkType(type);
  const { d1, d2 } = d1d2(opt);
  const dfq = Math.exp(-q * t);
  const dfr = Math.exp(-r * t);
  const pdf = normPdf(d1);
  const sqrtT = Math.sqrt(t);
  const gamma = (dfq * pdf) / (spot * sigma * sqrtT);
  const vegaAnnual = spot * dfq * pdf * sqrtT;
  const common = -(spot * dfq * pdf * sigma) / (2 * sqrtT);
  let delta, thetaAnnual, rhoAnnual;
  if (type === 'call') {
    delta = dfq * normCdf(d1);
    thetaAnnual = common - r * strike * dfr * normCdf(d2) + q * spot * dfq * normCdf(d1);
    rhoAnnual = strike * t * dfr * normCdf(d2);
  } else {
    delta = -dfq * normCdf(-d1);
    thetaAnnual = common + r * strike * dfr * normCdf(-d2) - q * spot * dfq * normCdf(-d1);
    rhoAnnual = -strike * t * dfr * normCdf(-d2);
  }
  return {
    delta,
    gamma,
    vega: vegaAnnual / 100,
    theta: thetaAnnual / 365,
    rho: rhoAnnual / 100,
  };
}

// 만기 내재가치(옵션 1주 기준).
function payoff(type, strike, spotAtExpiry) {
  checkType(type);
  return type === 'call' ? Math.max(spotAtExpiry - strike, 0) : Math.max(strike - spotAtExpiry, 0);
}

// 한 포지션(leg)의 만기 손익.
// leg = { type: 'call'|'put'|'stock', side: 'long'|'short', strike?, premium (주당, stock은 매입가), quantity = 1, multiplier = 1 }
// 수수료·세금·증거금 이자는 제외.
function legPnlAtExpiry(leg, spotAtExpiry) {
  const { type, side, strike, premium, quantity = 1, multiplier = 1 } = leg;
  if (side !== 'long' && side !== 'short') throw new Error(`side must be 'long' or 'short', got ${side}`);
  const sign = side === 'long' ? 1 : -1;
  const value = type === 'stock' ? spotAtExpiry : payoff(type, strike, spotAtExpiry);
  return sign * (value - premium) * quantity * multiplier;
}

// 여러 leg로 구성한 전략의 만기 손익.
function strategyPnlAtExpiry(legs, spotAtExpiry) {
  return legs.reduce((sum, leg) => sum + legPnlAtExpiry(leg, spotAtExpiry), 0);
}

// 단일 옵션 매수/매도의 손익분기 기초자산 가격(만기 기준).
function breakeven(type, strike, premium) {
  checkType(type);
  return type === 'call' ? strike + premium : strike - premium;
}

// 풋콜 패리티 잔차: C - P - (S e^{-qT} - K e^{-rT}). 이론상 0.
function parityGap({ call, put, spot, strike, t, r = 0, q = 0 }) {
  return call - put - (spot * Math.exp(-q * t) - strike * Math.exp(-r * t));
}

// 시장 프리미엄에서 내재변동성 역산(이분법). 무차익 범위 밖이면 오류.
function impliedVol(opt, marketPrice, { lo = 1e-4, hi = 5, tol = 1e-8, maxIter = 200 } = {}) {
  const f = (s) => price({ ...opt, sigma: s }) - marketPrice;
  let flo = f(lo);
  const fhi = f(hi);
  if (flo > 0 || fhi < 0) throw new Error('market price outside the range implied by sigma in [lo, hi]');
  for (let i = 0; i < maxIter; i++) {
    const mid = 0.5 * (lo + hi);
    const fm = f(mid);
    if (Math.abs(fm) < tol || hi - lo < tol) return mid;
    if ((fm < 0) === (flo < 0)) { lo = mid; flo = fm; } else { hi = mid; }
  }
  return 0.5 * (lo + hi);
}

module.exports = {
  normPdf,
  normCdf,
  price,
  greeks,
  payoff,
  legPnlAtExpiry,
  strategyPnlAtExpiry,
  breakeven,
  parityGap,
  impliedVol,
};
