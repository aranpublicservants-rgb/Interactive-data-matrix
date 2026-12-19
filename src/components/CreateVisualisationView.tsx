import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  Building2,
  Check,
  Copy,
  Download,
  GitCompareArrows,
  Image as ImageIcon,
  Layers,
  RotateCcw,
  ScatterChart,
  Search,
  Sparkles,
  Table2,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  DashboardFilters,
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
  MetricDefinition,
} from '../types/equity';
import {
  buildCustomChartPayload,
  CustomChartConfig,
  CustomChartType,
  DEFAULT_CHART_CONFIG,
  DeptSelectionMode,
  SavedCustomChart,
  serializeChartCsv,
  STARTER_TEMPLATES,
} from '../utils/chartBuilder';
import { IDENTITY_GROUPS, t } from '../utils/i18n';
import { CpaAgeEmploymentReader } from './CpaAgeEmploymentReader';
import { extractDepartmentMetric } from '../utils/analytics';
import { summarizeOrganizationDistribution } from '../utils/measureRegistry';
import {
  buildInvestigationSummarySentence,
  GuidedCompareAgainst,
  GuidedOrgScope,
  GuidedTimeScope,
  recommendChartVisualization,
} from '../utils/systemicBarriers';
import { D3CustomChart } from './D3CustomChart';
import { MeasureProvenanceStrip } from './MeasureProvenanceStrip';

const METRIC_GROUPS: Array<{
  id: string;
  en: string;
  fr: string;
  ids: string[];
}> = [
  {
    id: 'wellbeing',
    en: 'Daily Workplace & Mental Health (2024)',
    fr: 'Vie au travail et santé mentale (2024)',
    ids: ['pses_q81', 'pses_q77', 'pses_q78', 'pses_q53', 'exec_gap_q81'],
  },
  {
    id: 'safety',
    en: 'Discrimination, Harassment & Speaking Up',
    fr: 'Discrimination, harcèlement et recours',
    ids: ['pses_q65', 'pses_q58', 'pses_q42', 'pses_q24', 'branch_max_gap'],
  },
  {
    id: 'hiring',
    en: 'Hiring Fairness & Promotions',
    fr: 'Équité en dotation et promotions',
    ids: ['snps_sta14a', 'snps_sta13', 'pses_q45'],
  },
  {
    id: 'workforce',
    en: 'Workforce Share, Growth & Plans',
    fr: 'Effectif, croissance et plans',
    ids: ['rep', 'wfa_gap', 'cta_rep_chg', 'cta_actions', 'plan_targets'],
  },
  {
    id: 'accom_lang',
    en: 'Accommodations & Official Languages',
    fr: 'Mesures d’adaptation et langues officielles',
    ids: ['pses_q88', 'dta_sat_gap', 'fol_q65_gap'],
  },
];

const STORAGE_KEY = 'gc_equity_saved_visualisations_v1';

interface CreateVisualisationViewProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  allDepartments: DepartmentRecord[];
  metrics: MetricDefinition[];
  filters: DashboardFilters;
  lang: Language;
  onChangeFilters: (next: Partial<DashboardFilters>) => void;
  onOpenDepartment: (deptId: string) => void;
  onOpenSalaryDi?: () => void;
}

const CHART_TYPE_OPTIONS: Array<{
  id: CustomChartType;
  en: string;
  fr: string;
  descEn: string;
  descFr: string;
  icon: typeof BarChart3;
}> = [
  {
    id: 'bar',
    en: 'Ranked Bars',
    fr: 'Barres classées',
    descEn: 'Compare departments from highest to lowest',
    descFr: 'Comparer du plus élevé au plus bas',
    icon: BarChart3,
  },
  {
    id: 'dumbbell',
    en: 'Equity Gap',
    fr: 'Écart d’équité',
    descEn: 'Show gap between a group and coworkers',
    descFr: 'Écart entre un groupe et ses collègues',
    icon: GitCompareArrows,
  },
  {
    id: 'scatter',
    en: 'Compare Two',
    fr: 'Comparer deux',
    descEn: 'See if two issues happen together',
    descFr: 'Voir si deux enjeux vont ensemble',
    icon: ScatterChart,
  },
  {
    id: 'sector',
    en: 'By Sector',
    fr: 'Par secteur',
    descEn: 'Compare the 8 government portfolios',
    descFr: 'Comparer les 8 portefeuilles fédéraux',
    icon: Layers,
  },
  {
    id: 'timeline',
    en: 'Over Time',
    fr: 'Dans le temps',
    descEn: 'Track 2017–2025 change vs. labour market',
    descFr: 'Suivre 2017–2025 c. le marché du travail',
    icon: TrendingUp,
  },
  {
    id: 'groups',
    en: 'All 7 Groups',
    fr: 'Les 7 groupes',
    descEn: 'Compare every identity group side by side',
    descFr: 'Comparer chaque groupe côte à côte',
    icon: Users,
  },
  {
    id: 'profile',
    en: 'Dept Report Card',
    fr: 'Bilan ministère',
    descEn: 'Show one department across 8 datasets at once',
    descFr: 'Voir un ministère sur 8 jeux de données',
    icon: Building2,
  },
];

function loadSavedCharts(): SavedCustomChart[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

export function CreateVisualisationView({
  snapshot,
  departments,
  allDepartments,
  metrics,
  filters,
  lang,
  onChangeFilters,
  onOpenDepartment,
  onOpenSalaryDi,
}: CreateVisualisationViewProps) {
  const [cpaChartOpen,setCpaChartOpen]=useState(false);
  const [config, setConfig] = useState<CustomChartConfig>({
    ...DEFAULT_CHART_CONFIG,
    identityGroup: filters.identityGroup,
    year: filters.year,
  });
  const [compareAgainst, setCompareAgainst] = useState<GuidedCompareAgainst>('benchmark');
  const [orgScope, setOrgScope] = useState<GuidedOrgScope>('top_12');
  const [timeScope, setTimeScope] = useState<GuidedTimeScope>('latest');
  const [autoVizMode, setAutoVizMode] = useState<boolean>(true);
  const [showDataTable, setShowDataTable] = useState<boolean>(false);
  const [activeTemplateId, setActiveTemplateId] = useState<string>('highest-disc');
  const [deptQuery, setDeptQuery] = useState('');
  const [savedCharts, setSavedCharts] = useState<SavedCustomChart[]>(loadSavedCharts);
  const [justSaved, setJustSaved] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);

  // Sync global identityGroup and year into builder cleanly when changed from top filter bar
  useEffect(() => {
    setConfig((prev) =>
      prev.identityGroup === filters.identityGroup && prev.year === filters.year
        ? prev
        : { ...prev, identityGroup: filters.identityGroup, year: filters.year }
    );
  }, [filters.identityGroup, filters.year]);

  const recommendation = useMemo(
    () =>
      recommendChartVisualization({
        metricId: config.metricId,
        identityGroup: config.identityGroup,
        compareAgainst,
        orgScope,
        timeScope,
      }),
    [config.metricId, config.identityGroup, compareAgainst, orgScope, timeScope]
  );

  // Keep effective chart type synchronized when Automatic visualization is active
  const effectiveConfig = useMemo<CustomChartConfig>(() => {
    if (!autoVizMode) {
      // Guard against manually selecting a disabled chart type
      if (recommendation.disabledTypes[config.chartType]) {
        return { ...config, chartType: recommendation.recommendedType };
      }
      return config;
    }
    return {
      ...config,
      chartType: recommendation.recommendedType,
    };
  }, [autoVizMode, config, recommendation]);

  const payload = useMemo(
    () => buildCustomChartPayload(snapshot, departments, metrics, effectiveConfig, lang),
    [snapshot, departments, metrics, effectiveConfig, lang]
  );

  const activeMetric = useMemo(
    () => metrics.find((m) => m.id === effectiveConfig.metricId),
    [metrics, effectiveConfig.metricId]
  );

  const activeDistribution = useMemo(
    () =>
      summarizeOrganizationDistribution(departments, (d) =>
        extractDepartmentMetric(d, effectiveConfig.metricId, effectiveConfig.identityGroup, effectiveConfig.year)
      ),
    [departments, effectiveConfig.metricId, effectiveConfig.identityGroup, effectiveConfig.year]
  );

  const investigationSummary = useMemo(
    () =>
      buildInvestigationSummarySentence(
        activeMetric
          ? lang === 'fr'
            ? activeMetric.shortLabelFr
            : activeMetric.shortLabel
          : effectiveConfig.metricId,
        effectiveConfig.identityGroup,
        compareAgainst,
        orgScope,
        timeScope,
        effectiveConfig.year,
        lang
      ),
    [activeMetric, effectiveConfig.metricId, effectiveConfig.identityGroup, effectiveConfig.year, compareAgainst, orgScope, timeScope, lang]
  );

  const updateConfig = (patch: Partial<CustomChartConfig>) => {
    setActiveTemplateId('');
    if (patch.identityGroup !== undefined) {
      onChangeFilters({ identityGroup: patch.identityGroup });
    }
    if (patch.year !== undefined) {
      onChangeFilters({ year: patch.year });
    }
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectCompareAgainst = (next: GuidedCompareAgainst) => {
    setActiveTemplateId('');
    setCompareAgainst(next);
    if (next === 'all_employees' && config.identityGroup === 'all') {
      // Automatically focus an equity group so Equity Gap Mode is immediately meaningful
      onChangeFilters({ identityGroup: 'black' });
      setConfig((prev) => ({ ...prev, identityGroup: 'black', chartType: 'dumbbell' }));
      return;
    }
    if (!autoVizMode) {
      if (next === 'all_groups') setConfig((prev) => ({ ...prev, chartType: 'groups' }));
      else if (next === 'second_metric') setConfig((prev) => ({ ...prev, chartType: 'scatter' }));
      else if (next === 'all_employees') setConfig((prev) => ({ ...prev, chartType: 'dumbbell' }));
    }
  };

  const handleSelectOrgScope = (next: GuidedOrgScope) => {
    setActiveTemplateId('');
    setOrgScope(next);
    if (next === 'all_orgs') {
      setConfig((prev) => ({ ...prev, selectionMode: 'top_highest', topN: 25 }));
    } else if (next === 'top_12') {
      setConfig((prev) => ({ ...prev, selectionMode: 'top_highest', topN: 12 }));
    } else if (next === 'custom_orgs') {
      setConfig((prev) => ({ ...prev, selectionMode: 'custom' }));
    } else if (next === 'single_org') {
      setConfig((prev) => ({
        ...prev,
        chartType: 'profile',
        profileDeptId: prev.profileDeptId || allDepartments[0]?.id || '',
      }));
    } else if (next === 'by_sector') {
      setConfig((prev) => ({ ...prev, chartType: 'sector' }));
    }
  };

  const applyTemplate = (tplId: string) => {
    const tpl = STARTER_TEMPLATES.find((item) => item.id === tplId);
    if (!tpl) return;
    setActiveTemplateId(tplId);
    setAutoVizMode(false);
    const nextGroup = tpl.patch.identityGroup ?? filters.identityGroup;
    if (tpl.patch.identityGroup) {
      onChangeFilters({ identityGroup: tpl.patch.identityGroup });
    }
    if (tpl.patch.chartType === 'dumbbell') setCompareAgainst('all_employees');
    else if (tpl.patch.chartType === 'groups') setCompareAgainst('all_groups');
    else if (tpl.patch.chartType === 'scatter') setCompareAgainst('second_metric');
    else setCompareAgainst('benchmark');

    if (tpl.patch.chartType === 'sector') setOrgScope('by_sector');
    else if (tpl.patch.chartType === 'profile') setOrgScope('single_org');
    else setOrgScope('top_12');

    setConfig((prev) => ({
      ...prev,
      ...tpl.patch,
      identityGroup: nextGroup,
      selectedDeptIds: [],
    }));
  };

  const toggleDeptSelection = (deptId: string) => {
    setOrgScope('custom_orgs');
    setConfig((prev) => {
      const exists = prev.selectedDeptIds.includes(deptId);
      const nextIds = exists
        ? prev.selectedDeptIds.filter((id) => id !== deptId)
        : [...prev.selectedDeptIds, deptId];
      return { ...prev, selectionMode: 'custom', selectedDeptIds: nextIds };
    });
  };

  const filteredDeptList = useMemo(() => {
    const q = deptQuery.trim().toLowerCase();
    return allDepartments
      .filter((d) => {
        if (!q) return true;
        return `${d.name} ${d.nameFr} ${d.acronym} ${d.sector}`.toLowerCase().includes(q);
      })
      .slice(0, 40);
  }, [allDepartments, deptQuery]);

  const handleSaveChart = () => {
    const entry: SavedCustomChart = {
      id: `chart-${Date.now()}`,
      savedAt: new Date().toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA'),
      title: payload.title,
      config: { ...effectiveConfig },
    };
    const next = [entry, ...savedCharts].slice(0, 10);
    setSavedCharts(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  const handleCopyConfig = async () => {
    const text = [
      `${t(lang, 'GC Equity Analysis Configuration', 'Configuration d’analyse Équité-GC')}`,
      `${t(lang, 'Investigation', 'Enquête')}: ${investigationSummary}`,
      `${t(lang, 'Chart type', 'Type de graphique')}: ${effectiveConfig.chartType}${autoVizMode ? ' (Automatic)' : ''}`,
      `${t(lang, 'Title', 'Titre')}: ${payload.title}`,
      payload.takeaways.length ? `${t(lang, 'Key takeaway', 'Constat clé')}: ${payload.takeaways[0]}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedConfig(true);
    window.setTimeout(() => setCopiedConfig(false), 2000);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedCharts.filter((c) => c.id !== id);
    setSavedCharts(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const canOpenSaved = (item: SavedCustomChart) =>
    item.config.chartType !== 'timeline' &&
    (item.config.chartType === 'profile' ||
      (metrics.some((metric) => metric.id === item.config.metricId) &&
        (item.config.chartType !== 'scatter' ||
          metrics.some((metric) => metric.id === item.config.secondaryMetricId))));

  const handleLoadSaved = (item: SavedCustomChart) => {
    if (!canOpenSaved(item)) return;
    setActiveTemplateId('');
    setAutoVizMode(false);
    setConfig(item.config);
    onChangeFilters({
      identityGroup: item.config.identityGroup,
      year: item.config.year,
    });
  };

  const handleDownloadSvg = () => {
    const el = svgRef.current;
    if (!el) return;
    const xml = new XMLSerializer().serializeToString(el);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gc-equity-visualisation-${effectiveConfig.chartType}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    const el = svgRef.current;
    if (!el) return;
    const vb = el.viewBox.baseVal;
    const w = vb?.width || 780;
    const h = vb?.height || 460;
    const xml = new XMLSerializer().serializeToString(el);
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = w * scale;
      canvas.height = h * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, w, h);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `gc-equity-visualisation-${effectiveConfig.chartType}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleDownloadCsv = () => {
    const csv = serializeChartCsv(payload.csvHeaders, payload.csvRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gc-equity-chart-data-${effectiveConfig.chartType}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5" data-testid="chart-builder-view">
      {/* Starter Questions Strip */}
      <section className="gc-card-accent p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#173044]">
              {t(lang, 'Build Your Own Chart', 'Créer votre propre graphique')}
            </h1>
            <p className="text-xs text-[#486174] mt-0.5">
              {t(
                lang,
                'Start with a plain-language question below or follow the 6 guided steps to compare organizations, equity groups, and gaps — then export PNG, SVG, CSV, or inspect the accessible data table.',
                'Commencez par une question ci-dessous ou suivez les 6 étapes guidées pour comparer les organisations, les groupes d’équité et les écarts — puis exportez en PNG, SVG, CSV ou consultez le tableau.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setAutoVizMode(true);
                setCompareAgainst('benchmark');
                setOrgScope('top_12');
                setTimeScope('latest');
                applyTemplate('highest-disc');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Reset builder', 'Réinitialiser')}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {STARTER_TEMPLATES.map((tpl) => {
            const active = activeTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={active}
                onClick={() => applyTemplate(tpl.id)}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                  active
                    ? 'bg-[#eaf3fb] border-[#2D6099] text-[#173044]'
                    : 'bg-white border-[#d3e1ed] text-[#173044] hover:border-[#2D6099] hover:bg-[#f7fafd]'
                }`}
              >
                <div className="text-xs font-bold leading-snug text-[#173044]">
                  {lang === 'fr' ? tpl.questionFr : tpl.questionEn}
                </div>
                <div className="text-[11px] text-[#486174] leading-snug">
                  {lang === 'fr' ? tpl.hintFr : tpl.hintEn}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <details className="gc-card p-4 sm:p-5 space-y-3" onToggle={e=>setCpaChartOpen(e.currentTarget.open)}>
        <summary className="cursor-pointer min-h-11 font-semibold">{t(lang,'Chart age and employment type in the core public administration','Visualiser l’âge et le type d’emploi dans l’administration publique centrale')}</summary>
        {cpaChartOpen && <CpaAgeEmploymentReader lang={lang} showInlineBars />}
      </details>

      {/* Live Investigation Summary Banner */}
      <div
        data-testid="investigation-summary-bar"
        className="bg-[#eaf3fb] border border-[#8db1d6] rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
      >
        <div className="text-xs text-[#173044]">
          <span className="font-bold uppercase tracking-wide text-[#083c6b] mr-1.5">
            {t(lang, 'Your investigation:', 'Votre enquête :')}
          </span>
          <span>{investigationSummary}</span>
        </div>
        <button
          type="button"
          onClick={handleCopyConfig}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#083c6b] bg-white hover:bg-[#f7fafd] border border-[#2D6099] rounded-md shrink-0 cursor-pointer"
        >
          {copiedConfig ? (
            <Check className="w-3.5 h-3.5 text-[#083c6b]" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>
            {copiedConfig
              ? t(lang, 'Configuration copied', 'Configuration copiée')
              : t(lang, 'Copy analysis configuration', 'Copier la configuration')}
          </span>
        </button>
      </div>

      {/* 2-Column 6-Step Guided Controls + Live Visualisation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 6-Step Guided Controls Panel */}
        <section
          aria-label={t(lang, '6-step guided chart controls', 'Contrôles guidés en 6 étapes')}
          className="lg:col-span-4 gc-card p-4 sm:p-5 space-y-4"
        >
          {/* STEP 1: What would you like to investigate? */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#083c6b]">
              {t(lang, 'Step 1 — What would you like to investigate?', 'Étape 1 — Que souhaitez-vous examiner?')}
            </div>

            {effectiveConfig.chartType === 'profile' ? (
              <div className="space-y-1">
                <label htmlFor="builder-profile-dept" className="block text-[11px] font-semibold text-[#486174]">
                  {t(lang, 'Department to spotlight', 'Ministère à analyser')}
                </label>
                <select
                  id="builder-profile-dept"
                  value={effectiveConfig.profileDeptId || allDepartments[0]?.id || ''}
                  onChange={(e) => updateConfig({ profileDeptId: e.target.value, customTitle: '' })}
                  className="w-full h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md cursor-pointer"
                >
                  {[...allDepartments]
                    .sort((a, b) =>
                      (lang === 'fr' ? a.nameFr : a.name).localeCompare(lang === 'fr' ? b.nameFr : b.name)
                    )
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {lang === 'fr' ? d.nameFr : d.name}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label htmlFor="builder-metric-1" className="block text-[11px] font-semibold text-[#486174]">
                  {effectiveConfig.chartType === 'scatter'
                    ? t(lang, 'Horizontal axis measure', 'Mesure de l’axe horizontal')
                    : t(lang, 'Primary topic / dataset measure', 'Indicateur principal')}
                </label>
                <select
                  id="builder-metric-1"
                  value={effectiveConfig.metricId}
                  onChange={(e) => updateConfig({ metricId: e.target.value, customTitle: '' })}
                  className="w-full h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md cursor-pointer"
                >
                  {METRIC_GROUPS.map((grp) => {
                    const grpMetrics = grp.ids
                      .map((id) => metrics.find((m) => m.id === id))
                      .filter((m): m is MetricDefinition => Boolean(m));
                    if (!grpMetrics.length) return null;
                    return (
                      <optgroup key={grp.id} label={lang === 'fr' ? grp.fr : grp.en}>
                        {grpMetrics.map((m) => (
                          <option key={m.id} value={m.id}>
                            {lang === 'fr' ? m.shortLabelFr : m.shortLabel}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
                {activeMetric && (
                  <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded px-2.5 py-2 text-[11px] text-[#486174] leading-snug space-y-1">
                    <div>
                      <span className="font-semibold text-[#173044]">
                        {t(lang, 'Measures: ', 'Mesure : ')}
                      </span>
                      {lang === 'fr' ? activeMetric.descriptionFr : activeMetric.description}
                    </div>
                    <div className="text-[10.5px] text-[#0a5795] font-semibold tabular-nums">
                      {t(
                        lang,
                        `Published by ${departments.filter((d) => extractDepartmentMetric(d, activeMetric.id, effectiveConfig.identityGroup, effectiveConfig.year) !== null).length} of ${departments.length} departments`,
                        `Publié par ${departments.filter((d) => extractDepartmentMetric(d, activeMetric.id, effectiveConfig.identityGroup, effectiveConfig.year) !== null).length} des ${departments.length} ministères`
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {effectiveConfig.chartType === 'scatter' && (
              <div className="space-y-1 pt-1">
                <label htmlFor="builder-metric-2" className="block text-[11px] font-semibold text-[#486174]">
                  {t(lang, 'Vertical axis measure', 'Mesure de l’axe vertical')}
                </label>
                <select
                  id="builder-metric-2"
                  value={effectiveConfig.secondaryMetricId}
                  onChange={(e) => updateConfig({ secondaryMetricId: e.target.value, customTitle: '' })}
                  className="w-full h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md cursor-pointer"
                >
                  {METRIC_GROUPS.map((grp) => {
                    const grpMetrics = grp.ids
                      .map((id) => metrics.find((m) => m.id === id))
                      .filter((m): m is MetricDefinition => Boolean(m));
                    if (!grpMetrics.length) return null;
                    return (
                      <optgroup key={grp.id} label={lang === 'fr' ? grp.fr : grp.en}>
                        {grpMetrics.map((m) => (
                          <option key={m.id} value={m.id}>
                            {lang === 'fr' ? m.shortLabelFr : m.shortLabel}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>
            )}
          </div>

          {/* STEP 2: Equity Group */}
          <div className="space-y-1.5 pt-2.5 border-t border-[#d3e1ed]">
            <label htmlFor="builder-group" className="block text-xs font-bold text-[#083c6b]">
              {t(lang, 'Step 2 — Equity group', 'Étape 2 — Groupe d’équité')}
            </label>
            <select
              id="builder-group"
              value={effectiveConfig.identityGroup}
              onChange={(e) =>
                updateConfig({ identityGroup: e.target.value as IdentityGroupKey, customTitle: '' })
              }
              className="w-full h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md cursor-pointer"
            >
              {IDENTITY_GROUPS.map((g) => (
                <option key={g.key} value={g.key}>
                  {lang === 'fr' ? g.fr : g.en}
                </option>
              ))}
            </select>
          </div>

          {/* STEP 3: Compare Against (Includes Equity Gap Mode) */}
          <div className="space-y-2 pt-2.5 border-t border-[#d3e1ed]">
            <div className="text-xs font-bold text-[#083c6b]">
              {t(lang, 'Step 3 — Compare against', 'Étape 3 — Comparer avec')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'benchmark', en: 'Public service benchmark', fr: 'Repère fédéral' },
                  { id: 'all_employees', en: 'Equity Gap (pp)', fr: 'Écart d’équité (pts)' },
                  { id: 'all_groups', en: 'All 7 equity groups', fr: 'Les 7 groupes' },
                  { id: 'second_metric', en: 'Second measure', fr: '2e indicateur' },
                ] as Array<{ id: GuidedCompareAgainst; en: string; fr: string }>
              ).map((opt) => {
                const active = compareAgainst === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectCompareAgainst(opt.id)}
                    className={`px-2.5 py-1.5 text-xs rounded border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#083c6b] text-white border-[#083c6b] font-semibold'
                        : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                    }`}
                  >
                    {lang === 'fr' ? opt.fr : opt.en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 4: Organization Scope */}
          <div className="space-y-2 pt-2.5 border-t border-[#d3e1ed]">
            <div className="text-xs font-bold text-[#083c6b]">
              {t(lang, 'Step 4 — Organization scope', 'Étape 4 — Portée organisationnelle')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'top_12', en: 'Top 12 departments', fr: '12 principaux' },
                  { id: 'all_orgs', en: 'Up to 25 departments', fr: 'Jusqu’à 25' },
                  { id: 'by_sector', en: 'By 8 federal sectors', fr: 'Par 8 secteurs' },
                  { id: 'single_org', en: 'One department card', fr: 'Un ministère' },
                  { id: 'custom_orgs', en: 'Pick specific orgs…', fr: 'Choisir ministères…' },
                ] as Array<{ id: GuidedOrgScope; en: string; fr: string }>
              ).map((scope) => {
                const active = orgScope === scope.id;
                return (
                  <button
                    key={scope.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectOrgScope(scope.id)}
                    className={`px-2.5 py-1.5 text-xs rounded border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#083c6b] text-white border-[#083c6b] font-semibold'
                        : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                    }`}
                  >
                    {lang === 'fr' ? scope.fr : scope.en}
                  </button>
                );
              })}
            </div>

            {effectiveConfig.chartType !== 'sector' &&
              effectiveConfig.chartType !== 'groups' &&
              effectiveConfig.chartType !== 'profile' && (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'top_highest', en: 'Highest', fr: 'Plus élevés' },
                        { id: 'top_lowest', en: 'Lowest', fr: 'Plus bas' },
                        { id: 'largest', en: 'Largest staff', fr: 'Plus grands' },
                      ] as Array<{ id: DeptSelectionMode; en: string; fr: string }>
                    ).map((mode) => {
                      const active = effectiveConfig.selectionMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => updateConfig({ selectionMode: mode.id })}
                          className={`px-2 py-1 text-[11px] rounded border cursor-pointer ${
                            active
                              ? 'bg-[#eaf3fb] text-[#083c6b] border-[#2D6099] font-semibold'
                              : 'bg-white text-[#486174] border-[#d3e1ed]'
                          }`}
                        >
                          {lang === 'fr' ? mode.fr : mode.en}
                        </button>
                      );
                    })}
                  </div>

                  {orgScope === 'custom_orgs' && (
                    <div className="space-y-1.5 pt-1">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#486174] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={deptQuery}
                          onChange={(e) => setDeptQuery(e.target.value)}
                          placeholder={t(lang, 'Search departments to add…', 'Chercher un ministère…')}
                          className="w-full h-8 pl-8 pr-2.5 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded"
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#486174]">
                        <span>
                          {effectiveConfig.selectedDeptIds.length} {t(lang, 'selected', 'sélectionnés')}
                        </span>
                        {effectiveConfig.selectedDeptIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => updateConfig({ selectedDeptIds: [] })}
                            className="text-[#0a5795] underline cursor-pointer"
                          >
                            {t(lang, 'Clear', 'Effacer')}
                          </button>
                        )}
                      </div>
                      <div className="max-h-36 overflow-y-auto border border-[#d3e1ed] rounded p-1.5 bg-[#f7fafd] space-y-1">
                        {filteredDeptList.map((d) => {
                          const checked = effectiveConfig.selectedDeptIds.includes(d.id);
                          return (
                            <label
                              key={d.id}
                              className="flex items-center gap-2 px-1.5 py-1 text-xs text-[#173044] hover:bg-white rounded cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleDeptSelection(d.id)}
                                className="accent-[#2D6099]"
                              />
                              <span className="truncate">
                                {d.acronym ? `${d.acronym} — ` : ''}
                                {lang === 'fr' ? d.nameFr : d.name}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>

          {/* STEP 5: Time Period (with automatic incompatibility protection) */}
          <div className="space-y-2 pt-2.5 border-t border-[#d3e1ed]">
            <div className="text-xs font-bold text-[#083c6b]">
              {t(lang, 'Step 5 — Time period', 'Étape 5 — Période')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={timeScope === 'latest'}
                onClick={() => setTimeScope('latest')}
                className={`px-2.5 py-1.5 text-xs rounded border text-left cursor-pointer ${
                  timeScope === 'latest'
                    ? 'bg-[#083c6b] text-white border-[#083c6b] font-semibold'
                    : 'bg-white text-[#173044] border-[#b9cad8]'
                }`}
              >
                {t(lang, `Latest (${effectiveConfig.year})`, `Dernière (${effectiveConfig.year})`)}
              </button>
              <button
                type="button"
                aria-pressed={timeScope === 'all_comparable'}
                disabled={!recommendation.supportsMultiYear}
                title={
                  !recommendation.supportsMultiYear
                    ? t(
                        lang,
                        'Single-year published survey indicator; select Workforce Share or Market Gap for 2017–2025.',
                        'Indicateur de sondage à une seule année; choisissez Part de l’effectif ou Écart marché.'
                      )
                    : undefined
                }
                onClick={() => setTimeScope('all_comparable')}
                className={`px-2.5 py-1.5 text-xs rounded border text-left ${
                  !recommendation.supportsMultiYear
                    ? 'bg-[#f1f4f7] text-[#62788a] border-[#d3e1ed] cursor-not-allowed'
                    : timeScope === 'all_comparable'
                    ? 'bg-[#083c6b] text-white border-[#083c6b] font-semibold cursor-pointer'
                    : 'bg-white text-[#173044] border-[#b9cad8] cursor-pointer'
                }`}
              >
                {t(lang, 'All comparable years', 'Toutes années comparables')}
              </button>
            </div>
            {!recommendation.supportsMultiYear && (
              <p className="text-[11px] text-[#486174]">
                {t(
                  lang,
                  'Incompatible years are disabled automatically so survey editions are never blended silently.',
                  'Les années incompatibles sont désactivées automatiquement afin de ne jamais mélanger deux éditions.'
                )}
              </p>
            )}
          </div>

          {/* STEP 6: Visualization (Automatic Recommended + Manual Override) */}
          <div className="space-y-2 pt-2.5 border-t border-[#d3e1ed]">
            <div className="text-xs font-bold text-[#083c6b]">
              {t(lang, 'Step 6 — Visualization', 'Étape 6 — Visualisation')}
            </div>

            <button
              type="button"
              aria-pressed={autoVizMode}
              onClick={() => setAutoVizMode(true)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md border text-xs cursor-pointer transition-colors ${
                autoVizMode
                  ? 'bg-[#2D6099] text-white border-[#2D6099] font-semibold'
                  : 'bg-[#eaf3fb] text-[#083c6b] border-[#8db1d6] hover:bg-[#dceaf8]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t(lang, 'Automatic (recommended)', 'Automatique (recommandé)')}</span>
              </span>
              <span className="text-[11px] opacity-90">
                {(() => {
                  const recOpt = CHART_TYPE_OPTIONS.find((o) => o.id === recommendation.recommendedType);
                  return recOpt ? (lang === 'fr' ? recOpt.fr : recOpt.en) : '';
                })()}
              </span>
            </button>
            <p className="text-[11px] text-[#486174] leading-snug">
              {lang === 'fr' ? recommendation.reasonFr : recommendation.reasonEn}
            </p>

            <div className="grid grid-cols-2 gap-1.5">
              {CHART_TYPE_OPTIONS.filter((opt) => opt.id !== 'timeline').map((opt) => {
                const Icon = opt.icon;
                const disabledInfo = recommendation.disabledTypes[opt.id];
                const active = !autoVizMode && effectiveConfig.chartType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(disabledInfo)}
                    title={disabledInfo ? (lang === 'fr' ? disabledInfo.reasonFr : disabledInfo.reasonEn) : undefined}
                    aria-pressed={active}
                    onClick={() => {
                      setAutoVizMode(false);
                      updateConfig({ chartType: opt.id });
                    }}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-left transition-colors ${
                      disabledInfo
                        ? 'bg-[#f1f4f7] text-[#62788a] border-[#d3e1ed] cursor-not-allowed opacity-70'
                        : active
                        ? 'bg-[#2D6099] text-white border-[#2D6099] cursor-pointer'
                        : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb] cursor-pointer'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-semibold truncate">
                      {lang === 'fr' ? opt.fr : opt.en}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Personalization */}
          <details className="pt-2.5 border-t border-[#d3e1ed]">
            <summary className="cursor-pointer text-xs font-bold text-[#173044] select-none">
              {t(lang, 'Customize title & visual helpers', 'Personnaliser le titre et les repères')}
            </summary>
            <div className="mt-2.5 space-y-2.5">
              <div className="space-y-1">
                <label htmlFor="builder-title" className="block text-[11px] font-semibold text-[#486174]">
                  {t(lang, 'Custom chart title (optional)', 'Titre personnalisé (optionnel)')}
                </label>
                <input
                  id="builder-title"
                  type="text"
                  value={effectiveConfig.customTitle}
                  onChange={(e) => updateConfig({ customTitle: e.target.value })}
                  placeholder={payload.title}
                  className="w-full h-8 px-2.5 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded"
                />
              </div>

              <div className="space-y-1.5 text-xs text-[#173044]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={effectiveConfig.showAverageLine}
                    onChange={(e) => updateConfig({ showAverageLine: e.target.checked })}
                    className="accent-[#2D6099]"
                  />
                  <span>{t(lang, 'Show public service benchmark line', 'Afficher le repère moyen')}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={effectiveConfig.showValueLabels}
                    onChange={(e) => updateConfig({ showValueLabels: e.target.checked })}
                    className="accent-[#2D6099]"
                  />
                  <span>{t(lang, 'Show exact numbers on chart', 'Afficher les chiffres sur le graphique')}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={effectiveConfig.highlightStandouts}
                    onChange={(e) => updateConfig({ highlightStandouts: e.target.checked })}
                    className="accent-[#B23844]"
                  />
                  <span>{t(lang, 'Highlight standout barriers in crimson', 'Mettre les cas extrêmes en rouge')}</span>
                </label>
              </div>
            </div>
          </details>
        </section>

        {/* Right: Live D3 Visualisation + Accessible Table + Provenance + Export */}
        <section className="lg:col-span-8 space-y-4 min-w-0">
          <div className="gc-card p-4 sm:p-5 space-y-3.5">
            {/* Export, Table Toggle & Save Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#d3e1ed]">
              <div className="inline-flex items-center gap-1 p-0.5 bg-[#f1f6f9] border border-[#d3e1ed] rounded-md">
                <button
                  type="button"
                  aria-pressed={!showDataTable}
                  onClick={() => setShowDataTable(false)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
                    !showDataTable ? 'bg-[#2D6099] text-white' : 'text-[#2d4d65] hover:text-[#083c6b]'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t(lang, 'Chart', 'Graphique')}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={showDataTable}
                  onClick={() => setShowDataTable(true)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
                    showDataTable ? 'bg-[#2D6099] text-white' : 'text-[#2d4d65] hover:text-[#083c6b]'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t(lang, 'Data Table', 'Tableau')}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSaveChart}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded cursor-pointer whitespace-nowrap"
                >
                  {justSaved ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {justSaved
                      ? t(lang, 'Saved!', 'Enregistré !')
                      : t(lang, 'Save Chart', 'Enregistrer')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded cursor-pointer whitespace-nowrap"
                >
                  <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>PNG</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>SVG</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            {/* Live D3 Chart OR Accessible Data Table */}
            {!showDataTable ? (
              <D3CustomChart
                payload={payload}
                config={effectiveConfig}
                lang={lang}
                svgRef={svgRef}
                onOpenDepartment={onOpenDepartment}
              />
            ) : (
              <div
                data-testid="chart-accessible-table"
                className="overflow-x-auto border border-[#d3e1ed] rounded-lg"
              >
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#eaf3fb] border-b border-[#b9cad8] text-[#173044]">
                      {payload.csvHeaders.map((h, idx) => (
                        <th
                          key={idx}
                          scope="col"
                          className={`py-2 px-3 font-bold ${idx === 0 ? 'text-left' : 'text-right'}`}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eaf3fb]">
                    {payload.csvRows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[#f7fafd]">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`py-2 px-3 tabular-nums ${
                              cIdx === 0 ? 'text-left font-medium text-[#173044]' : 'text-right text-[#2d4d65]'
                            }`}
                          >
                            {cell === '' || cell === null || cell === undefined ? '—' : String(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Consistent Data Provenance Strip directly beside the chart */}
            {effectiveConfig.chartType !== 'profile' && (
              <MeasureProvenanceStrip
                metricId={effectiveConfig.metricId}
                lang={lang}
                orgCount={activeDistribution.orgCount}
                distribution={activeDistribution}
              />
            )}

            {/* Plain-Language Auto Summary */}
            {payload.takeaways.length > 0 && (
              <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3.5 space-y-2">
                <div className="text-xs font-bold text-[#173044]">
                  {t(lang, 'What This Chart Shows (In Plain Language)', 'Ce que ce graphique montre (en langage clair)')}
                </div>
                <ul className="space-y-1.5 text-xs text-[#2d4d65] list-disc pl-4">
                  {payload.takeaways.map((line, i) => (
                    <li key={i} className="leading-relaxed">
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Saved Custom Charts Gallery */}
          {savedCharts.length > 0 && (
            <section className="gc-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#173044]">
                  {t(lang, 'My Saved Visualisations', 'Mes visualisations enregistrées')} ({savedCharts.length})
                </h3>
                <span className="text-[11px] text-[#486174]">
                  {t(lang, 'Saved locally in your browser', 'Enregistré dans votre navigateur')}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {savedCharts.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 bg-[#f7fafd] border border-[#d3e1ed] rounded-md"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadSaved(item)}
                      disabled={!canOpenSaved(item)}
                      className="text-left min-w-0 flex-1 cursor-pointer group disabled:cursor-not-allowed disabled:opacity-75"
                    >
                      <div className="text-xs font-semibold text-[#0a5795] group-hover:underline truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-[#486174]">
                        {(() => {
                          const opt = CHART_TYPE_OPTIONS.find((o) => o.id === item.config.chartType);
                          return opt ? (lang === 'fr' ? opt.fr : opt.en) : item.config.chartType;
                        })()}{' '}
                        · {item.savedAt}
                        {!canOpenSaved(item) && (
                          <span className="block">
                            {t(lang, 'Not available in this release', 'Non disponible dans cette version')}
                          </span>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(item.id)}
                      aria-label={t(lang, `Delete saved chart ${item.title}`, `Supprimer ${item.title}`)}
                      className="p-1.5 text-[#486174] hover:text-[#9c3442] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </section>
      </div>
    </div>
  );
}
