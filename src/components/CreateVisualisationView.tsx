import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  Building2,
  Check,
  Download,
  GitCompareArrows,
  Image as ImageIcon,
  Layers,
  RotateCcw,
  ScatterChart,
  Search,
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
import { extractDepartmentMetric } from '../utils/analytics';
import { D3CustomChart } from './D3CustomChart';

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
}: CreateVisualisationViewProps) {
  const [config, setConfig] = useState<CustomChartConfig>({
    ...DEFAULT_CHART_CONFIG,
    identityGroup: filters.identityGroup,
    year: filters.year,
  });
  const [activeTemplateId, setActiveTemplateId] = useState<string>('highest-disc');
  const [deptQuery, setDeptQuery] = useState('');
  const [savedCharts, setSavedCharts] = useState<SavedCustomChart[]>(loadSavedCharts);
  const [justSaved, setJustSaved] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);

  // Sync global identityGroup and year into builder cleanly when changed from top filter bar
  useEffect(() => {
    setConfig((prev) =>
      prev.identityGroup === filters.identityGroup && prev.year === filters.year
        ? prev
        : { ...prev, identityGroup: filters.identityGroup, year: filters.year }
    );
  }, [filters.identityGroup, filters.year]);

  const payload = useMemo(
    () => buildCustomChartPayload(snapshot, departments, metrics, config, lang),
    [snapshot, departments, metrics, config, lang]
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

  const applyTemplate = (tplId: string) => {
    const tpl = STARTER_TEMPLATES.find((item) => item.id === tplId);
    if (!tpl) return;
    setActiveTemplateId(tplId);
    const nextGroup = tpl.patch.identityGroup ?? filters.identityGroup;
    if (tpl.patch.identityGroup) {
      onChangeFilters({ identityGroup: tpl.patch.identityGroup });
    }
    setConfig((prev) => ({
      ...prev,
      ...tpl.patch,
      identityGroup: nextGroup,
      selectedDeptIds: [],
    }));
  };

  const toggleDeptSelection = (deptId: string) => {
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
      config: { ...config },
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

  const handleDeleteSaved = (id: string) => {
    const next = savedCharts.filter((c) => c.id !== id);
    setSavedCharts(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const canOpenSaved = (item: SavedCustomChart) => item.config.chartType !== 'timeline' && (
    item.config.chartType === 'profile' || (
      metrics.some((metric) => metric.id === item.config.metricId) &&
      (item.config.chartType !== 'scatter' || metrics.some((metric) => metric.id === item.config.secondaryMetricId))
    )
  );

  const handleLoadSaved = (item: SavedCustomChart) => {
    if (!canOpenSaved(item)) return;
    setActiveTemplateId('');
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
    a.download = `gc-equity-visualisation-${config.chartType}.svg`;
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
        a.download = `gc-equity-visualisation-${config.chartType}.png`;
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
    a.download = `gc-equity-chart-data-${config.chartType}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Step 1: Plain-Language Starter Questions */}
      <section className="gc-card-accent p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#173044]">
              {t(lang, 'Create Your Own Visualisation', 'Créez votre propre visualisation')}
            </h2>
            <p className="text-xs text-[#486174] mt-0.5">
              {t(
                lang,
                'Pick a plain-language question below for an instant chart, or customize every detail on the left and download a slide-ready PNG, SVG, or CSV.',
                'Choisissez une question simple ci-dessous pour créer un graphique instantané, ou personnalisez chaque détail à gauche et téléchargez en PNG, SVG ou CSV.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => applyTemplate('highest-disc')}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t(lang, 'Reset builder', 'Réinitialiser')}</span>
          </button>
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

      {/* Step 2: 2-Column Custom Builder + Live D3 Visualisation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: User-Friendly Controls Panel */}
        <section
          aria-label={t(lang, 'Visualisation controls', 'Contrôles de visualisation')}
          className="lg:col-span-4 gc-card p-4 sm:p-5 space-y-4"
        >
          {/* 1. Chart Style */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#173044]">
              {t(lang, '1. Choose a chart style', '1. Choisir un style de graphique')}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-1.5">
              {CHART_TYPE_OPTIONS.filter((opt) => opt.id !== 'timeline').map((opt) => {
                const Icon = opt.icon;
                const active = config.chartType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateConfig({ chartType: opt.id })}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2D6099] text-white border-[#2D6099]'
                        : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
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

          {/* 2. What to Measure */}
          <div className="space-y-2.5 pt-2 border-t border-[#d3e1ed]">
            <div className="text-xs font-bold text-[#173044]">
              {t(lang, '2. Pick what to show', '2. Choisir les données')}
            </div>

            {config.chartType === 'profile' && (
              <div className="space-y-1">
                <label htmlFor="builder-profile-dept" className="block text-[11px] font-semibold text-[#486174]">
                  {t(lang, 'Department to spotlight', 'Ministère à analyser')}
                </label>
                <select
                  id="builder-profile-dept"
                  value={config.profileDeptId || allDepartments[0]?.id || ''}
                  onChange={(e) => updateConfig({ profileDeptId: e.target.value, customTitle: '' })}
                  className="w-full h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md cursor-pointer"
                >
                  {[...allDepartments]
                    .sort((a, b) => (lang === 'fr' ? a.nameFr : a.name).localeCompare(lang === 'fr' ? b.nameFr : b.name))
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {lang === 'fr' ? d.nameFr : d.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {config.chartType !== 'timeline' && config.chartType !== 'profile' && (
              <div className="space-y-1.5">
                <label htmlFor="builder-metric-1" className="block text-[11px] font-semibold text-[#486174]">
                  {config.chartType === 'scatter'
                    ? t(lang, 'Horizontal axis (left to right)', 'Axe horizontal (gauche à droite)')
                    : t(lang, 'Main topic / dataset measure', 'Sujet principal / mesure')}
                </label>
                <select
                  id="builder-metric-1"
                  value={config.metricId}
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
                {(() => {
                  const activeM = metrics.find((m) => m.id === config.metricId);
                  if (!activeM) return null;
                  const reportingCount = departments.filter(
                    (d) => extractDepartmentMetric(d, activeM.id, config.identityGroup, config.year) !== null
                  ).length;
                  return (
                    <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded px-2.5 py-2 text-[11px] text-[#486174] leading-snug space-y-1">
                      <div>
                        <span className="font-semibold text-[#173044]">
                          {t(lang, 'What this measures: ', 'Ce que cela mesure : ')}
                        </span>
                        {lang === 'fr' ? activeM.descriptionFr : activeM.description}
                      </div>
                      <div className="text-[10.5px] text-[#0a5795] font-semibold tabular-nums">
                        {t(
                          lang,
                          `Published by ${reportingCount} of ${departments.length} departments in view`,
                          `Publié par ${reportingCount} des ${departments.length} ministères affichés`
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {config.chartType === 'scatter' && (
              <div className="space-y-1">
                <label htmlFor="builder-metric-2" className="block text-[11px] font-semibold text-[#486174]">
                  {t(lang, 'Vertical axis (bottom to top)', 'Axe vertical (bas en haut)')}
                </label>
                <select
                  id="builder-metric-2"
                  value={config.secondaryMetricId}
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

            {config.chartType !== 'groups' && (
              <div className="space-y-1">
                <label htmlFor="builder-group" className="block text-[11px] font-semibold text-[#486174]">
                  {t(lang, 'Employee identity group', 'Groupe d’identité')}
                </label>
                <select
                  id="builder-group"
                  value={config.identityGroup}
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
            )}
          </div>

          {/* 3. Which Departments */}
          {config.chartType !== 'sector' && config.chartType !== 'groups' && config.chartType !== 'profile' && (
            <div className="space-y-2 pt-2 border-t border-[#d3e1ed]">
              <div className="text-xs font-bold text-[#173044]">
                {t(lang, '3. Which departments to include', '3. Quels ministères afficher')}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'top_highest', en: 'Highest values', fr: 'Plus élevés' },
                    { id: 'top_lowest', en: 'Lowest values', fr: 'Plus bas' },
                    { id: 'largest', en: 'Largest staff', fr: 'Plus grands' },
                    { id: 'custom', en: 'Pick specific…', fr: 'Choisir…' },
                  ] as Array<{ id: DeptSelectionMode; en: string; fr: string }>
                ).map((mode) => {
                  const active = config.selectionMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateConfig({ selectionMode: mode.id })}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#083c6b] text-white border-[#083c6b] font-semibold'
                          : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:bg-[#eaf3fb]'
                      }`}
                    >
                      {lang === 'fr' ? mode.fr : mode.en}
                    </button>
                  );
                })}
              </div>

              {config.selectionMode !== 'custom' && config.chartType !== 'scatter' && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <label htmlFor="builder-topn" className="text-[11px] font-semibold text-[#486174]">
                    {t(lang, 'How many departments:', 'Nombre de ministères :')}
                  </label>
                  <select
                    id="builder-topn"
                    value={config.topN}
                    onChange={(e) => updateConfig({ topN: Number(e.target.value) })}
                    className="h-8 px-2 text-xs font-semibold text-[#173044] bg-white border border-[#b9cad8] rounded cursor-pointer"
                  >
                    {config.chartType === 'timeline' ? (
                      <>
                        <option value={3}>3</option>
                        <option value={5}>5</option>
                      </>
                    ) : (
                      <>
                        <option value={8}>8</option>
                        <option value={12}>12</option>
                        <option value={18}>18</option>
                        <option value={25}>25</option>
                      </>
                    )}
                  </select>
                </div>
              )}

              {config.selectionMode === 'custom' && (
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
                      {config.selectedDeptIds.length}{' '}
                      {t(lang, 'selected', 'sélectionnés')}
                    </span>
                    {config.selectedDeptIds.length > 0 && (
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
                      const checked = config.selectedDeptIds.includes(d.id);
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

          {/* 4. Title & Visual Helpers */}
          <div className="space-y-2.5 pt-2 border-t border-[#d3e1ed]">
            <div className="text-xs font-bold text-[#173044]">
              {t(lang, '4. Personalize title & helpers', '4. Titre et repères visuels')}
            </div>

            <div className="space-y-1">
              <label htmlFor="builder-title" className="block text-[11px] font-semibold text-[#486174]">
                {t(lang, 'Custom chart title (optional)', 'Titre personnalisé (optionnel)')}
              </label>
              <input
                id="builder-title"
                type="text"
                value={config.customTitle}
                onChange={(e) => updateConfig({ customTitle: e.target.value })}
                placeholder={payload.title}
                className="w-full h-8 px-2.5 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded"
              />
            </div>

            <div className="space-y-1.5 pt-1 text-xs text-[#173044]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showAverageLine}
                  onChange={(e) => updateConfig({ showAverageLine: e.target.checked })}
                  className="accent-[#2D6099]"
                />
                <span>{t(lang, 'Show reporting organization average', 'Afficher la moyenne des organismes déclarants')}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showValueLabels}
                  onChange={(e) => updateConfig({ showValueLabels: e.target.checked })}
                  className="accent-[#2D6099]"
                />
                <span>{t(lang, 'Show exact numbers on chart', 'Afficher les chiffres sur le graphique')}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.highlightStandouts}
                  onChange={(e) => updateConfig({ highlightStandouts: e.target.checked })}
                  className="accent-[#B23844]"
                />
                <span>{t(lang, 'Highlight standout barriers in crimson', 'Mettre les cas extrêmes en rouge')}</span>
              </label>
            </div>
          </div>
        </section>

        {/* Right: Live D3 Visualisation + Plain-Language Takeaways + Export */}
        <section className="lg:col-span-8 space-y-4 min-w-0">
          <div className="gc-card p-4 sm:p-5 space-y-3.5">
            {/* Export & Save Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#d3e1ed]">
              <div className="text-xs text-[#486174]">
                {t(
                  lang,
                  'Click any bar, dot, or line to open that department’s full profile.',
                  'Cliquez sur une barre, un point ou une ligne pour ouvrir le dossier complet du ministère.'
                )}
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

            {/* Live D3 Chart */}
            <D3CustomChart
              payload={payload}
              config={config}
              lang={lang}
              svgRef={svgRef}
              onOpenDepartment={onOpenDepartment}
            />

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
                        {!canOpenSaved(item) && <span className="block">{t(lang, 'Not available in this release', 'Non disponible dans cette version')}</span>}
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
