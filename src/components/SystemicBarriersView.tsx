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
      `# Source: GC Equity Interactive Data Matrix — Systemic Barrier Heatmap (${filters.identityGroup}, workforce ${filters.year})`,
      '# Note: Missing or suppressed values are encoded explicitly and never converted to zero.',
    ].join('\n');
    const csv = `${headerNote}\n${buildCsvFromRows(headers, rows)}`;
    triggerCsvDownload(
      `gc-equity-systemic-barrier-heatmap-${filters.identityGroup}-${filters.year}.csv`,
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
            <p className="text-sm text-[#486174] leading-relaxed">
              {lang === 'fr' ? theme.summaryFr : theme.summaryEn}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onExploreMatrixPair(theme.defaultPair.xId, theme.defaultPair.yId)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-md cursor-pointer"
            >
              <span>{t(lang, 'Open pair in Full Matrix', 'Ouvrir dans la Matrice')}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateView(theme.relatedView, theme.relatedEvidenceTab)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#083c6b] bg-[#eaf3fb] hover:bg-[#dceaf8] border border-[#b9cad8] rounded-md cursor-pointer"
            >
              <span>{t(lang, 'Related dataset view', 'Vue de données connexe')}</span>
            </button>
          </div>
        </div>

        {/* 12 Recognizable Workplace Issues Picker */}
        <div className="pt-3 border-t border-[#d3e1ed] space-y-2">
          <div className="text-xs font-semibold text-[#2d4d65]">
            {t(
              lang,
              'Choose a workplace barrier theme (12 federal equity topics):',
              'Choisissez un thème d’obstacle au travail (12 dossiers d’équité fédéraux) :'
            )}
          </div>
          <div
            role="list"
            aria-label={t(lang, 'Workplace barrier themes', 'Thèmes d’obstacles au travail')}
            className="flex flex-wrap gap-1.5"
          >
            {SYSTEMIC_BARRIER_THEMES.map((item) => {
              const active = item.id === activeThemeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onSelectTheme(item.id);
                    if (subTab !== 'convergence' && subTab !== 'heatmap') {
                      setSubTab('convergence');
                    }
                  }}
                  className={`px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#083c6b] text-white border-[#083c6b] font-semibold'
                      : 'bg-white text-[#173044] border-[#b9cad8] hover:border-[#2D6099] hover:bg-[#eaf3fb]'
                  }`}
                >
                  {lang === 'fr' ? item.titleFr : item.titleEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sub-workspace Switcher (Consolidating barrier tools without losing anything) */}
        <div
          role="tablist"
          aria-label={t(lang, 'Systemic barrier analysis views', 'Vues d’analyse des obstacles systémiques')}
          className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#d3e1ed]"
        >
          {(
            [
              {
                id: 'convergence',
                en: '1. Evidence Convergence (5-Part Dossier)',
                fr: '1. Convergence des preuves (5 volets)',
              },
              {
                id: 'heatmap',
                en: '2. Systemic Barrier Heatmap',
                fr: '2. Carte thermique des obstacles',
              },
              {
                id: 'funnel',
                en: '3. Staffing Funnel & Barrier Stack',
                fr: '3. Entonnoir de dotation et cumul',
              },
              {
                id: 'silencing',
                en: '4. Complaint Safety & Hidden Bias',
                fr: '4. Sécurité des plaintes et biais cachés',
              },
              {
                id: 'findings',
                en: '5. Plain-Language Findings Atlas',
                fr: '5. Atlas des constats clairs',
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
                className={`px-3.5 py-2 text-xs rounded-md transition-colors cursor-pointer ${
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
        <div className="space-y-5" data-testid="evidence-convergence-dossier">
          {/* Epistemic framing banner */}
          <div className="bg-[#f7fafd] border border-[#b9cad8] border-l-4 border-l-[#2D6099] rounded-lg px-4 py-3 text-xs text-[#2d4d65] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <strong className="text-[#173044]">
                {t(
                  lang,
                  'Evidence discipline — five distinct analytical categories:',
                  'Rigueur analytique — cinq catégories distinctes :'
                )}
              </strong>{' '}
              {t(
                lang,
                `Active lens: ${groupLabel} · ${formatInt(departments.length, 'en')} filtered federal organizations. Statistical associations are reported separately from documented findings and evidence gaps.`,
                `Filtre actif : ${groupLabel} · ${formatInt(departments.length, 'fr')} organisations fédérales filtrées. Les corrélations statistiques sont séparées des constats documentés et des lacunes.`
              )}
            </div>
            <button
              type="button"
              onClick={handleCopyDeepLink}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#083c6b] bg-white border border-[#b9cad8] hover:border-[#2D6099] rounded-md shrink-0 cursor-pointer"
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

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {dossier.convergingEvidence.map((item) => {
                const displayVal = item.weightedValue ?? item.unweightedOrgMean;
                const isAdverseGap =
                  item.gapVsBenchmarkPP !== null &&
                  (item.higherIsBarrier ? item.gapVsBenchmarkPP > 1 : item.gapVsBenchmarkPP < -1);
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

                    <div className="space-y-1">
                      <div className="text-2xl font-display font-bold text-[#083c6b] tabular-nums">
                        {displayVal !== null
                          ? item.unit === 'pp'
                            ? formatPP(displayVal, lang)
                            : formatPct(displayVal, lang, 1)
                          : t(lang, 'Not reported', 'Non publié')}
                      </div>
                      <div className="text-xs text-[#486174] tabular-nums">
                        {item.benchmarkAll !== null && (
                          <span>
                            {t(lang, 'Public service benchmark:', 'Repère fédéral :')}{' '}
                            <strong className="text-[#173044]">
                              {item.unit === 'pp'
                                ? formatPP(item.benchmarkAll, lang)
                                : formatPct(item.benchmarkAll, lang, 1)}
                            </strong>
                          </span>
                        )}
                        {item.gapVsBenchmarkPP !== null && filters.identityGroup !== 'all' && (
                          <span
                            className={`block mt-0.5 font-semibold ${
                              isAdverseGap ? 'text-[#9c3442]' : 'text-[#083c6b]'
                            }`}
                          >
                            {t(lang, 'Equity gap:', 'Écart d’équité :')}{' '}
                            {formatPP(item.gapVsBenchmarkPP, lang)}
                          </span>
                        )}
                      </div>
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

          {/* Grid for Categories 2, 3, 4, 5 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Section 2: Quantitative Correlations (Association ≠ Causation) */}
            <section className="gc-card p-5 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#083c6b]">
                <GitBranch className="w-4 h-4 text-[#2D6099]" aria-hidden="true" />
                <span>
                  {t(
                    lang,
                    '2. Quantitative Correlations (Association ≠ Causation)',
                    '2. Corrélations quantitatives (association ≠ causalité)'
                  )}
                </span>
              </div>
              <p className="text-xs text-[#486174]">
                {t(
                  lang,
                  'Organization-level Pearson correlations (r) across filtered federal departments, screened for Benjamini-Hochberg false discovery rate (FDR ≤ 0.05). Ecological correlations describe departmental patterns, not individual causation.',
                  'Corrélations de Pearson (r) au niveau organisationnel filtrées par taux de fausse découverte (FDR ≤ 0,05). Ces corrélations écologiques décrivent des tendances ministérielles, non une causalité individuelle.'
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
                <ul className="space-y-2">
                  {dossier.quantitativeCorrelations.map((c) => (
                    <li
                      key={`${c.xId}-${c.yId}`}
                      className="p-3 rounded-lg border border-[#d3e1ed] bg-[#f7fafd] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-[#173044]">
                          {c.xLabel} × {c.yLabel}
                        </div>
                        <div className="text-[11px] font-mono text-[#486174] tabular-nums">
                          r = {c.r >= 0 ? '+' : ''}
                          {c.r.toFixed(2)} · n = {c.n}{' '}
                          {c.passesFdr
                            ? t(lang, '· Passes FDR (q ≤ 0.05)', '· Valide FDR (q ≤ 0,05)')
                            : t(lang, '· Exploratory (does not pass FDR)', '· Exploratoire (hors FDR)')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onExploreMatrixPair(c.xId, c.yId)}
                        className="px-2.5 py-1 text-xs font-semibold text-[#0a5795] bg-white border border-[#b9cad8] hover:border-[#2D6099] rounded-md cursor-pointer shrink-0"
                      >
                        {t(lang, 'Inspect scatter', 'Voir le nuage')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Section 3: Documented Systemic Barrier Findings */}
            <section className="gc-card p-5 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#083c6b]">
                <Scale className="w-4 h-4 text-[#2D6099]" aria-hidden="true" />
                <span>
                  {t(
                    lang,
                    '3. Documented Systemic Barrier Findings',
                    '3. Constats documentés d’obstacles systémiques'
                  )}
                </span>
              </div>
              <p className="text-xs text-[#486174]">
                {t(
                  lang,
                  'Published audits, institutional reviews, and federal equity reports linked to this theme.',
                  'Vérifications publiées, examens institutionnels et rapports fédéraux liés à ce thème.'
                )}
              </p>
              <ul className="space-y-2.5">
                {dossier.documentedFindings.map((finding, idx) => (
                  <li
                    key={idx}
                    className="p-3 rounded-lg border border-[#d3e1ed] bg-white space-y-1"
                  >
                    <div className="text-xs font-bold text-[#083c6b]">{finding.source}</div>
                    <p className="text-xs text-[#2d4d65] leading-relaxed">{finding.text}</p>
                  </li>
                ))}
              </ul>
            </section>

            {/* Section 4: Questions Requiring Investigation */}
            <section className="gc-card p-5 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#083c6b]">
                <HelpCircle className="w-4 h-4 text-[#2D6099]" aria-hidden="true" />
                <span>
                  {t(
                    lang,
                    '4. Questions Requiring Further Investigation',
                    '4. Questions nécessitant une enquête approfondie'
                  )}
                </span>
              </div>
              <ul className="space-y-2 list-disc pl-5 text-xs text-[#173044] leading-relaxed">
                {dossier.questionsToInvestigate.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>
            </section>

            {/* Section 5: Evidence Gaps & Methodological Limitations */}
            <section className="gc-card p-5 space-y-3 border-l-4 border-l-[#9c3442]">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7c1f29]">
                <AlertTriangle className="w-4 h-4 text-[#9c3442]" aria-hidden="true" />
                <span>
                  {t(
                    lang,
                    '5. Evidence Gaps & Methodological Limitations',
                    '5. Lacunes dans les données et limites méthodologiques'
                  )}
                </span>
              </div>
              <ul className="space-y-2 list-disc pl-5 text-xs text-[#2d4d65] leading-relaxed">
                {dossier.evidenceGaps.map((gap, idx) => (
                  <li key={idx}>{gap}</li>
                ))}
              </ul>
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
                  'Departments across six independent workplace barrier indicators compared against the public service benchmark. Missing or suppressed cells are marked "—" and never replaced with zero.',
                  'Ministères selon six indicateurs indépendants d’obstacles comparés au repère fédéral. Les cellules non publiées ou supprimées sont marquées « — » et jamais remplacées par zéro.'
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
                <span>{t(lang, 'Export CSV', 'Exporter CSV')}</span>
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
                    {t(lang, 'Public Service Benchmark (weighted)', 'Repère fonction publique (pondéré)')}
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
          <div className="bg-[#f7fafd] border border-[#b9cad8] border-l-4 border-l-[#083c6b] rounded-lg px-4 py-3 text-xs text-[#2d4d65]">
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
