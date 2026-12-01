/** Step8 薪资参考（静态参考，强制 disclaimer） */
import type { SalaryReference, RoleTemplate, SeniorityLevel } from '../contracts';

export function buildSalaryReference(
  role: RoleTemplate, seniority: SeniorityLevel, city: string,
  factors: Record<string, number>
): SalaryReference {
  const band = role.salaryBand[seniority] ?? role.salaryBand.mid;
  const cityFactor = factors[city] ?? 1.0;
  const min = Math.round(band[0] * cityFactor);
  const max = Math.round(band[1] * cityFactor);
  return {
    min, max, median: Math.round((min + max) / 2), seniority, cityFactor,
    source: 'local_template',
    disclaimer: '静态参考值，非实时招聘数据',
  };
}
