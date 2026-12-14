import {
  CorrelationCell,
  DashboardFilters,
  DepartmentRecord,
  Language,
  MetricDefinition,
  SmartInsight,
} from '../types/equity';
import { extractDepartmentMetric, mean } from '../utils/analytics';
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

  // Peak cross-family correlation
  let peakPair: { r: number; label: string; n: number } | null = null;
  for (let i = 0; i < metrics.length; i++) {
    for (let j = i + 1; j < metrics.length; j++) {
      const mx = metrics[i];
      const my = metrics[j];
      if (mx.family === my.family) continue;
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
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
    >
      <div className="p-4">
        <div className="text-xs font-medium text-slate-500">
          {t(lang, 'Organizations in Scope', 'Organisations analysées')}
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-semibold text-[#0F1D2E] tabular-nums">
            {departments.length}
          </span>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {totalEmployees.toLocaleString()} {t(lang, 'core staff', 'employés')}
          </span>
        </div>
        <div className="mt-1 text-xs text-slate-500">
          {t(lang, 'Reference year', 'Année de référence')} {filters.year} · {grpShort}
        </div>
      </div>

      <div className="p-4">
        <div className="text-xs font-medium text-slate-500">
          {t(lang, 'Strongest Cross-Dataset Link', 'Corrélation inter-jeux max.')}
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span
            className={`font-mono text-2xl font-semibold tabular-nums ${
              peakPair && Math.abs(peakPair.r) >= 0.45 ? 'text-[#0F2942]' : 'text-slate-700'
            }`}
          >
            {peakPair ? `${peakPair.r > 0 ? '+' : ''}${peakPair.r.toFixed(2)}` : '—'}
          </span>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {peakPair ? `n = ${peakPair.n}` : t(lang, 'Need n ≥ 8', 'n ≥ 8 requis')}
          </span>
        </div>
        <div className="mt-1 text-xs text-slate-500 truncate" title={peakPair?.label || ''}>
          {peakPair ? peakPair.label : t(lang, 'Adjust filters to broaden sample', 'Élargir le filtre')}
        </div>
      </div>

      <div className="p-4">
        <div className="text-xs font-medium text-slate-500">
          {t(lang, 'Mean Discrimination & Staffing Bias', 'Discrimination et préjugés moy.')}
        </div>
        <div className="mt-1 flex items-baseline gap-3">
          <span className="font-mono text-2xl font-semibold text-[#B91C1C] tabular-nums">
            {avgQ65 !== null ? `${avgQ65.toFixed(1)}%` : '—'}
          </span>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Q65 · {avgSta14a !== null ? `${avgSta14a.toFixed(1)}% STA_14A` : 'SNPS n/a'}
          </span>
        </div>
        <div className="mt-1 text-xs text-slate-500">
          {t(
            lang,
            `PSES 2024 (${q65Vals.length} orgs) · SNPS 2025 (${sta14aVals.length} orgs)`,
            `SAFF 2024 (${q65Vals.length} org.) · SDIP 2025 (${sta14aVals.length} org.)`
          )}
        </div>
      </div>

      <div className="p-4">
        <div className="text-xs font-medium text-slate-500">
          {t(lang, 'Automated Barrier Signals', 'Signaux d’obstacles détectés')}
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-mono text-2xl font-semibold text-[#0F1D2E] tabular-nums">
            {insights.length}
          </span>
          <span className="text-xs text-slate-600 font-mono tabular-nums">
            {criticalCount > 0
              ? t(lang, `${criticalCount} high-severity`, `${criticalCount} critiques`)
              : t(lang, 'all reviewed', 'analysés')}
          </span>
        </div>
        <div className="mt-1 text-xs text-slate-500">
          {t(lang, 'Pearson r · z-score outliers · branch spikes', 'Pearson r · anomalies z · pics directions')}
        </div>
      </div>
    </section>
  );
}
