import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  HelpCircle,
  Layers,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import {
  CorrelationCell,
  DashboardFilters,
  DepartmentRecord,
  GcEquitySnapshot,
  Language,
  MetricDefinition,
  PlainConclusion,
  SmartInsight,
  SystemicBarrierThemeId,
  ViewTab,
} from '../types/equity';
import { buildCsvFromRows, triggerCsvDownload } from '../utils/csvDownload';
import { formatInt, formatPct, formatPP, getGroupLabel, t } from '../utils/i18n';
import {
  buildSystemicBarrierHeatmap,
  buildThemeConvergenceDossier,
  HeatmapSeverity,
  SYSTEMIC_BARRIER_THEMES,
} from '../utils/systemicBarriers';
import { EvidenceTabId } from '../utils/userFriendlyTools';
import { BarrierConsolidationStudio } from './BarrierConsolidationStudio';
import { ConclusionsAtlasView } from './ConclusionsAtlasView';
import { HiddenBiasExplorerView } from './HiddenBiasExplorerView';

interface SystemicBarriersViewProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  allDepartments: DepartmentRecord[];
  metrics: MetricDefinition[];
  matrix: Record<string, CorrelationCell>;
  conclusions: PlainConclusion[];
  filters: DashboardFilters;
  activeThemeId: SystemicBarrierThemeId;
  lang: Language;
  onSelectTheme: (themeId: SystemicBarrierThemeId) => void;
  onOpenDepartment: (deptId: string) => void;
  onExploreMatrixPair: (xId: string, yId: string) => void;
  onNavigateView: (view: ViewTab, evidenceTab?: EvidenceTabId) => void;
  onInsightAction: (action: NonNullable<SmartInsight['action']>) => void;
}

type InvestigationTab = 'convergence' | 'heatmap' | 'funnel' | 'silencing' | 'findings';

const SEVERITY_STYLES: Record<
  HeatmapSeverity,
  { bg: string; text: string; symbol: string; labelEn: string; labelFr: string }
> = {
  high: {
    bg: 'bg-[#f7e1e4] border-[#c88c94]',
    text: 'text-[#7c1f29] font-bold',
    symbol: '▲▲',
    labelEn: 'High barrier',
    labelFr: 'Obstacle élevé',
  },
  elevated: {
    bg: 'bg-[#fdf1dc] border-[#dfb878]',
    text: 'text-[#734a08] font-semibold',
    symbol: '▲',
    labelEn: 'Above benchmark',
    labelFr: 'Au-dessus du repère',
  },
  moderate: {
    bg: 'bg-[#f7fafd] border-[#d3e1ed]',
    text: 'text-[#2d4d65]',
    symbol: '●',
    labelEn: 'Near benchmark',
    labelFr: 'Près du repère',
  },
  favorable: {
    bg: 'bg-[#eaf3fb] border-[#8db1d6]',
    text: 'text-[#083c6b] font-semibold',
    symbol: '▼',
    labelEn: 'More favourable',
    labelFr: 'Plus favorable',
  },
  missing: {
    bg: 'bg-[#f1f4f7] border-[#d3e1ed]',
    text: 'text-[#62788a]',
    symbol: '—',
    labelEn: 'Not reported / suppressed',
    labelFr: 'Non publié / supprimé',
  },
};

export function SystemicBarriersView({
  snapshot,
  departments,
  allDepartments,
  metrics,
  matrix,
  conclusions,
  filters,
  activeThemeId,
  lang,
  onSelectTheme,
  onOpenDepartment,
  onExploreMatrixPair,
  onNavigateView,
  onInsightAction,
}: SystemicBarriersViewProps) {
  const [subTab, setSubTab] = useState<InvestigationTab>('convergence');
  const [dossierTab, setDossierTab] = useState<'findings' | 'questions' | 'gaps'>('findings');
  const [heatmapSort, setHeatmapSort] = useState<'barriers' | 'employees'>('barriers');
  const [heatmapLimit, setHeatmapLimit] = useState<number>(18);
  const [copiedDeepLink, setCopiedDeepLink] = useState(false);

  const dossier = useMemo(
    () =>
      buildThemeConvergenceDossier(
        activeThemeId,
        snapshot,
        departments,
        filters,
        matrix,
        metrics,
        lang
      ),
    [activeThemeId, snapshot, departments, filters, matrix, metrics, lang]
  );

  const heatmap = useMemo(
    () =>
      buildSystemicBarrierHeatmap(
        departments,
        filters.identityGroup,
        filters.year,
        heatmapSort,
        heatmapLimit
      ),
    [departments, filters.identityGroup, filters.year, heatmapSort, heatmapLimit]
  );

  const deepLinkSnippet = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://aranpublicservants-rgb.github.io/Interactive-data-matrix/';
    const params = new URLSearchParams();
    params.set('view', 'investigate');
    params.set('theme', activeThemeId);
    if (filters.identityGroup !== 'all') params.set('group', filters.identityGroup);
    params.set('lang', lang);
    return `${base}?${params.toString()}`;
  }, [activeThemeId, filters.identityGroup, lang]);

  const handleCopyDeepLink = async () => {
    try {
      await navigator.clipboard.writeText(deepLinkSnippet);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = deepLinkSnippet;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedDeepLink(true);
    window.setTimeout(() => setCopiedDeepLink(false), 2000);
  };

  const handleDownloadHeatmapCsv = () => {
    const headers = [
      t(lang, 'Organization', 'Organisation'),
      t(lang, 'Sector', 'Secteur'),
      t(lang, 'CPA Staff (2025)', 'Effectif APC (2025)'),
      t(lang, 'Elevated Signals', 'Signaux élevés'),
      ...heatmap.columns.map((c) => `${lang === 'fr' ? c.labelFr : c.labelEn} (${c.year})`),
    ];
    const rows = heatmap.rows.map((row) => [
      lang === 'fr' ? row.nameFr : row.nameEn,
      row.sector,
      row.employees ?? '',
      `${row.elevatedCount}/${row.measuredCount}`,
      ...row.cells.map((c) => (c.value === null ? 'suppressed_or_not_reported' : c.value)),
    ]);
    const headerNote = [
      `# Source: GC Equity Interactive Data Matrix — Systemic Barrier Heatmap (${filters.identityGroup}; published periods appear in column headings)`,
      '# Note: Reference is a simple mean across selected organizations with available results, not a national result. This file contains the displayed rows only. Missing or suppressed values are not zero.',
    ].join('\n');
    const csv = `${headerNote}\n${buildCsvFromRows(headers, rows)}`;
    triggerCsvDownload(
      `gc-equity-systemic-barrier-heatmap-${filters.identityGroup}-pses2024-snps2025.csv`,
      csv
    );
  };

  const theme = dossier.theme;
  const groupLabel = getGroupLabel(filters.identityGroup, lang);

  return (
    <div className="space-y-5" data-testid="systemic-barriers-view">
      {/* Header + 12 Workplace Issue Selector */}
      <section className="gc-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="text-xs font-mono uppercase tracking-wider text-[#2D6099] font-semibold">
              {t(lang, 'Systemic Barrier Investigation', 'Enquête sur les obstacles systémiques')}
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#173044]">
              {lang === 'fr' ? theme.titleFr : theme.titleEn}
            </h1>
            <p className="text-xs sm:text-sm text-[#486174] leading-relaxed">
              {lang === 'fr' ? theme.summaryFr : theme.summaryEn}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1.5 text-xs text-[#2d4d65]">
              <span className="font-semibold whitespace-nowrap">
                {t(lang, 'Topic:', 'Enjeu :')}
              </span>
              <select
                aria-label={t(lang, 'Choose a workplace barrier theme', 'Choisir un thème d’obstacle')}
                value={activeThemeId}
                onChange={(e) => {
                  onSelectTheme(e.target.value as SystemicBarrierThemeId);
                  if (subTab !== 'convergence' && subTab !== 'heatmap') {
                    setSubTab('convergence');
                  }
                }}
                className="h-8 px-2.5 text-xs font-semibold text-[#173044] bg-white border border-[#2D6099] rounded-md cursor-pointer"
              >
                {SYSTEMIC_BARRIER_THEMES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {lang === 'fr' ? item.titleFr : item.titleEn}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => onExploreMatrixPair(theme.defaultPair.xId, theme.defaultPair.yId)}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-md cursor-pointer whitespace-nowrap"
            >
              <span>{t(lang, 'Open in Matrix', 'Ouvrir dans la Matrice')}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateView(theme.relatedView, theme.relatedEvidenceTab)}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold text-[#083c6b] bg-[#eaf3fb] hover:bg-[#dceaf8] border border-[#b9cad8] rounded-md cursor-pointer whitespace-nowrap"
            >
              <span>{t(lang, 'Related data', 'Données connexes')}</span>
            </button>
          </div>
        </div>

        {/* Clean Single-Row Sub-Workspace Switcher */}
        <div
          role="tablist"
          aria-label={t(lang, 'Systemic barrier analysis views', 'Vues d’analyse des obstacles systémiques')}
          className="flex items-center gap-1.5 pt-2.5 border-t border-[#d3e1ed] overflow-x-auto max-w-full"
        >
          {(
            [
              {
                id: 'convergence',
                en: '1. Evidence Summary',
                fr: '1. Synthèse des preuves',
              },
              {
                id: 'heatmap',
                en: '2. Barrier Heatmap',
                fr: '2. Carte thermique',
              },
              {
                id: 'funnel',
                en: '3. Staffing Funnel',
                fr: '3. Entonnoir de dotation',
              },
              {
                id: 'silencing',
                en: '4. Complaint Safety',
                fr: '4. Sécurité des plaintes',
              },
              {
                id: 'findings',
                en: '5. Key Takeaways',
                fr: '5. Constats clés',
              },
            ] as Array<{ id: InvestigationTab; en: string; fr: string }>
          ).map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-1.5 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#2D6099] text-white font-semibold'
                    : 'bg-[#f7fafd] text-[#2d4d65] border border-[#d3e1ed] hover:border-[#2D6099] hover:text-[#083c6b]'
                }`}
              >
                {lang === 'fr' ? tab.fr : tab.en}
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: 5-PART EPISTEMIC EVIDENCE CONVERGENCE */}
      {subTab === 'convergence' && (
        <div className="space-y-4" data-testid="evidence-convergence-dossier">
          {/* Clean Epistemic Framing Strip */}
          <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg px-3.5 py-2.5 text-xs text-[#2d4d65] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <strong className="text-[#173044]">
                {t(lang, 'Active lens:', 'Filtre actif :')}
              </strong>{' '}
              {groupLabel} · {formatInt(departments.length, lang)}{' '}
              {t(
                lang,
                'orgs. Statistical associations are kept separate from documented findings and evidence gaps.',
                'org. Les corrélations sont séparées des constats documentés et des lacunes.'
              )}
            </div>
            <button
              type="button"
              onClick={handleCopyDeepLink}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#083c6b] bg-white border border-[#b9cad8] hover:border-[#2D6099] rounded-md shrink-0 cursor-pointer whitespace-nowrap"
            >
              {copiedDeepLink ? (
                <Check className="w-3.5 h-3.5 text-[#083c6b]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedDeepLink
                  ? t(lang, 'GC Equity deep link copied', 'Lien Équité-GC copié')
                  : t(lang, 'Copy GC Equity deep link', 'Copier lien Équité-GC')}
              </span>
            </button>
          </div>

          {/* Section 1: Converging evidence from independent sources */}
          <section className="gc-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#083c6b]">
                  <Layers className="w-4 h-4 text-[#2D6099]" aria-hidden="true" />
                  <span>
                    {t(
                      lang,
                      '1. Converging Evidence from Independent Sources',
                      '1. Preuves convergentes de sources indépendantes'
                    )}
                  </span>
                </div>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Each card reports a verified federal indicator with its exact survey/workforce year, organization count (n), and percentage-point gap versus the federal public service benchmark.',
                    'Chaque fiche présente un indicateur fédéral vérifié avec son année exacte, le nombre d’organisations (n) et l’écart en points de pourcentage par rapport au repère fédéral.'
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3" data-testid="converging-evidence-bars">
              {dossier.convergingEvidence.map((item) => {
                const displayVal = item.weightedValue ?? item.unweightedOrgMean;
                const isAdverseGap =
                  item.gapVsBenchmarkPP !== null &&
                  (item.higherIsBarrier ? item.gapVsBenchmarkPP > 1 : item.gapVsBenchmarkPP < -1);
                const barFill = isAdverseGap ? '#B23844' : '#2D6099';
                const maxPctScale =
                  item.unit === '%'
                    ? Math.max(40, Math.ceil(Math.max(displayVal ?? 0, item.benchmarkAll ?? 0) / 10) * 10 + 10)
                    : 30;
                const valPctWidth =
                  displayVal !== null
                    ? item.unit === '%'
                      ? Math.min(100, Math.max(2, (Math.max(0, displayVal) / maxPctScale) * 100))
                      : Math.min(50, (Math.abs(displayVal) / maxPctScale) * 50)
                    : 0;
                const benchPctPos =
                  item.benchmarkAll !== null
                    ? item.unit === '%'
                      ? Math.min(98, Math.max(2, (Math.max(0, item.benchmarkAll) / maxPctScale) * 100))
                      : Math.min(98, Math.max(2, 50 + (item.benchmarkAll / maxPctScale) * 50))
                    : null;

                return (
                  <article
                    key={item.metricId}
                    className="p-4 rounded-lg border border-[#d3e1ed] bg-[#f7fafd] flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#486174]">
                        <span>{item.year}</span>
                        <span>n = {formatInt(item.orgCount, lang)}</span>
                      </div>
                      <h3 className="font-display text-sm font-bold text-[#173044] leading-snug">
                        {item.label}
                      </h3>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="text-2xl font-display font-bold text-[#083c6b] tabular-nums">
                          {displayVal !== null
                            ? item.unit === 'pp'
                              ? formatPP(displayVal, lang)
                              : formatPct(displayVal, lang, 1)
                            : t(lang, 'Not reported', 'Non publié')}
                        </div>
                        {item.gapVsBenchmarkPP !== null && filters.identityGroup !== 'all' && (
                          <span
                            className={`text-xs font-bold tabular-nums ${
                              isAdverseGap ? 'text-[#9c3442]' : 'text-[#083c6b]'
                            }`}
                          >
                            {formatPP(item.gapVsBenchmarkPP, lang)}
                          </span>
                        )}
                      </div>

                      {/* Visual Gauge Bar with Federal Benchmark Tick */}
                      {displayVal !== null && (
                        <div className="space-y-1">
                          <div
                            className="relative h-3 rounded bg-[#e4edf5] overflow-hidden"
                            aria-hidden="true"
                          >
                            {item.unit === '%' ? (
                              <div
                                className="h-full rounded transition-all"
                                style={{ width: `${valPctWidth}%`, backgroundColor: barFill }}
                              />
                            ) : (
                              <>
                                <div className="absolute inset-y-0 left-1/2 w-[1px] bg-[#62788a]" />
                                <div
                                  className="absolute inset-y-0 rounded-sm"
                                  style={{
                                    left: displayVal >= 0 ? '50%' : `${50 - valPctWidth}%`,
                                    width: `${valPctWidth}%`,
                                    backgroundColor: barFill,
                                  }}
                                />
                              </>
                            )}
                            {benchPctPos !== null && (
                              <div
                                className="absolute top-0 bottom-0 w-0.5 bg-[#173044]"
                                style={{ left: `${benchPctPos}%` }}
                              />
                            )}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[#486174] tabular-nums">
                            <span>
                              {item.benchmarkAll !== null
                                ? `${t(lang, 'Benchmark:', 'Repère :')} ${
                                    item.unit === 'pp'
                                      ? formatPP(item.benchmarkAll, lang)
                                      : formatPct(item.benchmarkAll, lang, 1)
                                  }`
                                : ''}
                            </span>
                            {item.unit === '%' && <span>0–{maxPctScale}%</span>}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#d3e1ed] flex items-center justify-between gap-2 text-[11px] text-[#486174]">
                      <span className="truncate">{item.sourceLabel}</span>
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[#0a5795] hover:underline font-semibold shrink-0"
                      >
                        <span>{t(lang, 'Source', 'Source')}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Visual Correlation Chart + Tabbed Context Reader */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Section 2: Visual Diverging Correlation Bar Chart */}
            <section
              className="gc-card p-5 space-y-3 lg:col-span-7"
              data-testid="barrier-correlations-visual"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#083c6b]">
                  <GitBranch className="w-4 h-4 text-[#2D6099]" aria-hidden="true" />
                  <span>
                    {t(
                      lang,
                      '2. How These Datasets Move Together (r = -1 to +1)',
                      '2. Comment ces jeux de données évoluent ensemble (r = -1 à +1)'
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[#486174]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#2D6099] inline-block" aria-hidden="true" />
                    {t(lang, 'Move together (+)', 'Évoluent ensemble (+)')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#B23844] inline-block" aria-hidden="true" />
                    {t(lang, 'Opposite (-)', 'Sens opposé (-)')}
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#486174]">
                {t(
                  lang,
                  'Longer bars mean a stronger pattern across federal departments. Click any bar to inspect the scatter plot. Organization patterns show association, not individual causation.',
                  'Des barres plus longues indiquent un lien plus fort entre ministères. Cliquez sur une barre pour ouvrir le nuage de points. Association ≠ causalité.'
                )}
              </p>

              {dossier.quantitativeCorrelations.length === 0 ? (
                <p className="text-xs text-[#486174] italic bg-[#f7fafd] p-3 rounded-md border border-[#d3e1ed]">
                  {t(
                    lang,
                    'Fewer than 8 overlapping organizations met the threshold for this filter slice. Broaden the sector or size filter to inspect correlations.',
                    'Moins de 8 organisations comparables atteignent le seuil pour ce filtre. Élargissez le filtre de secteur ou de taille.'
                  )}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {dossier.quantitativeCorrelations.map((c) => {
                    const absR = Math.min(1, Math.abs(c.r));
                    const halfBarPct = Math.max(4, absR * 50);
                    const isNeg = c.r < 0;
                    const strength =
                      absR >= 0.5
                        ? t(lang, 'Strong link', 'Lien fort')
                        : absR >= 0.3
                        ? t(lang, 'Moderate link', 'Lien modéré')
                        : t(lang, 'Weak link', 'Lien faible');
                    return (
                      <button
                        key={`${c.xId}-${c.yId}`}
                        type="button"
                        onClick={() => onExploreMatrixPair(c.xId, c.yId)}
                        className="w-full text-left p-3 rounded-lg border border-[#d3e1ed] bg-[#f7fafd] hover:border-[#2D6099] hover:bg-white transition-colors cursor-pointer space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#173044]">
                            {c.xLabel} × {c.yLabel}
                          </span>
                          <span className="text-[11px] font-mono font-bold tabular-nums text-[#083c6b]">
                            r = {c.r >= 0 ? '+' : ''}
                            {c.r.toFixed(2)} · {strength} · n = {c.n}
                          </span>
                        </div>
                        {/* Visual Diverging Bar centered at 0 */}
                        <div className="relative h-3.5 rounded bg-[#e4edf5] overflow-hidden" aria-hidden="true">
                          <div className="absolute inset-y-0 left-1/2 w-[1.5px] bg-[#173044] z-10" />
                          <div
                            className="absolute inset-y-0.5 rounded-xs"
                            style={{
                              left: isNeg ? `${50 - halfBarPct}%` : '50%',
                              width: `${halfBarPct}%`,
                              backgroundColor: isNeg ? '#B23844' : '#2D6099',
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#486174]">
                          <span>
                            {c.passesFdr
                              ? t(lang, 'Verified across departments (passes FDR)', 'Vérifié entre ministères (valide FDR)')
                              : t(lang, 'Exploratory signal (does not pass FDR)', 'Signal exploratoire (hors FDR)')}
                          </span>
                          <span className="font-semibold text-[#0a5795]">
                            {t(lang, 'Open scatter plot →', 'Voir le nuage →')}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Sections 3–5 Unified Tabbed Reader (Audit Findings / Questions / Data Gaps) */}
            <section className="gc-card p-5 space-y-3 lg:col-span-5 flex flex-col">
              <div
                role="tablist"
                aria-label={t(lang, 'Context and evidence gaps', 'Contexte et lacunes')}
                className="flex items-center gap-1.5 pb-2.5 border-b border-[#d3e1ed] overflow-x-auto"
              >
                {(
                  [
                    {
                      id: 'findings',
                      icon: Scale,
                      en: `Audits (${dossier.documentedFindings.length})`,
                      fr: `Audits (${dossier.documentedFindings.length})`,
                    },
                    {
                      id: 'questions',
                      icon: HelpCircle,
                      en: `Questions (${dossier.questionsToInvestigate.length})`,
                      fr: `Questions (${dossier.questionsToInvestigate.length})`,
                    },
                    {
                      id: 'gaps',
                      icon: AlertTriangle,
                      en: `Data Gaps (${dossier.evidenceGaps.length})`,
                      fr: `Lacunes (${dossier.evidenceGaps.length})`,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = dossierTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setDossierTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? tab.id === 'gaps'
                            ? 'bg-[#9c3442] text-white font-semibold'
                            : 'bg-[#083c6b] text-white font-semibold'
                          : 'bg-[#f7fafd] text-[#2d4d65] border border-[#d3e1ed] hover:border-[#2D6099]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'fr' ? tab.fr : tab.en}</span>
                    </button>
                  );
                })}
              </div>

              {dossierTab === 'findings' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#486174]">
                    {t(
                      lang,
                      'Published audits, institutional reviews, and federal equity reports linked to this barrier.',
                      'Vérifications publiées, examens institutionnels et rapports fédéraux liés à cet obstacle.'
                    )}
                  </p>
                  <ul className="space-y-2">
                    {dossier.documentedFindings.map((finding, idx) => (
                      <li
                        key={idx}
                        className="p-3 rounded-lg border border-[#d3e1ed] bg-[#f7fafd] space-y-1"
                      >
                        <div className="text-xs font-bold text-[#083c6b]">{finding.source}</div>
                        <p className="text-xs text-[#2d4d65] leading-relaxed">{finding.text}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {dossierTab === 'questions' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#486174]">
                    {t(
                      lang,
                      'Key questions public servants and unions can ask departments using these indicators.',
                      'Questions clés à poser aux ministères à partir de ces indicateurs.'
                    )}
                  </p>
                  <ul className="space-y-2">
                    {dossier.questionsToInvestigate.map((q, idx) => (
                      <li
                        key={idx}
                        className="p-3 rounded-lg border border-[#d3e1ed] bg-[#f7fafd] text-xs text-[#173044] leading-relaxed"
                      >
                        {q}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {dossierTab === 'gaps' && (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#7c1f29] font-medium">
                    {t(
                      lang,
                      'What federal public data still does not measure or hides through aggregation:',
                      'Ce que les données fédérales publiques ne mesurent pas encore ou masquent :'
                    )}
                  </p>
                  <ul className="space-y-2">
                    {dossier.evidenceGaps.map((gap, idx) => (
                      <li
                        key={idx}
                        className="p-3 rounded-lg border border-[#e3c0c5] bg-[#fbf2f3] text-xs text-[#2d4d65] leading-relaxed"
                      >
                        {gap}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: SYSTEMIC BARRIER HEATMAP */}
      {subTab === 'heatmap' && (
        <section className="gc-card p-5 space-y-4" data-testid="systemic-barrier-heatmap">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#173044]">
                {t(
                  lang,
                  `Systemic Barrier Heatmap (${groupLabel})`,
                  `Carte thermique des obstacles systémiques (${groupLabel})`
                )}
              </h2>
              <p className="text-xs text-[#486174]">
                {t(
                  lang,
                  'These indicators use the published periods shown in the headings. The reference is the simple average of available results across selected organizations, including those below the display limit. It is not a public-service-wide result. Missing or suppressed values are never zero.',
                  'Ces indicateurs utilisent les périodes publiées indiquées dans les en-têtes. Le repère est la moyenne simple des résultats disponibles des organisations sélectionnées, même celles qui ne sont pas affichées. Ce n’est pas un résultat pour toute la fonction publique. Les valeurs manquantes ou supprimées ne sont jamais des zéros.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-[#2d4d65]">
                <span>{t(lang, 'Sort:', 'Trier :')}</span>
                <select
                  value={heatmapSort}
                  onChange={(e) => setHeatmapSort(e.target.value as 'barriers' | 'employees')}
                  className="px-2.5 py-1.5 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044]"
                >
                  <option value="barriers">
                    {t(lang, 'Most elevated barriers', 'Plus grand nombre d’obstacles')}
                  </option>
                  <option value="employees">
                    {t(lang, 'Largest organizations (CPA staff)', 'Plus grandes organisations (effectif)')}
                  </option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs text-[#2d4d65]">
                <span>{t(lang, 'Show:', 'Afficher :')}</span>
                <select
                  value={heatmapLimit}
                  onChange={(e) => setHeatmapLimit(Number(e.target.value))}
                  className="px-2.5 py-1.5 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044]"
                >
                  <option value={18}>{t(lang, 'Top 18', '18 premiers')}</option>
                  <option value={35}>{t(lang, 'Top 35', '35 premiers')}</option>
                  <option value={75}>{t(lang, 'All reporting', 'Tous')}</option>
                </select>
              </label>

              <button
                type="button"
                onClick={handleDownloadHeatmapCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#083c6b] bg-[#eaf3fb] hover:bg-[#dceaf8] border border-[#b9cad8] rounded-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'Export displayed rows (CSV)', 'Exporter les lignes affichées (CSV)')}</span>
              </button>
            </div>
          </div>

          {/* Accessible Non-Colour Legend */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {(['high', 'elevated', 'moderate', 'favorable', 'missing'] as HeatmapSeverity[]).map((sev) => {
              const st = SEVERITY_STYLES[sev];
              return (
                <span
                  key={sev}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${st.bg} ${st.text}`}
                >
                  <span aria-hidden="true">{st.symbol}</span>
                  <span>{lang === 'fr' ? st.labelFr : st.labelEn}</span>
                </span>
              );
            })}
          </div>

          <div className="overflow-x-auto border border-[#d3e1ed] rounded-lg">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#eaf3fb] border-b border-[#b9cad8] text-[#173044]">
                  <th scope="col" className="text-left py-2.5 px-3 font-bold min-w-[200px]">
                    {t(lang, 'Federal Organization', 'Organisation fédérale')}
                  </th>
                  <th scope="col" className="text-center py-2.5 px-2 font-bold whitespace-nowrap">
                    {t(lang, 'Signals', 'Signaux')}
                  </th>
                  {heatmap.columns.map((col) => (
                    <th key={col.id} scope="col" className="text-center py-2.5 px-2 font-bold whitespace-nowrap">
                      <div>{lang === 'fr' ? col.labelFr : col.labelEn}</div>
                      <div className="text-[10px] font-mono font-normal text-[#486174]">
                        {col.year}
                      </div>
                    </th>
                  ))}
                </tr>
                {/* Public Service Benchmark Reference Row */}
                <tr className="bg-[#f7fafd] border-b-2 border-[#2D6099] text-[#083c6b] font-semibold">
                  <td className="py-2 px-3">
                    {t(lang, 'Average of selected organizations', 'Moyenne des organisations sélectionnées')}
                  </td>
                  <td className="py-2 px-2 text-center font-mono">—</td>
                  {heatmap.columns.map((col) => {
                    const b = heatmap.benchmarks[col.id];
                    return (
                      <td key={col.id} className="py-2 px-2 text-center tabular-nums">
                        {b !== null
                          ? col.unit === 'pp'
                            ? formatPP(b, lang)
                            : formatPct(b, lang, 1)
                          : '—'}
                      </td>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaf3fb]">
                {heatmap.rows.map((row) => (
                  <tr key={row.deptId} className="hover:bg-[#f7fafd]">
                    <td className="py-2 px-3">
                      <button
                        type="button"
                        onClick={() => onOpenDepartment(row.deptId)}
                        className="text-left font-semibold text-[#0a5795] hover:underline cursor-pointer"
                      >
                        {lang === 'fr' ? row.nameFr : row.nameEn}
                      </button>
                      <div className="text-[10px] text-[#486174] tabular-nums">
                        {row.employees ? `${formatInt(row.employees, lang)} ${t(lang, 'staff', 'empl.')}` : row.sector}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center font-mono font-bold text-[#173044] tabular-nums">
                      {row.elevatedCount}/{row.measuredCount}
                    </td>
                    {row.cells.map((cell) => {
                      const col = heatmap.columns.find((c) => c.id === cell.columnId)!;
                      const st = SEVERITY_STYLES[cell.severity];
                      return (
                        <td key={cell.columnId} className="p-1.5 text-center">
                          <div
                            className={`px-2 py-1.5 rounded border tabular-nums ${st.bg} ${st.text}`}
                            title={
                              cell.value === null
                                ? t(lang, 'Not reported or suppressed', 'Non publié ou supprimé')
                                : `${lang === 'fr' ? col.labelFr : col.labelEn}: ${cell.value}${col.unit}`
                            }
                          >
                            <span className="mr-1 text-[10px]" aria-hidden="true">
                              {st.symbol}
                            </span>
                            <span>
                              {cell.value !== null
                                ? col.unit === 'pp'
                                  ? formatPP(cell.value, lang)
                                  : formatPct(cell.value, lang, 1)
                                : '—'}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: STAFFING FUNNEL & MULTI-SOURCE BARRIER STACK */}
      {subTab === 'funnel' && (
        <div className="space-y-4">
          <div className="bg-[#f7fafd] border border-[#b9cad8] rounded-lg px-4 py-3 text-xs text-[#2d4d65]">
            <strong className="text-[#173044]">
              {t(lang, 'Methodological note:', 'Note méthodologique :')}
            </strong>{' '}
            {t(
              lang,
              'Workforce representation, executive share, and staffing survey indicators shown below are cross-sectional snapshots rather than longitudinal individual cohort tracking.',
              'La représentation de l’effectif, la part aux niveaux EX et les indicateurs de dotation ci-dessous sont des portraits transversaux et non un suivi longitudinal de cohortes individuelles.'
            )}
          </div>
          <BarrierConsolidationStudio
            departments={departments}
            allDepartments={allDepartments}
            filters={filters}
            lang={lang}
            defaultTab="stack"
            onOpenDepartment={onOpenDepartment}
          />
        </div>
      )}

      {/* TAB 4: COMPLAINT SAFETY & HIDDEN BIAS */}
      {subTab === 'silencing' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2d4d65]">
            <ShieldAlert className="w-4 h-4 text-[#9c3442]" aria-hidden="true" />
            <span>
              {t(
                lang,
                'Representation Illusion & Complaint Silencing Risk across federal organizations',
                'Illusion de représentation et risque de silence face aux plaintes dans les organisations fédérales'
              )}
            </span>
          </div>
          <HiddenBiasExplorerView
            departments={allDepartments}
            identityGroup={filters.identityGroup}
            year={filters.year}
            lang={lang}
            onOpenDepartment={onOpenDepartment}
          />
        </div>
      )}

      {/* TAB 5: PLAIN-LANGUAGE FINDINGS ATLAS */}
      {subTab === 'findings' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2d4d65]">
            <BookOpen className="w-4 h-4 text-[#2D6099]" aria-hidden="true" />
            <span>
              {t(
                lang,
                'Plain-Language Cross-Dataset Conclusions Atlas',
                'Atlas des constats inter-sources en langage clair'
              )}
            </span>
          </div>
          <ConclusionsAtlasView
            snapshot={snapshot}
            departments={departments}
            conclusions={conclusions}
            identityGroup={filters.identityGroup}
            lang={lang}
            onAction={onInsightAction}
            onOpenDepartment={onOpenDepartment}
          />
        </div>
      )}
    </div>
  );
}
