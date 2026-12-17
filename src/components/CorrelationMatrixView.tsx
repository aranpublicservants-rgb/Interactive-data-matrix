import { useMemo, useState } from 'react';
import {
  CorrelationCell,
  DashboardFilters,
  DatasetFamily,
  DepartmentRecord,
  IdentityGroupKey,
  Language,
  MetricDefinition,
} from '../types/equity';
import { describeStrength, isTautologicalPair } from '../utils/analytics';
import {
  ALL_DATASET_FAMILIES,
  buildCustomCorrelationMatrix,
  buildIdentityGroupCorrelationMatrix,
  CorrelationMethod,
  MatrixPerspective,
} from '../utils/d3Correlation';
import { formatCorr, formatDec, formatInt, formatPct, getGroupLabel, t } from '../utils/i18n';
import { computePairDiagnostics, summarizeOrganizationDistribution } from '../utils/measureRegistry';
import { D3CorrelationMatrix, FAMILY_META } from './D3CorrelationMatrix';
import { D3ScatterPlot } from './D3ScatterPlot';
import { MeasureProvenanceStrip } from './MeasureProvenanceStrip';
import { ParallelLayersChart } from './ParallelLayersChart';
import { DepartmentComparator } from './DepartmentComparator';

interface CorrelationMatrixViewProps {
  departments: DepartmentRecord[];
  metrics: MetricDefinition[];
  matrix: Record<string, CorrelationCell>;
  selectedPair: { xId: string; yId: string };
  filters: DashboardFilters;
  lang: Language;
  onSelectPair: (xId: string, yId: string) => void;
  onOpenDepartment: (deptId: string) => void;
}

const PRESET_PAIRS: Array<{ xId: string; yId: string; en: string; fr: string }> = [
  {
    xId: 'snps_sta14a',
    yId: 'pses_q65',
    en: 'Hiring Bias × Discrimination',
    fr: 'Préjugés embauche × Discrimination',
  },
  {
    xId: 'pses_q42',
    yId: 'pses_q58',
    en: 'Safe to Complain × Harassment',
    fr: 'Recours × Harcèlement',
  },
  {
    xId: 'dta_sat_gap',
    yId: 'pses_q65',
    en: 'Accommodation Gap × Discrimination',
    fr: 'Écart adaptation × Discrimination',
  },
  {
    xId: 'cta_actions',
    yId: 'cta_rep_chg',
    en: 'Equity Pledges × Workforce Growth',
    fr: 'Engagements × Croissance',
  },
  {
    xId: 'pses_q81',
    yId: 'pses_q65',
    en: 'Psych Health × Discrimination',
    fr: 'Santé psych. × Discrimination',
  },
  {
    xId: 'exec_gap_q81',
    yId: 'pses_q42',
    en: 'Exec Blind Spot × Safe Complain',
    fr: 'Écart dir. × Recours',
  },
  {
    xId: 'fol_q65_gap',
    yId: 'pses_q45',
    en: 'Language Gap × Promotion',
    fr: 'Écart langue × Promotion',
  },
];

const COMPACT_COL_LABELS: Record<string, { en: string; fr: string }> = {
  rep: { en: 'Share %', fr: 'Part %' },
  wfa_gap: { en: 'Mkt Gap', fr: 'Écart mkt' },
  pses_q65: { en: 'Discr.', fr: 'Discr.' },
  pses_q58: { en: 'Harass.', fr: 'Harc.' },
  pses_q42: { en: 'Safe', fr: 'Recours' },
  pses_q24: { en: 'Racism', fr: 'Racisme' },
  pses_q45: { en: 'Promo.', fr: 'Promo.' },
  pses_q81: { en: 'Psych', fr: 'Psych.' },
  pses_q77: { en: 'Mental', fr: 'Mental' },
  pses_q78: { en: 'Sup. MH', fr: 'Appui' },
  pses_q53: { en: 'Respect', fr: 'Respect' },
  pses_q88: { en: 'Ask Acc.', fr: 'Dem. ad.' },
  exec_gap_q81: { en: 'Exec Gap', fr: 'Écart EX' },
  snps_sta14a: { en: 'Hiring', fr: 'Dotation' },
  snps_sta13: { en: 'Fair Hire', fr: 'Équité' },
  branch_max_gap: { en: 'Branches', fr: 'Directions' },
  dta_sat_gap: { en: 'Accomm.', fr: 'Adapt.' },
  cta_actions: { en: 'Pledges', fr: 'Actions' },
  cta_rep_chg: { en: 'Growth', fr: 'Croiss.' },
  plan_targets: { en: 'Targets', fr: 'Cibles' },
  fol_q65_gap: { en: 'Lang Gap', fr: 'Langues' },
};

export function CorrelationMatrixView({
  departments,
  metrics,
  matrix,
  selectedPair,
  filters,
  lang,
  onSelectPair,
  onOpenDepartment,
}: CorrelationMatrixViewProps) {
  const [displayMode, setDisplayMode] = useState<'matrix' | 'table' | 'network' | 'parallel' | 'compare'>('matrix');
  const [activeFamilies, setActiveFamilies] = useState<DatasetFamily[]>([...ALL_DATASET_FAMILIES]);
  const [perspective, setPerspective] = useState<MatrixPerspective>('datasets');
  const [method, setMethod] = useState<CorrelationMethod>('pearson');
  const [groupMetricId, setGroupMetricId] = useState<string>('pses_q65');
  const [selectedGroupPair, setSelectedGroupPair] = useState<{
    xId: IdentityGroupKey;
    yId: IdentityGroupKey;
  }>({ xId: 'rac', yId: 'black' });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const metricById = useMemo(() => new Map(metrics.map((m) => [m.id, m])), [metrics]);

  // Reuse parent Pearson matrix when Pearson is active; compute Spearman on demand
  const activeDatasetMatrix = useMemo(() => {
    if (method === 'pearson') return matrix;
    return buildCustomCorrelationMatrix(
      departments,
      metrics,
      filters.identityGroup,
      filters.year,
      'spearman'
    );
  }, [method, matrix, departments, metrics, filters.identityGroup, filters.year]);

  const groupMatrix = useMemo(
    () =>
      buildIdentityGroupCorrelationMatrix(
        departments,
        groupMetricId,
        filters.year,
        method
      ),
    [departments, groupMetricId, filters.year, method]
  );

  // Clicking a preset pair ensures both dataset families are enabled
  const handleSelectPresetPair = (xId: string, yId: string) => {
    const mx = metricById.get(xId);
    const my = metricById.get(yId);
    if (mx && my) {
      const needed = new Set<DatasetFamily>(activeFamilies);
      needed.add(mx.family);
      needed.add(my.family);
      if (needed.size !== activeFamilies.length) {
        setActiveFamilies([...needed]);
      }
    }
    if (perspective === 'departments') {
      setPerspective('datasets');
    }
    onSelectPair(xId, yId);
  };

  // Active scatter drill-down resolution (supports both Datasets x Datasets and Identity Groups x Groups)
  const isGroupScatter = displayMode === 'matrix' && perspective === 'groups';

  const activeDatasetCell =
    activeDatasetMatrix[`${selectedPair.xId}__${selectedPair.yId}`] ||
    activeDatasetMatrix[`${metrics[0].id}__${metrics[2].id}`];
  const xMetric = metricById.get(activeDatasetCell.xId) || metrics[0];
  const yMetric = metricById.get(activeDatasetCell.yId) || metrics[2];

  const activeGroupCell =
    groupMatrix.cells[`${selectedGroupPair.xId}__${selectedGroupPair.yId}`] ||
    groupMatrix.cells['rac__black'];
  const groupDatasetMetric = metricById.get(groupMetricId) || metrics[2];

  const activeScatterCell = isGroupScatter ? activeGroupCell : activeDatasetCell;
  const statSymbol = method === 'spearman' ? 'ρ' : 'r';

  const scatterXLabel = isGroupScatter
    ? getGroupLabel(selectedGroupPair.xId, lang, true)
    : lang === 'fr'
    ? xMetric.shortLabelFr
    : xMetric.shortLabel;
  const scatterYLabel = isGroupScatter
    ? getGroupLabel(selectedGroupPair.yId, lang, true)
    : lang === 'fr'
    ? yMetric.shortLabelFr
    : yMetric.shortLabel;
  const scatterXUnit = isGroupScatter ? groupDatasetMetric.unit : xMetric.unit;
  const scatterYUnit = isGroupScatter ? groupDatasetMetric.unit : yMetric.unit;

  const plainSummary = (() => {
    if (activeScatterCell.r === null || activeScatterCell.points.length < 4) {
      return t(
        lang,
        'Not enough organizations have published numbers in both series under the active filters.',
        'Trop peu d’organisations disposent de données publiées pour ces deux séries selon les filtres actuels.'
      );
    }
    const r = activeScatterCell.r;
    const absR = Math.abs(r);
    const sameDir = r > 0;
    const str = describeStrength(r, lang);

    if (isGroupScatter) {
      const gap = activeGroupCell.meanDiffYMinusX;
      const gx = getGroupLabel(selectedGroupPair.xId, lang);
      const gy = getGroupLabel(selectedGroupPair.yId, lang);
      const gapSentence =
        gap !== null
          ? lang === 'fr'
            ? ` En moyenne, « ${gy} » se situe à ${gap > 0 ? '+' : ''}${gap} points par rapport à « ${gx} ».`
            : ` On average, ${gy} sits ${gap > 0 ? '+' : ''}${gap} points compared with ${gx}.`
          : '';

      if (absR < 0.2) {
        return lang === 'fr'
          ? `Conclusion simple : Dans ${activeScatterCell.n} ministères, les résultats pour « ${gx} » et « ${gy} » ne suivent pas la même tendance (${statSymbol} = ${r.toFixed(2)}).${gapSentence}`
          : `Plain-language conclusion: Across ${activeScatterCell.n} departments, outcomes for ${gx} and ${gy} move largely independently (${statSymbol} = ${r.toFixed(2)}).${gapSentence}`;
      }
      return lang === 'fr'
        ? `Conclusion simple : Dans ${activeScatterCell.n} ministères, les résultats de « ${gx} » et « ${gy} » sur « ${groupDatasetMetric.shortLabelFr} » évoluent ${str} ${sameDir ? 'ensemble' : 'en sens opposé'} (${statSymbol} = ${sameDir ? '+' : ''}${r.toFixed(2)}).${gapSentence}`
        : `Plain-language conclusion: Across ${activeScatterCell.n} departments, ${gx} and ${gy} move ${str} ${sameDir ? 'together' : 'in opposite directions'} on ${groupDatasetMetric.shortLabel} (${statSymbol} = ${sameDir ? '+' : ''}${r.toFixed(2)}).${gapSentence}`;
    }

    if (absR < 0.2) {
      return t(
        lang,
        `Plain-language conclusion: Across ${activeScatterCell.n} departments, "${xMetric.shortLabel}" and "${yMetric.shortLabel}" show little to no direct link (${statSymbol} = ${r.toFixed(2)}). One does not reliably predict the other.`,
        `Conclusion simple : Dans ${activeScatterCell.n} ministères, « ${xMetric.shortLabelFr} » et « ${yMetric.shortLabelFr} » ne montrent presque aucun lien direct (${statSymbol} = ${r.toFixed(2)}).`
      );
    }
    return lang === 'fr'
      ? `Conclusion simple : Dans ${activeScatterCell.n} ministères, « ${xMetric.shortLabelFr} » et « ${yMetric.shortLabelFr} » évoluent ${str} ${sameDir ? 'dans le même sens' : 'en sens opposé'} (${statSymbol} = ${sameDir ? '+' : ''}${r.toFixed(2)}).`
      : `Plain-language conclusion: Across ${activeScatterCell.n} departments, "${xMetric.shortLabel}" and "${yMetric.shortLabel}" move ${str} ${sameDir ? 'together in the same direction' : 'in opposite directions'} (${statSymbol} = ${sameDir ? '+' : ''}${r.toFixed(2)}).`;
  })();

  const pairDiagnostics = useMemo(
    () => computePairDiagnostics(activeScatterCell, activeDatasetMatrix, metrics),
    [activeScatterCell, activeDatasetMatrix, metrics]
  );

  const reliabilityLabel = lang === 'fr' ? pairDiagnostics.honestBadgeFr : pairDiagnostics.honestBadgeEn;

  const accessibleMatrixPairs = useMemo(() => {
    const out: Array<{
      xMetric: MetricDefinition;
      yMetric: MetricDefinition;
      r: number;
      n: number;
      fdrQ: number | null;
      weightedR: number | null;
      passesFdr: boolean;
    }> = [];
    for (let i = 0; i < metrics.length; i++) {
      for (let j = i + 1; j < metrics.length; j++) {
        const mx = metrics[i];
        const my = metrics[j];
        if (isTautologicalPair(mx.id, my.id)) continue;
        const cell = activeDatasetMatrix[`${mx.id}__${my.id}`];
        if (!cell || cell.r === null || cell.n < 8) continue;
        const diag = computePairDiagnostics(cell, activeDatasetMatrix, metrics);
        out.push({
          xMetric: mx,
          yMetric: my,
          r: cell.r,
          n: cell.n,
          fdrQ: diag.fdrQValue,
          weightedR: diag.weightedR,
          passesFdr: diag.passesFdr05,
        });
      }
    }
    return out.sort((a, b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 35);
  }, [metrics, activeDatasetMatrix]);

  // Build network edges for Barrier Web mode (|r| >= 0.30, n >= 8, excluding tautological pairs)
  const networkEdges: Array<{
    fromIdx: number;
    toIdx: number;
    xId: string;
    yId: string;
    r: number;
    n: number;
    crossFamily: boolean;
  }> = [];
  for (let i = 0; i < metrics.length; i++) {
    for (let j = i + 1; j < metrics.length; j++) {
      const mx = metrics[i];
      const my = metrics[j];
      if (isTautologicalPair(mx.id, my.id)) continue;
      const cell = activeDatasetMatrix[`${mx.id}__${my.id}`];
      if (cell?.r != null && cell.n >= 8 && Math.abs(cell.r) >= 0.3) {
        networkEdges.push({
          fromIdx: i,
          toIdx: j,
          xId: mx.id,
          yId: my.id,
          r: cell.r,
          n: cell.n,
          crossFamily: mx.family !== my.family,
        });
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Main Interactive Correlation Matrix & Multi-Layer Explorer */}
      <section className="gc-card-accent overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#d3e1ed] space-y-3 bg-[#f7fafd]">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#173044]">
                {displayMode === 'matrix'
                  ? t(
                      lang,
                      'Interactive D3.js Correlation Matrix (GC Equity Datasets)',
                      'Matrice interactive de corrélation D3.js (Jeux Équité-GC)'
                    )
                  : displayMode === 'table'
                  ? t(
                      lang,
                      'Accessible Correlation Summary Table (Keyboard-Friendly)',
                      'Tableau accessible des corrélations (navigable au clavier)'
                    )
                  : displayMode === 'network'
                  ? t(
                      lang,
                      'Interactive Barrier Network Web (Connected Datasets)',
                      'Réseau interactif des obstacles liés'
                    )
                  : displayMode === 'parallel'
                  ? t(
                      lang,
                      'Multi-Layer Parallel Explorer (6 Simultaneous Equity Layers)',
                      'Explorateur parallèle multi-couches (6 couches simultanées)'
                    )
                  : t(
                      lang,
                      'Head-to-Head Multi-Layer Organization Comparator',
                      'Comparateur multi-couches d’organisations'
                    )}
              </h2>
              <p className="mt-0.5 text-xs text-[#486174]">
                {displayMode === 'matrix'
                  ? t(
                      lang,
                      `Select any combination of GC Equity datasets to visualize Pearson r or Spearman ρ correlations across identity groups and ${departments.length} federal departments (${getGroupLabel(filters.identityGroup, 'en')}, ${filters.year}).`,
                      `Sélectionnez n’importe quels jeux Équité-GC pour visualiser les corrélations Pearson r ou Spearman ρ entre groupes d’identité et ${departments.length} ministères (${getGroupLabel(filters.identityGroup, 'fr')}, ${filters.year}).`
                    )
                  : displayMode === 'table'
                  ? t(
                      lang,
                      'Keyboard-navigable table of organization-level associations with employee-weighted sensitivity checks and Benjamini–Hochberg FDR q-values.',
                      'Tableau navigable au clavier des associations par organisation avec vérifications pondérées par effectif et valeurs q FDR de Benjamini–Hochberg.'
                    )
                  : displayMode === 'network'
                  ? t(
                      lang,
                      'Curved arcs connect metrics that move together (blue) or in opposite directions (crimson) with |r| ≥ 0.30. Hover any node to trace its connections or click a link to plot it below.',
                      'Les arcs relient les indicateurs qui évoluent ensemble (bleu) ou en sens inverse (rouge) dès |r| ≥ 0,30. Survolez un nœud ou cliquez sur un lien.'
                    )
                  : displayMode === 'parallel'
                  ? t(
                      lang,
                      'Follow every department simultaneously across workforce share, hiring bias, discrimination, safe recourse, accommodations, and worst branch spikes.',
                      'Suivez chaque ministère sur 6 couches d’équité à la fois pour repérer les obstacles cumulatifs.'
                    )
                  : t(
                      lang,
                      'Compare up to 3 federal organizations side-by-side across 6 independent barrier dimensions and view plain-language contrasts.',
                      'Comparez jusqu’à 3 organisations côte à côte sur 6 dimensions d’obstacles.'
                    )}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-nowrap items-center gap-1 p-1 bg-[#eaf3fb] border border-[#b9cad8] rounded-md w-full lg:w-auto lg:shrink-0">
              {(
                [
                  { id: 'matrix', en: 'D3 Matrix', fr: 'Matrice D3' },
                  { id: 'table', en: 'Accessible Table', fr: 'Tableau accessible' },
                  { id: 'network', en: 'Barrier Web', fr: 'Réseau' },
                  { id: 'parallel', en: 'Parallel Layers', fr: 'Couches parallèles' },
                  { id: 'compare', en: 'Comparator', fr: 'Comparateur' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDisplayMode(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors whitespace-nowrap text-center ${
                    displayMode === tab.id
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#173044]'
                  }`}
                >
                  {lang === 'fr' ? tab.fr : tab.en}
                </button>
              ))}
            </div>
          </div>

          {/* Preset correlation lenses (shown for Datasets Matrix & Barrier Web) */}
          {((displayMode === 'matrix' && perspective === 'datasets') || displayMode === 'network') && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[#486174] mr-1">
                {t(lang, 'Explore key links:', 'Liens clés :')}
              </span>
              {PRESET_PAIRS.map((preset) => {
                const isSelected =
                  (selectedPair.xId === preset.xId && selectedPair.yId === preset.yId) ||
                  (selectedPair.xId === preset.yId && selectedPair.yId === preset.xId);
                return (
                  <button
                    key={`${preset.xId}-${preset.yId}`}
                    type="button"
                    onClick={() => handleSelectPresetPair(preset.xId, preset.yId)}
                    className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-[#2D6099] text-white border-[#2D6099]'
                        : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                    }`}
                  >
                    {lang === 'fr' ? preset.fr : preset.en}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {displayMode === 'parallel' ? (
          <ParallelLayersChart
            departments={departments}
            filters={filters}
            lang={lang}
            onOpenDepartment={onOpenDepartment}
          />
        ) : displayMode === 'compare' ? (
          <DepartmentComparator
            departments={departments}
            filters={filters}
            lang={lang}
            onOpenDepartment={onOpenDepartment}
          />
        ) : displayMode === 'matrix' ? (
          <D3CorrelationMatrix
            departments={departments}
            allMetrics={metrics}
            activeFamilies={activeFamilies}
            onChangeFamilies={setActiveFamilies}
            perspective={perspective}
            onChangePerspective={setPerspective}
            method={method}
            onChangeMethod={setMethod}
            datasetMatrix={activeDatasetMatrix}
            selectedDatasetPair={selectedPair}
            onSelectDatasetPair={onSelectPair}
            groupMetricId={groupMetricId}
            onChangeGroupMetricId={setGroupMetricId}
            groupMatrix={groupMatrix}
            selectedGroupPair={selectedGroupPair}
            onSelectGroupPair={(xId, yId) => setSelectedGroupPair({ xId, yId })}
            filters={filters}
            lang={lang}
            onOpenDepartment={onOpenDepartment}
          />
        ) : displayMode === 'table' ? (
          /* WCAG Keyboard-Friendly Accessible Table Alternative for the Correlation Matrix */
          <div className="p-4 sm:p-5 space-y-3">
            <div className="text-xs text-[#486174]">
              {t(
                lang,
                'Keyboard-accessible table of the strongest organization-level associations (non-tautological pairs, n ≥ 8). Select any row to inspect its scatter plot and sensitivity checks below.',
                'Tableau accessible au clavier des liens les plus forts entre organisations (paires non tautologiques, n ≥ 8). Sélectionnez une ligne pour inspecter le nuage de points et les tests de sensibilité ci-dessous.'
              )}
            </div>
            <div className="overflow-x-auto border border-[#d3e1ed] rounded-lg">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#eaf3fb] border-b border-[#b9cad8] text-[#173044]">
                    <th scope="col" className="text-left py-2.5 px-3 font-bold">
                      {t(lang, 'Measure Pair (click to inspect)', 'Paire de mesures (cliquer pour inspecter)')}
                    </th>
                    <th scope="col" className="text-left py-2.5 px-3 font-bold whitespace-nowrap">
                      {t(lang, 'Direction', 'Direction')}
                    </th>
                    <th scope="col" className="text-right py-2.5 px-3 font-bold whitespace-nowrap">
                      {method === 'spearman' ? 'Spearman ρ' : 'Pearson r'}
                    </th>
                    <th scope="col" className="text-right py-2.5 px-3 font-bold whitespace-nowrap">
                      {t(lang, 'Weighted r', 'r pondéré')}
                    </th>
                    <th scope="col" className="text-right py-2.5 px-3 font-bold whitespace-nowrap">
                      {t(lang, 'Orgs (n)', 'Org. (n)')}
                    </th>
                    <th scope="col" className="text-left py-2.5 px-3 font-bold whitespace-nowrap">
                      {t(lang, 'FDR Check (BH)', 'Test FDR (BH)')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d3e1ed]">
                  {accessibleMatrixPairs.map((pair) => {
                    const isActive =
                      (selectedPair.xId === pair.xMetric.id && selectedPair.yId === pair.yMetric.id) ||
                      (selectedPair.xId === pair.yMetric.id && selectedPair.yId === pair.xMetric.id);
                    return (
                      <tr
                        key={`${pair.xMetric.id}__${pair.yMetric.id}`}
                        className={isActive ? 'bg-[#eaf3fb]' : 'hover:bg-[#f7fafd]'}
                      >
                        <td className="py-2 px-3">
                          <button
                            type="button"
                            onClick={() => onSelectPair(pair.xMetric.id, pair.yMetric.id)}
                            className="text-left font-semibold text-[#083c6b] hover:underline cursor-pointer"
                          >
                            {lang === 'fr'
                              ? `${pair.xMetric.shortLabelFr} × ${pair.yMetric.shortLabelFr}`
                              : `${pair.xMetric.shortLabel} × ${pair.yMetric.shortLabel}`}
                          </button>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap font-medium">
                          {pair.r > 0 ? (
                            <span className="text-[#083c6b]">▲ {t(lang, 'Positive', 'Positif')}</span>
                          ) : (
                            <span className="text-[#9c3442]">▼ {t(lang, 'Inverse', 'Inverse')}</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-[#173044]">
                          {formatCorr(pair.r, lang)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[#486174]">
                          {pair.weightedR !== null ? formatCorr(pair.weightedR, lang) : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-[#486174]">
                          {formatInt(pair.n, lang)}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {pair.passesFdr ? (
                            <span className="font-semibold text-[#083c6b]">
                              ✓ q = {pair.fdrQ !== null ? formatDec(pair.fdrQ, lang, 3) : '—'}
                            </span>
                          ) : (
                            <span className="text-[#486174]">
                              ⚠ {t(lang, 'Exploratory', 'Exploratoire')}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* Interactive Barrier Network Chord/Web SVG */
          <div className="p-4 sm:p-5">
            <svg
              viewBox="0 0 700 410"
              className="w-full h-auto max-h-[420px] select-none"
              role="img"
              aria-label={t(lang, 'Interactive correlation network web', 'Réseau interactif des corrélations')}
            >
              {(() => {
                const cx = 350;
                const cy = 205;
                const R = 142;
                const nodes = metrics.map((m, idx) => {
                  const angle = (idx / metrics.length) * Math.PI * 2 - Math.PI / 2;
                  return {
                    metric: m,
                    x: cx + Math.cos(angle) * R,
                    y: cy + Math.sin(angle) * R,
                    lx: cx + Math.cos(angle) * (R + 18),
                    ly: cy + Math.sin(angle) * (R + 18),
                    angle,
                  };
                });

                return (
                  <>
                    <circle cx={cx} cy={cy} r={R} fill="none" stroke="#d3e1ed" strokeWidth="1" strokeDasharray="3 3" />

                    {networkEdges.map((edge) => {
                      const a = nodes[edge.fromIdx];
                      const b = nodes[edge.toIdx];
                      const isSel =
                        (selectedPair.xId === edge.xId && selectedPair.yId === edge.yId) ||
                        (selectedPair.xId === edge.yId && selectedPair.yId === edge.xId);
                      const isHighlighted =
                        hoveredNodeId === null ||
                        hoveredNodeId === edge.xId ||
                        hoveredNodeId === edge.yId;
                      const strokeW = Math.max(1.2, Math.abs(edge.r) * 5.2);
                      const color = edge.r > 0 ? '#2D6099' : '#B23844';
                      const dPath = `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`;
                      return (
                        <path
                          key={`${edge.xId}-${edge.yId}`}
                          d={dPath}
                          fill="none"
                          stroke={color}
                          strokeWidth={isSel ? strokeW + 1.5 : strokeW}
                          strokeOpacity={isSel ? 0.95 : isHighlighted ? 0.48 : 0.08}
                          className="cursor-pointer transition-opacity duration-150"
                          onClick={() => onSelectPair(edge.xId, edge.yId)}
                        >
                          <title>
                            {`${a.metric.shortLabel} × ${b.metric.shortLabel}: ${statSymbol} = ${edge.r > 0 ? '+' : ''}${edge.r.toFixed(2)} (${edge.n} ${t(lang, 'organizations', 'organisations')})`}
                          </title>
                        </path>
                      );
                    })}

                    {nodes.map((node) => {
                      const isHover = hoveredNodeId === node.metric.id;
                      const isSel =
                        selectedPair.xId === node.metric.id || selectedPair.yId === node.metric.id;
                      const anchor =
                        Math.cos(node.angle) > 0.2
                          ? 'start'
                          : Math.cos(node.angle) < -0.2
                          ? 'end'
                          : 'middle';
                      return (
                        <g
                          key={node.metric.id}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredNodeId(node.metric.id)}
                          onMouseLeave={() => setHoveredNodeId(null)}
                        >
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={isHover || isSel ? 7.5 : 5.5}
                            fill={FAMILY_META[node.metric.family].color}
                            stroke="#FFFFFF"
                            strokeWidth="1.5"
                          />
                          <text
                            x={node.lx}
                            y={node.ly + 3.5}
                            textAnchor={anchor}
                            className={`text-[10px] ${
                              isHover || isSel
                                ? 'fill-[#173044] font-bold'
                                : 'fill-[#486174] font-medium'
                            }`}
                          >
                            {COMPACT_COL_LABELS[node.metric.id]?.[lang] || node.metric.shortLabel}
                          </text>
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#486174] pt-2 border-t border-[#d3e1ed]">
              <span>
                {t(
                  lang,
                  `Showing ${networkEdges.length} moderate-to-strong links. Thicker curves mean stronger relationships across organizations.`,
                  `${networkEdges.length} liens modérés à forts affichés. Les courbes plus épaisses indiquent un lien plus fort entre organisations.`
                )}
              </span>
              <span className="text-[#486174]">
                <span className="text-[#0a5795] font-semibold">— {t(lang, 'Rise together', 'Même sens')}</span>
                {' · '}
                <span className="text-[#9c3442] font-semibold">— {t(lang, 'Move oppositely', 'Sens opposé')}</span>
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Synchronized D3.js Scatter & Plain-Language Drill-Down */}
      {(displayMode === 'matrix' || displayMode === 'table' || displayMode === 'network') && perspective !== 'departments' && (
        <section className="gc-card overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#d3e1ed] space-y-2.5 bg-[#f7fafd]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-[#486174]">
                  {isGroupScatter
                    ? `${t(lang, 'Identity Group Pair Drill-Down', 'Analyse détaillée de la paire de groupes')} · ${lang === 'fr' ? groupDatasetMetric.labelFr : groupDatasetMetric.label}`
                    : `${t(lang, 'Selected Dataset Pair Drill-Down', 'Analyse détaillée de la paire sélectionnée')} · ${FAMILY_META[xMetric.family][lang]} × ${FAMILY_META[yMetric.family][lang]}`}
                </div>
                <h3 className="mt-0.5 text-base font-bold text-[#173044]">
                  {isGroupScatter
                    ? `${getGroupLabel(selectedGroupPair.xId, lang)} ${lang === 'fr' ? 'c.' : 'vs.'} ${getGroupLabel(selectedGroupPair.yId, lang)}`
                    : lang === 'fr'
                    ? `${xMetric.labelFr} c. ${yMetric.labelFr}`
                    : `${xMetric.label} vs. ${yMetric.label}`}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums text-[#2d4d65]">
                <div>
                  <span className="text-[#486174]">
                    {method === 'spearman' ? 'Spearman ρ:' : 'Pearson r:'}{' '}
                  </span>
                  <span className="font-bold text-[#173044]">
                    {formatCorr(activeScatterCell.r, lang)}
                  </span>
                </div>
                <div>
                  <span className="text-[#486174]">R²: </span>
                  <span className="font-bold text-[#173044]">
                    {activeScatterCell.rSquared !== null
                      ? formatPct(activeScatterCell.rSquared * 100, lang, 0)
                      : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[#486174]">{t(lang, 'Organizations:', 'Organismes :')} </span>
                  <span className="font-bold text-[#173044]">{formatInt(activeScatterCell.n, lang)}</span>
                </div>
                <span className={`font-semibold ${pairDiagnostics.passesFdr05 ? 'text-[#0a5795]' : 'text-[#9c3442]'}`}>
                  {reliabilityLabel}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#173044] bg-white border border-[#b9cad8] rounded-md px-3 py-2">
              {plainSummary}
            </p>

            {/* Methodological Check Strip: Multiple Comparisons (FDR), Weighting, Outliers & Ecological Fallacy */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
              <div className="bg-white border border-[#d3e1ed] rounded-md px-2.5 py-1.5">
                <div className="font-semibold text-[#173044]">
                  {t(lang, 'Multiple-comparison (BH FDR)', 'Comparaisons multiples (FDR)')}
                </div>
                <div className="text-[#486174] font-mono tabular-nums mt-0.5">
                  {pairDiagnostics.fdrQValue !== null
                    ? `q = ${formatDec(pairDiagnostics.fdrQValue, lang, 3)} (${formatInt(pairDiagnostics.totalTestedPairs, lang)} ${t(lang, 'pairs', 'paires')})`
                    : '—'}
                </div>
              </div>
              <div className="bg-white border border-[#d3e1ed] rounded-md px-2.5 py-1.5">
                <div className="font-semibold text-[#173044]">
                  {t(lang, 'Employee-weighted check', 'Sensibilité pondérée (effectif)')}
                </div>
                <div className="text-[#486174] font-mono tabular-nums mt-0.5">
                  {pairDiagnostics.weightedR !== null
                    ? `r_w = ${formatCorr(pairDiagnostics.weightedR, lang)} (n = ${formatInt(pairDiagnostics.weightedN, lang)})`
                    : t(lang, 'Insufficient CPA weights', 'Effectifs APC insuffisants')}
                </div>
              </div>
              <div className="bg-white border border-[#d3e1ed] rounded-md px-2.5 py-1.5">
                <div className="font-semibold text-[#173044]">
                  {t(lang, 'Outlier-excluded check', 'Sans valeurs extrêmes')}
                </div>
                <div className="text-[#486174] font-mono tabular-nums mt-0.5">
                  {pairDiagnostics.outlierFreeR !== null
                    ? `r = ${formatCorr(pairDiagnostics.outlierFreeR, lang)} (${pairDiagnostics.outlierCount} ${t(lang, 'flagged', 'excl.')})`
                    : '—'}
                </div>
              </div>
              <div className="bg-white border border-[#d3e1ed] rounded-md px-2.5 py-1.5">
                <div className="font-semibold text-[#173044]">
                  {t(lang, 'Ecological caution', 'Précaution écologique')}
                </div>
                <div className="text-[#486174] mt-0.5">
                  {t(
                    lang,
                    'Org-level averages only; does not prove individual causality.',
                    'Moyennes d’organismes; ne prouve pas un lien causal individuel.'
                  )}
                </div>
              </div>
            </div>

            {!isGroupScatter && (
              <MeasureProvenanceStrip
                metricId={yMetric.id}
                lang={lang}
                orgCount={activeScatterCell.n}
                distribution={summarizeOrganizationDistribution(departments, (d) =>
                  activeScatterCell.points.find((p) => p.deptId === d.id)?.y ?? null
                )}
              />
            )}
          </div>

          <div className="p-4 sm:p-5">
            <D3ScatterPlot
              points={activeScatterCell.points}
              xLabel={scatterXLabel}
              yLabel={scatterYLabel}
              xUnit={scatterXUnit}
              yUnit={scatterYUnit}
              slope={activeScatterCell.slope}
              intercept={activeScatterCell.intercept}
              showParityLine={isGroupScatter}
              lang={lang}
              onOpenDepartment={onOpenDepartment}
            />
          </div>
        </section>
      )}
    </div>
  );
}
