/**
 * 静态数据加载层（本期"API 对接层"）。架构 §7.3 / v1.1 C1 / P0 修复。
 * ★ P0：不再把"数据文件顶层有 version"当加载前提——version 由 manifest sidecar 承载。
 */
import type { StaticDataBundle, Manifest } from '../contracts';
import { builtinFallback } from './fixtures/builtinFallback';
import {
  isSkillDictionary, isRoleCatalog, isPlatformConfig,
  isSalaryCityFactors, withEngineConfigDefaults, isManifest,
} from './schemas';

const FILES = {
  skillDictionary: 'data/skill-dictionary.json',
  roleCatalog: 'data/role-catalog.json',
  platforms: 'data/platform-config.json',
  salaryCityFactors: 'data/salary-city-factors.json',
  engineConfig: 'data/engine-config.json',
} as const;

export interface LoadResult {
  data: StaticDataBundle;
  usedFallback: { skillDictionary: boolean; roleCatalog: boolean; platforms: boolean; salaryCityFactors: boolean; engineConfig: boolean };
  manifest: Manifest | null;
}

async function loadOne<T>(
  path: string, guard: (x: unknown) => x is T, fallback: T
): Promise<{ data: T; usedFallback: boolean }> {
  try {
    const res = await fetch(path);
    if (!res.ok) throw new Error(String(res.status));
    const json = await res.json();
    // ★ P0 修复：不检查 json.version；仅形状校验，兼容裸数组与 {data} 双形状
    const payload = (json && typeof json === 'object' && 'data' in json) ? (json as { data: unknown }).data : json;
    if (!guard(payload)) throw new Error('schema');
    return { data: payload as T, usedFallback: false };
  } catch {
    return { data: fallback, usedFallback: true };
  }
}

async function loadManifest(): Promise<Manifest | null> {
  try {
    const res = await fetch('data/manifest.json');
    if (!res.ok) return null;
    const m = await res.json();
    return isManifest(m) ? m : null;
  } catch { return null; }
}

export function versionOf(manifest: Manifest | null, fileName: string): string {
  return manifest?.files?.[fileName]?.version ?? '';
}

export async function loadStaticData(): Promise<LoadResult> {
  const [dict, roles, plats, factors, cfg, manifest] = await Promise.all([
    loadOne(FILES.skillDictionary, isSkillDictionary, builtinFallback.skillDictionary),
    loadOne(FILES.roleCatalog, isRoleCatalog, builtinFallback.roleCatalog),
    loadOne(FILES.platforms, isPlatformConfig, builtinFallback.platforms),
    loadOne(FILES.salaryCityFactors, isSalaryCityFactors, builtinFallback.salaryCityFactors),
    (async () => {
      try {
        const res = await fetch(FILES.engineConfig);
        if (!res.ok) throw new Error();
        const json = await res.json();
        const payload = (json && typeof json === 'object' && 'data' in json) ? (json as { data: unknown }).data : json;
        return { data: withEngineConfigDefaults(payload), usedFallback: false };
      } catch {
        return { data: withEngineConfigDefaults(builtinFallback.engineConfig), usedFallback: true };
      }
    })(),
    loadManifest(),
  ]);

  return {
    data: {
      skillDictionary: dict.data,
      roleCatalog: roles.data,
      platforms: plats.data,
      salaryCityFactors: factors.data,
      engineConfig: cfg.data,
    },
    usedFallback: {
      skillDictionary: dict.usedFallback,
      roleCatalog: roles.usedFallback,
      platforms: plats.usedFallback,
      salaryCityFactors: factors.usedFallback,
      engineConfig: cfg.usedFallback,
    },
    manifest,
  };
}
