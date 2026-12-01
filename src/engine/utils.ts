/** 引擎通用数学/工具（纯函数） */
export const clamp = (v: number, lo: number, max: number) => Math.max(lo, Math.min(max, v));
export const gaussian = (x: number, peak: number, sigma: number) =>
  Math.exp(-((x - peak) ** 2) / (2 * sigma * sigma));

export function normalizeText(s: string): string {
  return String(s ?? '')
    .replace(/[\uFF01-\uFF5E]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)) // 全角→半角
    .replace(/\u3000/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseYears(input: unknown): number {
  if (typeof input === 'number') return clamp(input, 0, 50);
  const s = normalizeText(String(input ?? ''));
  if (!s) return 0;
  if (/应届|在校|实习/.test(s)) return 0.5;
  const nums = s.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  if (!nums.length) return 0;
  if (nums.length >= 2) return clamp((nums[0] + nums[1]) / 2, 0, 50); // 区间取中值
  return clamp(nums[0], 0, 50);
}

export const SENIORITY_ORDER = ['fresh','junior','mid','senior','expert'] as const;
export type Seniority = typeof SENIORITY_ORDER[number];

export function yearsToSeniority(years: number, map: Record<string, [number, number]>): Seniority {
  for (const level of SENIORITY_ORDER) {
    const band = map[level];
    if (band && years >= band[0] && years < band[1]) return level;
  }
  return years >= 10 ? 'expert' : 'fresh';
}

export function bumpOneLevel(level: Seniority): Seniority {
  const i = SENIORITY_ORDER.indexOf(level);
  return SENIORITY_ORDER[Math.min(i + 1, SENIORITY_ORDER.length - 1)];
}
