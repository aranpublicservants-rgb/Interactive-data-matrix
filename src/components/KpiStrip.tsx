import {
  CorrelationCell,
  DashboardFilters,
  DepartmentRecord,
  Language,
  MetricDefinition,
  SmartInsight,
} from '../types/equity';
import { extractDepartmentMetric, isTautologicalPair } from '../utils/analytics';
import { describeCorrelationPlain } from '../utils/chartBuilder';
import { formatCorr, formatInt, formatPct, getGroupLabel, t } from '../utils/i18n';
import {
  computePairDiagnostics,
  MEASURE_REGISTRY,
  summarizeOrganizationDistribution,
} from '../utils/measureRegistry';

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
  const cpaDepts = departments.filter((d) => typeof d.employees === 'number' && d.employees > 0);
  const totalEmployees = cpaDepts.reduce((sum, d) => sum + (d.employees || 0), 0);
  const nonCpaCount = departments.length - cpaDepts.length;

  const q65Dist = summarizeOrganizationDistribution(departments, (d) =>
    extractDepartmentMetric(d, 'pses_q65', filters.identityGroup, filters.year)
  );
  const sta14aDist = summarizeOrganizationDistribution(departments, (d) =>
    extractDepartmentMetric(d, 'snps_sta14a', filters.identityGroup, filters.year)
  );

  // Align headline with strongest overall matrix association (non-tautological) + also surface strongest cross-survey link
  let overallPeak: { r: number; label: string; n: number; passesFdr: boolean } | null = null;
  let crossPeak: { r: number; label: string; n: number } | null = null;

  for (let i = 0; i < metrics.length; i++) {
    for (let j = i + 1; j < metrics.length; j++) {
      const mx = metrics[i];
      const my = metrics[j];
      if (isTautologicalPair(mx.id, my.id)) continue;
      const cell = matrix[`${mx.id}__${my.id}`];
      if (!cell || cell.r === null || cell.n < 8) continue;

      const label =
        lang === 'fr'
          ? `${mx.shortLabelFr} × ${my.shortLabelFr}`
          : `${mx.shortLabel} × ${my.shortLabel}`;

      if (!overallPeak || Math.abs(cell.r) > Math.abs(overallPeak.r)) {
        const diag = computePairDiagnostics(cell, matrix, metrics);
        overallPeak = { r: cell.r, n: cell.n, label, passesFdr: diag.passesFdr05 };
      }
      if (mx.family !== my.family) {
        if (!crossPeak || Math.abs(cell.r) > Math.abs(crossPeak.r)) {
          crossPeak = { r: cell.r, n: cell.n, label };
        }
      }
    }
  }

  const criticalCount = insights.filter((i) => i.severity === 'critical').length;
  const grpShort = getGroupLabel(filters.identityGroup, lang, true);
  const publishedOverallQ65 =
    filters.identityGroup === 'all' ? MEASURE_REGISTRY.pses_q65.publishedOverallPct : null;

  return (
    <section
      aria-label={t(lang, 'Summary indicators', 'Indicateurs clés')}
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gc-card overflow-hidden"
    >
      {/* Tile 1: Explicit Universe & Survey Years (never blended invisibly) */}
      <div className="p-3 sm:p-4 border-b sm:border-r lg:border-b-0 border-[#d3e1ed] min-w-0">
        <div className="text-[11px] sm:text-xs font-semibold text-[#486174] leading-snug">
          {t(lang, 'Organizations & universes', 'Organisations et univers')}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
          <span className="text-xl sm:text-2xl font-bold text-[#173044] tabular-nums">
            {formatInt(departments.length, lang)}
          </span>
          <span className="text-[11px] sm:text-xs text-[#486174] tabular-nums">
            {t(
              lang,
              `${formatInt(totalEmployees, 'en')} CPA staff (${cpaDepts.length} orgs)`,
              `${formatInt(totalEmployees, 'fr')} APC (${cpaDepts.length} org.)`
            )}
          </span>
        </div>
        <div className="mt-1 text-[11px] text-[#486174] leading-snug">
          {t(
            lang,
            `EE ${filters.year} · PSES 2024 (${q65Dist.orgCount}) · SNPS 2025 (${sta14aDist.orgCount})${nonCpaCount > 0 ? ` · ${nonCpaCount} separate agencies` : ''}`,
            `Effectif ${filters.year} · SAFF 2024 (${q65Dist.orgCount}) · SDNP 2025 (${sta14aDist.orgCount})${nonCpaCount > 0 ? ` · ${nonCpaCount} org. distincts` : ''}`
          )}
        </div>
      </div>

      {/* Tile 2: Strongest Matrix Pattern (aligned with matrix, with FDR status & cross-survey note) */}
      <div className="p-3 sm:p-4 border-b lg:border-b-0 lg:border-r border-[#d3e1ed] min-w-0">
        <div className="text-[11px] sm:text-xs font-semibold text-[#486174] leading-snug">
          {t(lang, 'Strongest matrix association (org-level)', 'Lien le plus fort de la matrice')}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
          <span
            className={`text-lg sm:text-xl font-bold ${
              overallPeak && Math.abs(overallPeak.r) >= 0.45 ? 'text-[#0a5795]' : 'text-[#173044]'
            }`}
          >
            {overallPeak ? describeCorrelationPlain(overallPeak.r, lang) : '—'}
          </span>
          <span className="text-[11px] sm:text-xs text-[#486174] tabular-nums">
            {overallPeak
              ? `r = ${formatCorr(overallPeak.r, lang)} · n = ${overallPeak.n}${
                  overallPeak.passesFdr
                    ? lang === 'fr'
                      ? ' · FDR ≤ 0,05'
                      : ' · FDR ≤ 0.05'
                    : ''
                }`
              : t(lang, '8+ orgs needed', '8+ org. requis')}
          </span>
        </div>
        <div className="mt-0.5 text-[11px] text-[#173044] font-medium truncate" title={overallPeak?.label || ''}>
          {overallPeak ? overallPeak.label : t(lang, 'Broaden filters', 'Élargir le filtre')}
        </div>
        {crossPeak && crossPeak.label !== overallPeak?.label && (
          <div className="mt-0.5 text-[10px] text-[#486174] truncate" title={crossPeak.label}>
            {t(
              lang,
              `Cross-survey peak: r = ${formatCorr(crossPeak.r, 'en')} (${crossPeak.label})`,
              `Pic inter-sondages : r = ${formatCorr(crossPeak.r, 'fr')} (${crossPeak.label})`
            )}
          </div>
        )}
      </div>

      {/* Tile 3: Employee-Weighted vs Unweighted Department Distribution + Small-Org 0% Disclosure */}
      <div className="p-3 sm:p-4 border-b sm:border-b-0 sm:border-r border-[#d3e1ed] min-w-0">
        <div className="text-[11px] sm:text-xs font-semibold text-[#486174] leading-snug">
          {t(lang, 'Discrimination (PSES 2024) & Hiring (SNPS 2025)', 'Discrimination (SAFF 2024) et dotation (SDNP 2025)')}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
          <span className="text-xl sm:text-2xl font-bold text-[#9c3442] tabular-nums">
            {publishedOverallQ65 !== null
              ? formatPct(publishedOverallQ65, lang, 0)
              : q65Dist.weightedMean !== null
              ? formatPct(q65Dist.weightedMean, lang, 1)
              : q65Dist.unweightedMean !== null
              ? formatPct(q65Dist.unweightedMean, lang, 1)
              : '—'}
          </span>
          <span className="text-[11px] sm:text-xs text-[#486174] tabular-nums">
            {publishedOverallQ65 !== null
              ? t(lang, 'weighted overall', 'global pondéré')
              : q65Dist.weightedMean !== null
              ? t(lang, 'emp.-weighted', 'pond. effectif')
              : t(lang, 'unweighted', 'non pond.')}
            {sta14aDist.weightedMean !== null
              ? ` · ${formatPct(sta14aDist.weightedMean, lang, 1)} ${t(lang, 'hiring bias', 'dotation')}`
              : ''}
          </span>
        </div>
        <div className="mt-1 text-[11px] text-[#486174] leading-snug tabular-nums">
          {q65Dist.unweightedMean !== null
            ? t(
                lang,
                `Unweighted org avg: ${formatPct(q65Dist.unweightedMean, 'en', 1)}${q65Dist.ci95HalfWidth !== null ? ` (±${formatPct(q65Dist.ci95HalfWidth, 'en', 1)})` : ''} · n=${q65Dist.orgCount}${q65Dist.smallOrgZeroCount > 0 ? ` (${q65Dist.smallOrgZeroCount} micro-orgs at 0%)` : ''}`,
                `Moy. org. non pond. : ${formatPct(q65Dist.unweightedMean, 'fr', 1)}${q65Dist.ci95HalfWidth !== null ? ` (±${formatPct(q65Dist.ci95HalfWidth, 'fr', 1)})` : ''} · n=${q65Dist.orgCount}${q65Dist.smallOrgZeroCount > 0 ? ` (${q65Dist.smallOrgZeroCount} micro-org. à 0 %)` : ''}`
              )
            : t(lang, 'No published org figures in filter', 'Aucune donnée publiée dans ce filtre')}
        </div>
      </div>

      {/* Tile 4: Signals & Active Equity Group */}
      <div className="p-3 sm:p-4 min-w-0">
        <div className="text-[11px] sm:text-xs font-semibold text-[#486174] leading-snug">
          {t(lang, 'Key barrier signals', 'Signaux d’obstacles relevés')} · {grpShort}
        </div>
        <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
          <span className="text-xl sm:text-2xl font-bold text-[#173044] tabular-nums">
            {formatInt(insights.length, lang)}
          </span>
          <span className="text-[11px] sm:text-xs text-[#9c3442] font-semibold tabular-nums">
            {criticalCount > 0
              ? t(lang, `${criticalCount} high priority`, `${criticalCount} prioritaires`)
              : t(lang, 'reviewed', 'analysés')}
          </span>
        </div>
        <div className="mt-1 text-[11px] text-[#486174] leading-snug">
          {t(
            lang,
            'PSES 2024 (52.1% resp.) · SNPS 2025 (26.8% resp.)',
            'SAFF 2024 (rép. 52,1 %) · SDNP 2025 (rép. 26,8 %)'
          )}
        </div>
      </div>
    </section>
  );
}
