export const PROFILE_SAMPLES = 48;

const INNER_STEPS = 12;
const TOP_STEPS = 6;
const OUTER_STEPS = 24;
const BOTTOM_STEPS = 6;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(val) {
  return Math.max(0, Math.min(1, val));
}

function evalInnerU(shape, v) {
  const s = 2 * v;
  if (shape === 'comfort') {
    return 0.18 * s * s;
  }
  return 0.04 * Math.pow(Math.abs(s), 4);
}

function evalOuterPoint(shape, t) {
  const v = 0.5 - t;
  const a = Math.abs(v);
  switch (shape) {
    case 'flat': {
      let u = 1.0;
      if (a > 0.42) {
        const edgeT = (a - 0.42) / 0.08;
        u = 1.0 - 0.08 * edgeT * edgeT;
      }
      return { u, v };
    }
    case 'domed':
      return { u: 0.30 + 0.70 * Math.cos(v * Math.PI), v };
    case 'comfort':
      return { u: 0.42 + 0.58 * Math.cos(v * Math.PI), v };
    case 'beveled': {
      let u = 1.0;
      if (a > 0.25) {
        const bevelT = (a - 0.25) / 0.25;
        u = lerp(1.0, 0.58, bevelT);
      }
      return { u, v };
    }
    case 'knife-edge': {
      const eps = 0.0016;
      const apexDist = Math.sqrt(a * a + eps);
      const maxDist = Math.sqrt(0.25 + eps);
      const peakFactor = 1 - (apexDist - Math.sqrt(eps)) / (maxDist - Math.sqrt(eps));
      return { u: 0.26 + 0.74 * clamp01(peakFactor), v };
    }
    case 'concave': {
      const s = 2 * v;
      return { u: 0.58 + 0.42 * s * s, v };
    }
    default:
      return { u: 0.30 + 0.70 * Math.cos(v * Math.PI), v };
  }
}

const profileCache = new Map();

export function sampleProfile(shape) {
  const key = shape || 'domed';
  if (profileCache.has(key)) {
    return profileCache.get(key);
  }

  const points = [];
  const innerBottomU = evalInnerU(key, -0.5);
  const innerTopU = evalInnerU(key, 0.5);
  const outerTop = evalOuterPoint(key, 0);
  const outerBottom = evalOuterPoint(key, 1);

  for (let i = 0; i < INNER_STEPS; i++) {
    const t = i / INNER_STEPS;
    const v = lerp(-0.5, 0.5, t);
    points.push({ u: evalInnerU(key, v), v });
  }
  for (let i = 0; i < TOP_STEPS; i++) {
    const t = i / TOP_STEPS;
    points.push({ u: lerp(innerTopU, outerTop.u, t), v: lerp(0.5, outerTop.v, t) });
  }
  for (let i = 0; i < OUTER_STEPS; i++) {
    const t = i / OUTER_STEPS;
    points.push(evalOuterPoint(key, t));
  }
  for (let i = 0; i < BOTTOM_STEPS; i++) {
    const t = i / BOTTOM_STEPS;
    points.push({ u: lerp(outerBottom.u, innerBottomU, t), v: lerp(outerBottom.v, -0.5, t) });
  }

  profileCache.set(key, points);
  return points;
}

export function evaluateOuterProfile(shape, v) {
  const clampedV = Math.max(-0.5, Math.min(0.5, v));
  return evalOuterPoint(shape || 'domed', 0.5 - clampedV);
}

export function evaluateInnerProfile(shape, v) {
  const clampedV = Math.max(-0.5, Math.min(0.5, v));
  return { u: evalInnerU(shape || 'domed', clampedV), v: clampedV };
}
