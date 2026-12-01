/** 持久化层：localStorage 版本化读写、迁移、清除（架构 4.8 冻结 Key） */
import type { UserProfile, Preferences, CustomJobSource } from '../contracts';
import { createEmptyProfile } from '../contracts';

export const KEYS = {
  profile: 'jobmatch.profile.v1',
  settings: 'jobmatch.settings.v1',
  llmkey: 'jobmatch.llmkey.v1',
  cache: 'jobmatch.cache.v1',
  backup: 'jobmatch.profile.backup',
  customSource: 'jobmatch.custom-source.v1',
} as const;

function migrateProfile(raw: Record<string, unknown>): UserProfile {
  const base = createEmptyProfile();
  const merged = { ...base, ...raw } as UserProfile;
  merged.schemaVersion = 1;
  merged.basics = { ...base.basics, ...(raw.basics as object ?? {}) } as UserProfile['basics'];
  merged.preferences = { ...base.preferences, ...(raw.preferences as object ?? {}) } as Preferences;
  merged.experiences = Array.isArray(raw.experiences) ? raw.experiences : [];
  merged.skills = Array.isArray(raw.skills) ? raw.skills : [];
  merged.updatedAt = new Date().toISOString();
  return merged;
}

export function loadProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(KEYS.profile);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (obj?.schemaVersion === 1 && obj.basics && Array.isArray(obj.skills)) return obj as UserProfile;
    // 版本不匹配 → 迁移
    const migrated = migrateProfile(obj);
    saveProfile(migrated);
    return migrated;
  } catch {
    try {
      const broken = localStorage.getItem(KEYS.profile);
      if (broken) localStorage.setItem(KEYS.backup, broken);
    } catch { /* ignore */ }
    return null;
  }
}

export function saveProfile(p: UserProfile): void {
  p.updatedAt = new Date().toISOString();
  localStorage.setItem(KEYS.profile, JSON.stringify(p));
}

export function clearAllData(): void {
  for (const k of Object.values(KEYS)) localStorage.removeItem(k);
}

export function loadSettings(): Partial<Preferences> {
  try { return JSON.parse(localStorage.getItem(KEYS.settings) ?? '{}'); } catch { return {}; }
}
export function saveSettings(s: Partial<Preferences>): void {
  localStorage.setItem(KEYS.settings, JSON.stringify(s));
}

// LLM Key 单独存放，导出时不含
export function loadLLMKey(): string { return localStorage.getItem(KEYS.llmkey) ?? ''; }
export function saveLLMKey(key: string): void {
  if (key) localStorage.setItem(KEYS.llmkey, key); else localStorage.removeItem(KEYS.llmkey);
}

// 授权职位 API：凭证仅存本机，不随导出/导入带走
const DEFAULT_CUSTOM_SOURCE: CustomJobSource = {
  enabled: false, name: '授权职位 API', endpoint: '', token: '',
  attribution: '数据来源：你配置的授权职位 API', attributionUrl: '',
};
export function loadCustomSource(): CustomJobSource {
  try {
    return { ...DEFAULT_CUSTOM_SOURCE, ...JSON.parse(localStorage.getItem(KEYS.customSource) ?? '{}') };
  } catch { return { ...DEFAULT_CUSTOM_SOURCE }; }
}
export function saveCustomSource(c: CustomJobSource): void {
  localStorage.setItem(KEYS.customSource, JSON.stringify(c));
}

export interface TransferResult { ok: boolean; error?: string; }
export function exportProfile(includeKey = false): string {
  const payload: Record<string, unknown> = { profile: loadProfile(), settings: loadSettings() };
  if (includeKey) payload.llmKey = loadLLMKey(); // 默认不含 Key
  return JSON.stringify(payload, null, 2);
}
export function importProfile(json: string): TransferResult {
  try {
    const obj = JSON.parse(json);
    if (!obj || typeof obj !== 'object') return { ok: false, error: '文件格式不正确' };
    const profile = obj.profile ?? obj;
    if (!profile.basics || !Array.isArray(profile.skills)) return { ok: false, error: '缺少必要字段' };
    const p = profile.schemaVersion === 1 ? profile as UserProfile : migrateProfile(profile);
    saveProfile(p);
    if (obj.settings) saveSettings(obj.settings);
    if (typeof obj.llmKey === 'string') saveLLMKey(obj.llmKey);
    return { ok: true };
  } catch {
    return { ok: false, error: 'JSON 解析失败' };
  }
}
