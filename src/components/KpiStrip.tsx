import {
  CorrelationCell,
  DashboardFilters,
  DepartmentRecord,
  Language,
  MetricDefinition,
  SmartInsight,
} from '../types/equity';
import { extractDepartmentMetric, isTautologicalPair, mean } from '../utils/analytics';
import { describeCorrelationPlain } from '../utils/chartBuilder';
import { getGroupLabel, t } from '../utils/i18n';

interface KpiStripProps {
  departments: DepartmentRecord[];
  filters: DashboardFilters;
  matrix: Record<string, CorrelationCell>;
  metrics: MetricDefinition[];
  insights: SmartInsight[];
  lang: Language;
}

export function KpiStrip({
  departments,
  filters,
  matrix,
  metrics,
  insights,
  lang,
}: KpiStripProps) {
  const totalEmployees = departments.reduce((sum, d) => sum + (d.employees || 0), 0);

  const q65Vals = departments
    .map((d) => extractDepartmentMetric(d, 'pses_q65', filters.identityGroup, filters.year))
    .filter((v): v is number => v !== null);
  const avgQ65 = mean(q65Vals);

  const sta14aVals = departments
    .map((d) => extractDepartmentMetric(d, 'snps_sta14a', filters.identityGroup, filters.year))
    .filter((v): v is number => v !== null);
  const avgSta14a = mean(sta14aVals);

  let peakPair: { r: number; label: string; n: number } | null = null;
  for (let i = 0; i < metrics.length; i++) {
    for (let j = i + 1; j < metrics.length; j++) {
      const mx = metrics[i];
      const my = metrics[j];
      if (mx.family === my.family) continue;
      if (isTautologicalPair(mx.id, my.id)) continue;
      const cell = matrix[`${mx.id}__${my.id}`];
      if (cell && cell.r !== null && cell.n >= 8) {
        if (!peakPair || Math.abs(cell.r) > Math.abs(peakPair.r)) {
          peakPair = {
            r: cell.r,
            n: cell.n,
            label:
              lang === 'fr'
                ? `${mx.shortLabelFr} × ${my.shortLabelFr}`
                : `${mx.shortLabel} × ${my.shortLabel}`,
          };
        }
      }
    }
  }

  const criticalCount = insights.filter((i) => i.severity === 'critical').length;
  const grpShort = getGroupLabel(filters.identityGroup, lang, true);

  return (
    <section
      aria-label={t(lang, 'Summary indicators', 'Indicateurs clés')}
      className="grid grid-cols-2 lg:grid-cols-4 gc-card overflow-hidden"
    >
      <div className="p-3 sm:p-4 border-b border-r lg:border-b-0 border-[#d3e1ed] min-w-0">
        <div className="text-[11px] sm:text-xs font-semibold text-[#486174] leading-snug">
          {t(lang, 'Organizations in scope', 'Organisations analysées')}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
          <span className="text-xl sm:text-2xl font-bold text-[#173044] tabular-nums">
            {departments.length}
          </span>
          <span className="text-[11px] sm:text-xs text-[#486174] tabular-nums">
            {totalEmployees.toLocaleString()} {t(lang, 'employees', 'employés')}
          </span>
        </div>
        <div className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#486174] truncate">
          {t(lang, 'GC Equity · ', 'Équité-GC · ')}{filters.year} · {grpShort}
        </div>
      </div>

      <div className="p-3 sm:p-4 border-b lg:border-b-0 lg:border-r border-[#d3e1ed] min-w-0">
        <div className="text-[11px] sm:text-xs font-semibold text-[#486174] leading-snug">
          {t(lang, 'Strongest pattern across datasets', 'Lien le plus fort entre jeux')}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
          <span
            className={`text-lg sm:text-xl font-bold ${
              peakPair && Math.abs(peakPair.r) >= 0.45 ? 'text-[#0a5795]' : 'text-[#173044]'
            }`}
          >
            {peakPair ? describeCorrelationPlain(peakPair.r, lang) : '—'}
          </span>
          <span className="text-[11px] sm:text-xs text-[#486174] tabular-nums">
            {peakPair
              ? `r = ${peakPair.r > 0 ? '+' : ''}${peakPair.r.toFixed(2)} · ${peakPair.n} ${t(lang, 'orgs', 'org.')}`
              : t(lang, '8+ orgs needed', '8+ org. requis')}
          </span>
        </div>
        <div className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#486174] truncate" title={peakPair?.label || ''}>
          {peakPair ? peakPair.label : t(lang, 'Broaden filters', 'Élargir le filtre')}
        </div>
      </div>

      <div className="p-3 sm:p-4 border-r border-[#d3e1ed] min-w-0">
        <div className="text-[11px] sm:text-xs font-semibold text-[#486174] leading-snug">
          {t(lang, 'Dept avg: discrimination & hiring bias', 'Moy. min. : discrimination et dotation')}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
          <span className="text-xl sm:text-2xl font-bold text-[#9c3442] tabular-nums">
            {avgQ65 !== null ? `${avgQ65.toFixed(1)}%` : '—'}
          </span>
          <span className="text-[11px] sm:text-xs text-[#486174] tabular-nums">
            {avgSta14a !== null
              ? `${avgSta14a.toFixed(1)}% ${t(lang, 'hiring bias', 'biais dotation')}`
              : t(lang, 'n/a', 's.o.')}
          </span>
        </div>
        <div className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#486174] truncate">
          {t(
            lang,
            `Avg of ${q65Vals.length} orgs (2024) · ${sta14aVals.length} orgs (2025)`,
            `Moy. sur ${q65Vals.length} org. (2024) · ${sta14aVals.length} org. (2025)`
          )}
        </div>
      </div>

      <div className="p-3 sm:p-4 min-w-0">
        <div className="text-[11px] sm:text-xs font-semibold text-[#486174] leading-snug">
          {t(lang, 'Key barrier signals', 'Signaux d’obstacles relevés')}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
          <span className="text-xl sm:text-2xl font-bold text-[#173044] tabular-nums">
            {insights.length}
          </span>
          <span className="text-[11px] sm:text-xs text-[#9c3442] font-semibold tabular-nums">
            {criticalCount > 0
              ? t(lang, `${criticalCount} high priority`, `${criticalCount} prioritaires`)
              : t(lang, 'reviewed', 'analysés')}
          </span>
        </div>
        <div className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#486174] truncate">
          {t(
            lang,
            'Cross-dataset · orgs · branches',
            'Liens · ministères · directions'
          )}
        </div>
      </div>
    </section>
  );
}
