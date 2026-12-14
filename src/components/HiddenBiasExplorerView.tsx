import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  Download,
  ExternalLink,
  Grid3X3,
  Layers,
  RotateCcw,
  Search,
  Sliders,
  Target,
  Upload,
} from 'lucide-react';
import {
  BiasTypologyKey,
  DepartmentRecord,
  DriverOutcomeKey,
  DriverPredictorKey,
  HiddenBiasCohortMode,
  HiddenBiasCorrMethod,
  HiddenBiasMetricKey,
  HiddenBiasOrgRow,
  IdentityGroupKey,
  InterventionTierKey,
  Language,
} from '../types/equity';
import {
  DIAGNOSTIC_INDEX_KEYS,
  DRIVER_OUTCOMES,
  DRIVER_PREDICTORS,
  HIDDEN_BIAS_MATRIX_KEYS,
  HIDDEN_BIAS_METRICS,
  QUADRANT_PRESETS,
  buildHiddenBiasDataset,
  computeCohortCorrelation,
  computeDenominatorShift,
  exportEnrichedHiddenBiasCsv,
  filterHiddenBiasCohort,
  getHiddenBiasMetricMeta,
  getInterventionTierInfo,
  getTypologyLabel,
  parseCustomHiddenBiasCsv,
  runMultivariableDriverModel,
} from '../utils/hiddenBias';
import { getGroupLabel, getSectorLabel, t } from '../utils/i18n';

interface HiddenBiasExplorerViewProps {
  departments: DepartmentRecord[];
  identityGroup: IdentityGroupKey;
  year: number;
  lang: Language;
  onOpenDepartment: (deptId: string) => void;
}

type BiasSubTab = 'quadrant' | 'matrix' | 'indexes' | 'drivers' | 'triage';

const TYPOLOGY_COLORS: Record<BiasTypologyKey, string> = {
  'Representation Illusion': '#B23844',
  'Compounded Deficit': '#7f232e',
  'Pipeline Gap Only': '#5584b5',
  'Aligned Baseline': '#0a5795',
  'Incomplete Data': '#7a91a3',
};

const TYPOLOGY_STYLES: Record<BiasTypologyKey, string> = {
  'Representation Illusion': 'bg-[#fbf2f3] text-[#9c3442] border-[#e3bdc2]',
  'Compounded Deficit': 'bg-[#f6e4e6] text-[#7f232e] border-[#d69aa2]',
  'Pipeline Gap Only': 'bg-[#eaf3fb] text-[#0a5795] border-[#b9cad8]',
  'Aligned Baseline': 'bg-[#f1f6f9] text-[#173044] border-[#b9cad8]',
  'Incomplete Data': 'bg-[#f1f6f9] text-[#486174] border-[#d3e1ed]',
};

export function HiddenBiasExplorerView({
  departments,
  identityGroup,
  year,
  lang,
  onOpenDepartment,
}: HiddenBiasExplorerViewProps) {
  const [subTab, setSubTab] = useState<BiasSubTab>('quadrant');
  const [cohort, setCohort] = useState<HiddenBiasCohortMode>('ge250');
  const [corrMethod, setCorrMethod] = useState<HiddenBiasCorrMethod>('pearson');
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Custom CSV override
  const [customRows, setCustomRows] = useState<HiddenBiasOrgRow[] | null>(null);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Tab 1: Quadrant scatter state
  const [xKey, setXKey] = useState<HiddenBiasMetricKey>('labourMarketGap');
  const [yKey, setYKey] = useState<HiddenBiasMetricKey>('discriminationPct');
  const [activePresetId, setActivePresetId] = useState<string | null>('illusion');
  const [selectedAcronym, setSelectedAcronym] = useState<string>('CSC');

  // Tab 2: Matrix cell inspector
  const [inspectedPair, setInspectedPair] = useState<[HiddenBiasMetricKey, HiddenBiasMetricKey]>([
    'recourseSafetyPct',
    'discriminationPct',
  ]);

  // Tab 3: Risk index selector
  const [selectedIndex, setSelectedIndex] = useState<HiddenBiasMetricKey>('silencingIndex');

  // Tab 4: Multivariable driver model
  const [driverOutcome, setDriverOutcome] = useState<DriverOutcomeKey>('discriminationPct');
  const [selectedPredictors, setSelectedPredictors] = useState<DriverPredictorKey[]>([
    'logEmployees',
    'representationPct',
    'recourseSafetyPct',
    'hiringBiasPct',
    'biasReductionTrustPct',
  ]);

  // Tab 5: Triage & sortable table
  const [tierFilter, setTierFilter] = useState<InterventionTierKey | 'all'>('all');
  const [sortCol, setSortCol] = useState<keyof HiddenBiasOrgRow>('employees');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const liveRows = useMemo(
    () => buildHiddenBiasDataset(departments, identityGroup, year),
    [departments, identityGroup, year]
  );

  const allRows = customRows ?? liveRows;

  const sectors = useMemo(
    () => Array.from(new Set(allRows.map((r) => r.sector))).sort(),
    [allRows]
  );

  const filteredRows = useMemo(
    () => filterHiddenBiasCohort(allRows, cohort, sectorFilter),
    [allRows, cohort, sectorFilter]
  );

  const selectedRow = useMemo(() => {
    return (
      allRows.find((r) => r.acronym === selectedAcronym) ||
      filteredRows[0] ||
      allRows[0] ||
      null
    );
  }, [allRows, filteredRows, selectedAcronym]);

  // KPI calculations
  const kpis = useMemo(() => {
    const totalEmp = filteredRows.reduce((acc, r) => acc + (r.employees ?? 0), 0);
    const affected = filteredRows.reduce((acc, r) => acc + (r.estAffectedEmployees ?? 0), 0);
    const illusionCount = filteredRows.filter(
      (r) => r.biasTypology === 'Representation Illusion'
    ).length;
    const illusionPct = filteredRows.length ? (illusionCount / filteredRows.length) * 100 : 0;
    const recourseLink = computeCohortCorrelation(
      filteredRows,
      'discriminationPct',
      'recourseSafetyPct',
      corrMethod
    );
    return {
      orgCount: filteredRows.length,
      totalEmp,
      affected,
      illusionCount,
      illusionPct,
      recourseLink,
    };
  }, [filteredRows, corrMethod]);

  // Scatter geometry
  const scatterData = useMemo(() => {
    const valid = filteredRows.filter(
      (r) =>
        typeof r[xKey] === 'number' &&
        Number.isFinite(r[xKey] as number) &&
        typeof r[yKey] === 'number' &&
        Number.isFinite(r[yKey] as number)
    );
    if (!valid.length) return null;

    const xs = valid.map((r) => r[xKey] as number);
    const ys = valid.map((r) => r[yKey] as number);
    let xMin = Math.min(...xs);
    let xMax = Math.max(...xs);
    let yMin = Math.min(...ys);
    let yMax = Math.max(...ys);
    const xSpan = xMax - xMin || 1;
    const ySpan = yMax - yMin || 1;
    xMin -= xSpan * 0.08;
    xMax += xSpan * 0.08;
    yMin -= ySpan * 0.08;
    yMax += ySpan * 0.08;

    const fit = computeCohortCorrelation(
      valid,
      xKey,
      yKey,
      corrMethod === 'spearman' ? 'pearson' : corrMethod
    );
    const displayCorr = computeCohortCorrelation(valid, xKey, yKey, corrMethod);

    return { valid, xMin, xMax, yMin, yMax, ySpan, fit, displayCorr };
  }, [filteredRows, xKey, yKey, corrMethod]);

  // Matrix cell denominator shift
  const shiftInfo = useMemo(
    () => computeDenominatorShift(allRows, inspectedPair[0], inspectedPair[1]),
    [allRows, inspectedPair]
  );

  // Matrix values precomputed
  const matrixGrid = useMemo(() => {
    return HIDDEN_BIAS_MATRIX_KEYS.map((rKey, i) =>
      HIDDEN_BIAS_MATRIX_KEYS.map((cKey, j) => {
        if (i === j) return { r: 1, n: filteredRows.length };
        const res = computeCohortCorrelation(filteredRows, rKey, cKey, corrMethod);
        return { r: res.r, n: res.n };
      })
    );
  }, [filteredRows, corrMethod]);

  // Ranked Risk Indexes
  const rankedIndexRows = useMemo(() => {
    const valid = filteredRows.filter(
      (r) => typeof r[selectedIndex] === 'number' && Number.isFinite(r[selectedIndex] as number)
    );
    return [...valid]
      .sort((a, b) => (b[selectedIndex] as number) - (a[selectedIndex] as number))
      .slice(0, 20);
  }, [filteredRows, selectedIndex]);

  // Multivariable Driver Model
  const driverModel = useMemo(
    () => runMultivariableDriverModel(filteredRows, driverOutcome, selectedPredictors),
    [filteredRows, driverOutcome, selectedPredictors]
  );

  // Governance Triage (on core cohort >=250 for action portfolio)
  const corePortfolioRows = useMemo(
    () => allRows.filter((r) => r.includeInMainCorr),
    [allRows]
  );

  // Sortable table rows
  const tableRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = filteredRows;
    if (tierFilter !== 'all') {
      list = list.filter((r) => r.interventionTier === tierFilter);
    }
    if (q) {
      list = list.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.nameFr.toLowerCase().includes(q) ||
          r.acronym.toLowerCase().includes(q) ||
          r.sector.toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => {
      const va = a[sortCol];
      const vb = b[sortCol];
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      if (typeof va === 'string' && typeof vb === 'string') {
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return sortAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
  }, [filteredRows, tierFilter, searchQuery, sortCol, sortAsc]);

  const handleExportCsv = () => {
    const csv = exportEnrichedHiddenBiasCsv(allRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gc-equity-hidden-bias-${identityGroup}-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadCsv = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = String(evt.target?.result || '');
      const parsed = parseCustomHiddenBiasCsv(text);
      if (parsed.length > 0) {
        setCustomRows(parsed);
        setCustomFileName(file.name);
        setSelectedAcronym(parsed[0].acronym);
      }
    };
    reader.readAsText(file);
  };

  const togglePredictor = (key: DriverPredictorKey) => {
    setSelectedPredictors((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSort = (col: keyof HiddenBiasOrgRow) => {
    if (sortCol === col) setSortAsc((prev) => !prev);
    else {
      setSortCol(col);
      setSortAsc(false);
    }
  };

  const xMeta = getHiddenBiasMetricMeta(xKey);
  const yMeta = getHiddenBiasMetricMeta(yKey);
  const indexMeta = getHiddenBiasMetricMeta(selectedIndex);

  const strongestDriver = useMemo(() => {
    if (!driverModel.sufficient || !driverModel.coefficients.length) return null;
    return [...driverModel.coefficients].sort(
      (a, b) => Math.abs(b.beta) - Math.abs(a.beta)
    )[0];
  }, [driverModel]);

  const isLiveDepartment = (deptId: string) =>
    !deptId.startsWith('csv-') && departments.some((d) => d.id === deptId);

  return (
    <div className="space-y-6">
      {/* Banner Header */}
      <section className="gc-hero-banner rounded-lg p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
          <div className="max-w-3xl min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0a5795]">
              <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {t(
                  lang,
                  'Systemic Equity & Hidden Bias Diagnostics',
                  'Diagnostic d’équité systémique et de biais cachés'
                )}
              </span>
              <span className="text-[#486174]">·</span>
              <span className="text-[#173044] font-bold">
                {customFileName
                  ? `${t(lang, 'Custom file', 'Fichier personnalisé')}: ${customFileName}`
                  : `${getGroupLabel(identityGroup, lang)} · ${year}`}
              </span>
            </div>
            <h2 className="mt-1 font-display text-lg sm:text-2xl font-bold text-[#173044] tracking-tight">
              {t(
                lang,
                'Representation Illusion, Risk Indexes & Simultaneous Driver Analysis',
                'Illusion de représentation, indices de risque et analyse simultanée des facteurs'
              )}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#2d4d65] leading-relaxed">
              {t(
                lang,
                'Cross-check workforce hiring targets against workplace discrimination, safe complaint confidence, hidden branch hotspots, accommodation gaps, and leadership pledges across 75 federal organizations.',
                'Comparez les cibles d’embauche à la discrimination au travail, à la confiance pour porter plainte, aux foyers cachés par direction, aux mesures d’adaptation et aux engagements des dirigeants dans 75 organisations.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-md transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {t(lang, 'Export Enriched CSV', 'Exporter le CSV enrichi')}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              {t(lang, 'Load Custom CSV', 'Importer un CSV')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                handleUploadCsv(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
            {customRows && (
              <button
                type="button"
                onClick={() => {
                  setCustomRows(null);
                  setCustomFileName(null);
                  setSelectedAcronym('CSC');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#9c3442] bg-[#fbf2f3] hover:bg-[#f6e4e6] border border-[#e3bdc2] rounded-md transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                {t(lang, 'Reset to Federal Data', 'Revenir aux données fédérales')}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Analytical Control Strip */}
      <section
        aria-label={t(lang, 'Diagnostic controls', 'Contrôles de diagnostic')}
        className="gc-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <div>
          <label
            htmlFor="bias-cohort-select"
            className="block text-[11px] font-bold uppercase tracking-wider text-[#153b59] mb-1"
          >
            {t(lang, 'Organization Size Cohort', 'Cohorte de taille')}
          </label>
          <select
            id="bias-cohort-select"
            value={cohort}
            onChange={(e) => setCohort(e.target.value as HiddenBiasCohortMode)}
            className="w-full px-2.5 py-2 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:outline-none focus:border-[#245E94]"
          >
            <option value="ge250">
              {t(lang, 'Core Comparison (250+ staff)', 'Cohorte principale (250+ employés)')}
            </option>
            <option value="ge2000">
              {t(lang, 'Large Departments (2,000+ staff)', 'Grands ministères (2 000+ employés)')}
            </option>
            <option value="all">
              {t(
                lang,
                `All Organizations (n=${allRows.length}, incl. micro-agencies)`,
                `Toutes les organisations (n=${allRows.length}, micro-organismes inclus)`
              )}
            </option>
          </select>
        </div>

        <div>
          <label
            htmlFor="bias-method-select"
            className="block text-[11px] font-bold uppercase tracking-wider text-[#153b59] mb-1"
          >
            {t(lang, 'Link Calculation Method', 'Méthode de calcul du lien')}
          </label>
          <select
            id="bias-method-select"
            value={corrMethod}
            onChange={(e) => setCorrMethod(e.target.value as HiddenBiasCorrMethod)}
            className="w-full px-2.5 py-2 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:outline-none focus:border-[#245E94]"
          >
            <option value="pearson">
              {t(lang, 'Standard Link (Equal weight per org)', 'Lien standard (poids égal par org.)')}
            </option>
            <option value="weighted">
              {t(lang, 'Workforce-Weighted (By staff count)', 'Pondéré selon l’effectif')}
            </option>
            <option value="spearman">
              {t(lang, 'Rank Order (Outlier-Resistant)', 'Corrélation de rangs (robuste)')}
            </option>
          </select>
        </div>

        <div>
          <label
            htmlFor="bias-sector-select"
            className="block text-[11px] font-bold uppercase tracking-wider text-[#153b59] mb-1"
          >
            {t(lang, 'Government Sector', 'Secteur gouvernemental')}
          </label>
          <select
            id="bias-sector-select"
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="w-full px-2.5 py-2 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:outline-none focus:border-[#245E94]"
          >
            <option value="ALL">
              {t(lang, `All Sectors (${sectors.length})`, `Tous les secteurs (${sectors.length})`)}
            </option>
            {sectors.map((sec) => (
              <option key={sec} value={sec}>
                {getSectorLabel(sec, lang)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="bias-search-input"
            className="block text-[11px] font-bold uppercase tracking-wider text-[#153b59] mb-1"
          >
            {t(lang, 'Highlight Organization', 'Mettre en évidence une organisation')}
          </label>
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#486174] absolute left-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="bias-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(lang, 'e.g., CSC, CBSA, GAC, ESDC...', 'ex. SCC, ASFC, AMC, EDSC...')}
              className="w-full pl-8 pr-2.5 py-2 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:outline-none focus:border-[#245E94]"
            />
          </div>
        </div>
      </section>

      {/* Executive KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="gc-card p-4" style={{ borderTop: '3px solid #173044' }}>
          <div className="text-[11px] font-semibold text-[#486174]">
            {t(lang, 'Organizations / Staff Covered', 'Organisations / effectif couvert')}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#173044] font-mono">
            {kpis.orgCount} / {Math.round(kpis.totalEmp).toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-[#486174]">
            {t(lang, 'Employees inside the selected cohort', 'Employés dans la cohorte sélectionnée')}
          </p>
        </div>

        <div className="gc-card p-4" style={{ borderTop: '3px solid #B23844' }}>
          <div className="text-[11px] font-semibold text-[#486174]">
            {t(lang, 'Representation Illusion Rate', 'Taux d’illusion de représentation')}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#9c3442] font-mono">
            {kpis.illusionPct.toFixed(1)}% ({kpis.illusionCount})
          </div>
          <p className="mt-1 text-xs text-[#486174]">
            {t(
              lang,
              'Meet hiring benchmarks yet show high workplace friction',
              'Atteignent les cibles mais montrent une forte friction'
            )}
          </p>
        </div>

        <div className="gc-card p-4" style={{ borderTop: '3px solid #B23844' }}>
          <div className="text-[11px] font-semibold text-[#486174]">
            {t(lang, 'Est. Staff Facing Discrimination', 'Employés estimés touchés')}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#9c3442] font-mono">
            {Math.round(kpis.affected).toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-[#486174]">
            {t(
              lang,
              'Estimated employees reporting discrimination in past 12 months',
              'Estimation du personnel ayant subi de la discrimination (12 mois)'
            )}
          </p>
        </div>

        <div className="gc-card p-4" style={{ borderTop: '3px solid #2D6099' }}>
          <div className="text-[11px] font-semibold text-[#486174]">
            {t(lang, 'Safe Complaints vs. Discrimination', 'Plaintes sûres c. discrimination')}
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-[#0a5795] font-mono">
            {kpis.recourseLink.r !== null
              ? `${corrMethod === 'spearman' ? 'ρ' : 'r'} = ${kpis.recourseLink.r.toFixed(3)}`
              : '—'}
          </div>
          <p className="mt-1 text-xs text-[#486174]">
            {t(
              lang,
              'Lower safety strongly tracks higher reported harm',
              'Moins de sécurité rime fortement avec plus de préjudices'
            )}
          </p>
        </div>
      </section>

      {/* 5 Analytical Sub-Tabs */}
      <div
        role="tablist"
        aria-label={t(lang, 'Hidden bias analytical tools', 'Outils d’analyse des biais cachés')}
        className="flex flex-wrap gap-1.5 border-b border-[#b9cad8]"
      >
        {(
          [
            {
              id: 'quadrant',
              icon: Target,
              en: '1. Representation Illusion Map',
              fr: '1. Carte d’illusion de représentation',
            },
            {
              id: 'matrix',
              icon: Grid3X3,
              en: '2. Denominator-Shift Matrix',
              fr: '2. Matrice d’effet de taille',
            },
            {
              id: 'indexes',
              icon: BarChart3,
              en: '3. 8 Hidden-Bias Indexes',
              fr: '3. 8 indices de biais cachés',
            },
            {
              id: 'drivers',
              icon: Sliders,
              en: '4. Simultaneous Driver Model',
              fr: '4. Modèle des facteurs simultanés',
            },
            {
              id: 'triage',
              icon: Layers,
              en: '5. Action Triage & Full Table',
              fr: '5. Priorités d’action et tableau',
            },
          ] as Array<{ id: BiasSubTab; icon: typeof Target; en: string; fr: string }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold rounded-t-md border border-b-0 -mb-[1px] transition-colors cursor-pointer ${
                active
                  ? 'bg-white text-[#173044] border-[#b9cad8] border-t-[3px] border-t-[#2D6099]'
                  : 'bg-[#eaf3fb]/60 text-[#486174] border-transparent hover:bg-[#eaf3fb] hover:text-[#173044]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'fr' ? tab.fr : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* PANEL 1: REPRESENTATION ILLUSION & QUADRANT SCATTER */}
      {subTab === 'quadrant' && (
        <section className="gc-card p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-[#d8e6f1] pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#153b59]">
                {t(
                  lang,
                  'Representation Illusion & Systemic Friction Map',
                  'Carte de l’illusion de représentation et de la friction systémique'
                )}
              </h3>
              <p className="mt-1 text-xs text-[#486174] max-w-2xl">
                {t(
                  lang,
                  'Tests whether meeting Canadian labour market hiring targets (horizontal axis) actually results in lower discrimination, safer complaint processes, or smaller branch hotspots (vertical axis). Dashed line shows the overall trend.',
                  'Vérifie si l’atteinte des cibles d’embauche (axe horizontal) entraîne réellement moins de discrimination, des plaintes plus sûres ou moins de foyers par direction (axe vertical).'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full lg:w-auto lg:shrink-0">
              <div>
                <label
                  htmlFor="bias-x-axis"
                  className="block text-[11px] font-bold text-[#153b59] mb-1"
                >
                  {t(lang, 'Horizontal Axis (X)', 'Axe horizontal (X)')}
                </label>
                <select
                  id="bias-x-axis"
                  value={xKey}
                  onChange={(e) => {
                    setXKey(e.target.value as HiddenBiasMetricKey);
                    setActivePresetId(null);
                  }}
                  className="w-full px-2.5 py-1.5 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded-md"
                >
                  {HIDDEN_BIAS_METRICS.map((m) => (
                    <option key={m.key} value={m.key}>
                      {lang === 'fr' ? m.labelFr : m.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="bias-y-axis"
                  className="block text-[11px] font-bold text-[#153b59] mb-1"
                >
                  {t(lang, 'Vertical Axis (Y)', 'Axe vertical (Y)')}
                </label>
                <select
                  id="bias-y-axis"
                  value={yKey}
                  onChange={(e) => {
                    setYKey(e.target.value as HiddenBiasMetricKey);
                    setActivePresetId(null);
                  }}
                  className="w-full px-2.5 py-1.5 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded-md"
                >
                  {HIDDEN_BIAS_METRICS.map((m) => (
                    <option key={m.key} value={m.key}>
                      {lang === 'fr' ? m.labelFr : m.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 5 One-Click Presets */}
          <div className="flex flex-wrap gap-2">
            {QUADRANT_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setXKey(preset.xKey);
                    setYKey(preset.yKey);
                    setActivePresetId(preset.id);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#153b59] text-white border-[#153b59]'
                      : 'bg-[#f4f8fc] text-[#153b59] border-[#c6deee] hover:bg-[#eaf3fb]'
                  }`}
                >
                  {lang === 'fr' ? preset.labelFr : preset.labelEn}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* SVG Scatter */}
            <div className="lg:col-span-2 space-y-3">
              <div className="border border-[#c6deee] rounded-md bg-white overflow-x-auto">
                {scatterData ? (
                  <svg
                    viewBox="0 0 760 460"
                    className="w-full h-auto min-h-[380px] block"
                    role="img"
                    aria-label={t(
                      lang,
                      'Interactive quadrant scatter plot of federal organizations',
                      'Nuage de points interactif des organisations fédérales'
                    )}
                  >
                    {(() => {
                      const pad = { l: 68, r: 28, t: 30, b: 54 };
                      const W = 760;
                      const H = 460;
                      const plotW = W - pad.l - pad.r;
                      const plotH = H - pad.t - pad.b;
                      const { valid, xMin, xMax, yMin, yMax, ySpan, fit, displayCorr } =
                        scatterData;
                      const sx = (v: number) => pad.l + ((v - xMin) / (xMax - xMin)) * plotW;
                      const sy = (v: number) =>
                        pad.t + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

                      const ticks = [0, 1, 2, 3, 4, 5];
                      const q = searchQuery.trim().toLowerCase();

                      let trendLine = null;
                      if (fit.r !== null) {
                        const y1 = fit.intercept + fit.slope * xMin;
                        const y2 = fit.intercept + fit.slope * xMax;
                        const cy1 = Math.max(pad.t, Math.min(pad.t + plotH, sy(y1)));
                        const cy2 = Math.max(pad.t, Math.min(pad.t + plotH, sy(y2)));
                        trendLine = (
                          <g>
                            <line
                              x1={pad.l}
                              y1={cy1}
                              x2={pad.l + plotW}
                              y2={cy2}
                              stroke="#2D6099"
                              strokeWidth={2}
                              strokeDasharray="6,4"
                              opacity={0.85}
                            />
                            <rect
                              x={W - pad.r - 168}
                              y={pad.t + 6}
                              width={162}
                              height={24}
                              rx={4}
                              fill="#eaf3fb"
                              stroke="#2D6099"
                            />
                            <text
                              x={W - pad.r - 87}
                              y={pad.t + 22}
                              textAnchor="middle"
                              fontSize="11.5"
                              fontWeight="700"
                              fill="#083c6b"
                            >
                              {displayCorr.r !== null
                                ? `${corrMethod === 'spearman' ? 'ρ' : 'r'} = ${displayCorr.r.toFixed(3)} (n=${displayCorr.n})`
                                : `n=${valid.length}`}
                            </text>
                          </g>
                        );
                      }

                      return (
                        <>
                          {ticks.map((i) => {
                            const xv = xMin + (i / 5) * (xMax - xMin);
                            const yv = yMin + (i / 5) * (yMax - yMin);
                            const gx = sx(xv);
                            const gy = sy(yv);
                            return (
                              <g key={i}>
                                <line
                                  x1={gx}
                                  y1={pad.t}
                                  x2={gx}
                                  y2={pad.t + plotH}
                                  stroke="#e6eff7"
                                  strokeWidth={1}
                                />
                                <text
                                  x={gx}
                                  y={pad.t + plotH + 18}
                                  textAnchor="middle"
                                  fontSize="11"
                                  fill="#486174"
                                >
                                  {xv.toFixed(1)}
                                </text>
                                <line
                                  x1={pad.l}
                                  y1={gy}
                                  x2={pad.l + plotW}
                                  y2={gy}
                                  stroke="#e6eff7"
                                  strokeWidth={1}
                                />
                                <text
                                  x={pad.l - 8}
                                  y={gy + 4}
                                  textAnchor="end"
                                  fontSize="11"
                                  fill="#486174"
                                >
                                  {yv.toFixed(1)}
                                </text>
                              </g>
                            );
                          })}

                          {xMin < 0 && xMax > 0 && (
                            <line
                              x1={sx(0)}
                              y1={pad.t}
                              x2={sx(0)}
                              y2={pad.t + plotH}
                              stroke="#153b59"
                              strokeDasharray="5,4"
                              strokeWidth={1.5}
                            />
                          )}

                          {trendLine}

                          <line
                            x1={pad.l}
                            y1={pad.t + plotH}
                            x2={pad.l + plotW}
                            y2={pad.t + plotH}
                            stroke="#64748b"
                            strokeWidth={1.5}
                          />
                          <line
                            x1={pad.l}
                            y1={pad.t}
                            x2={pad.l}
                            y2={pad.t + plotH}
                            stroke="#64748b"
                            strokeWidth={1.5}
                          />

                          <text
                            x={pad.l + plotW / 2}
                            y={H - 12}
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight="700"
                            fill="#153b59"
                          >
                            {lang === 'fr' ? xMeta.labelFr : xMeta.labelEn}
                          </text>
                          <text
                            x={18}
                            y={pad.t + plotH / 2}
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight="700"
                            fill="#153b59"
                            transform={`rotate(-90 18 ${pad.t + plotH / 2})`}
                          >
                            {lang === 'fr' ? yMeta.labelFr : yMeta.labelEn}
                          </text>

                          {(() => {
                            const placedLabels: Array<{ x: number; y: number }> = [];
                            const ordered = [...valid].sort((a, b) => {
                              const aPri = a.acronym === selectedRow?.acronym ? 2 : (a.employees ?? 0) >= 7000 ? 1 : 0;
                              const bPri = b.acronym === selectedRow?.acronym ? 2 : (b.employees ?? 0) >= 7000 ? 1 : 0;
                              if (aPri !== bPri) return bPri - aPri;
                              return (b.employees ?? 0) - (a.employees ?? 0);
                            });

                            return ordered.map((r) => {
                              const xv = r[xKey] as number;
                              const yv = r[yKey] as number;
                              const cx = sx(xv);
                              const cy = sy(yv);
                              const emp = r.employees ?? 250;
                              const rad = Math.max(5.5, Math.min(22, Math.sqrt(emp) / 9));
                              const acr = lang === 'fr' ? r.acronymFr : r.acronym;
                              const fullName = lang === 'fr' ? r.nameFr : r.name;
                              const isMatch =
                                q.length > 0 &&
                                (acr.toLowerCase().includes(q) || fullName.toLowerCase().includes(q));
                              const isSel = r.acronym === selectedRow?.acronym;
                              const col = TYPOLOGY_COLORS[r.biasTypology];
                              const wantsLabel =
                                emp >= 7000 ||
                                isSel ||
                                isMatch ||
                                Math.abs(yv) >= yMax - ySpan * 0.18;

                              const ly = cy - rad - 4;
                              let showLabel = false;
                              if (wantsLabel) {
                                const collides =
                                  !isSel &&
                                  !isMatch &&
                                  placedLabels.some(
                                    (p) => Math.abs(p.x - cx) < 34 && Math.abs(p.y - ly) < 13
                                  );
                                if (!collides) {
                                  showLabel = true;
                                  placedLabels.push({ x: cx, y: ly });
                                }
                              }

                              return (
                                <g
                                  key={r.deptId}
                                  className="cursor-pointer"
                                  onClick={() => setSelectedAcronym(r.acronym)}
                                >
                                  <circle
                                    cx={cx}
                                    cy={cy}
                                    r={rad}
                                    fill={col}
                                    fillOpacity={isSel || isMatch ? 0.96 : 0.8}
                                    stroke={isSel || isMatch ? '#153b59' : '#ffffff'}
                                    strokeWidth={isSel || isMatch ? 3 : 1.3}
                                  >
                                    <title>
                                      {`${acr} — ${fullName} | ${
                                        lang === 'fr' ? xMeta.shortFr : xMeta.shortEn
                                      }: ${xMeta.format(xv)} | ${
                                        lang === 'fr' ? yMeta.shortFr : yMeta.shortEn
                                      }: ${yMeta.format(yv)}`}
                                    </title>
                                  </circle>
                                  {showLabel && (
                                    <text
                                      x={cx}
                                      y={ly}
                                      textAnchor="middle"
                                      fontSize="10.5"
                                      fontWeight="700"
                                      fill="#153b59"
                                    >
                                      {acr}
                                    </text>
                                  )}
                                </g>
                              );
                            });
                          })()}
                        </>
                      );
                    })()}
                  </svg>
                ) : (
                  <div className="p-12 text-center text-xs text-[#486174]">
                    {t(
                      lang,
                      'No organizations have complete values for both selected indicators in this filter.',
                      'Aucune organisation ne possède des données complètes pour ces deux indicateurs.'
                    )}
                  </div>
                )}
              </div>

              {/* Typology Legend */}
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#173044]">
                {(
                  [
                    [
                      'Representation Illusion',
                      t(
                        lang,
                        'Representation Illusion (Meets target, high friction)',
                        'Illusion de représentation (cible atteinte, forte friction)'
                      ),
                    ],
                    [
                      'Compounded Deficit',
                      t(
                        lang,
                        'Compounded Deficit (Below target + high friction)',
                        'Déficit cumulatif (sous la cible + forte friction)'
                      ),
                    ],
                    [
                      'Pipeline Gap Only',
                      t(
                        lang,
                        'Hiring Pipeline Gap Only (Below target, lower friction)',
                        'Écart de bassin seulement (sous la cible, friction moindre)'
                      ),
                    ],
                    [
                      'Aligned Baseline',
                      t(
                        lang,
                        'Aligned Baseline (Meets target, lower friction)',
                        'Base alignée (cible atteinte, friction moindre)'
                      ),
                    ],
                  ] as Array<[BiasTypologyKey, string]>
                ).map(([key, label]) => (
                  <span key={key} className="inline-flex items-center gap-1.5 font-medium">
                    <span
                      className="w-3 h-3 rounded-full inline-block shrink-0"
                      style={{ backgroundColor: TYPOLOGY_COLORS[key] }}
                    />
                    <span>{label}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Pinned Organization Diagnostic Card */}
            <aside className="bg-[#f4f8fc] border border-[#c6deee] rounded-md p-4 flex flex-col justify-between gap-3">
              {selectedRow ? (
                <>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#245E94]">
                      {t(lang, 'Pinned Organization Profile', 'Profil diagnostique sélectionné')}
                    </div>
                    <h4 className="mt-1 font-display text-base font-bold text-[#153b59] leading-snug">
                      {lang === 'fr' ? selectedRow.acronymFr : selectedRow.acronym} —{' '}
                      {lang === 'fr' ? selectedRow.nameFr : selectedRow.name}
                    </h4>
                    <p className="mt-0.5 text-xs text-[#486174]">
                      {lang === 'fr' ? selectedRow.sectorFr : selectedRow.sector} ·{' '}
                      {selectedRow.sizeTier}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-bold rounded border ${TYPOLOGY_STYLES[selectedRow.biasTypology]}`}
                      >
                        {getTypologyLabel(selectedRow.biasTypology, lang)}
                      </span>
                      <span className="inline-block px-2 py-0.5 text-[11px] font-bold rounded bg-[#153b59] text-white">
                        {getInterventionTierInfo(selectedRow.interventionTier, lang).short}
                      </span>
                    </div>

                    <ul className="mt-3.5 divide-y divide-[#d8e6f1] text-xs">
                      {(
                        [
                          'employees',
                          'representationPct',
                          'labourMarketGap',
                          'discriminationPct',
                          'recourseSafetyPct',
                          'silencingIndex',
                          'unreportedHarmBurdenPct',
                          'branchPeakGap',
                          'pocketDisparityRatio',
                          'sizeAdjustedDiscResidual',
                          'sectorAdjustedDiscResidual',
                          'accommodationGap',
                          'systemicFrictionScore',
                        ] as HiddenBiasMetricKey[]
                      ).map((mKey) => {
                        const meta = getHiddenBiasMetricMeta(mKey);
                        return (
                          <li key={mKey} className="py-1.5 flex items-center justify-between gap-2">
                            <span className="text-[#486174]">
                              {lang === 'fr' ? meta.shortFr : meta.shortEn}
                            </span>
                            <strong className="font-mono text-[#153b59]">
                              {meta.format(selectedRow[mKey])}
                            </strong>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {isLiveDepartment(selectedRow.deptId) && (
                    <button
                      type="button"
                      onClick={() => onOpenDepartment(selectedRow.deptId)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#245E94] hover:bg-[#153b59] rounded-md transition-colors cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      {t(lang, 'Open Full Department Dossier', 'Ouvrir le dossier complet')}
                    </button>
                  )}
                </>
              ) : (
                <p className="text-xs text-[#486174]">
                  {t(lang, 'Click any bubble to inspect its risk profile.', 'Cliquez sur une bulle pour inspecter son profil.')}
                </p>
              )}
            </aside>
          </div>
        </section>
      )}

      {/* PANEL 2: DENOMINATOR-SHIFT CORRELATION MATRIX */}
      {subTab === 'matrix' && (
        <section className="gc-card p-5 space-y-4">
          <div className="border-b border-[#d8e6f1] pb-3.5">
            <h3 className="font-display text-lg font-bold text-[#153b59]">
              {t(
                lang,
                'Cross-Dataset Correlation & Size-Sensitivity Matrix',
                'Matrice de corrélation inter-ensembles et effet de taille'
              )}
            </h3>
            <p className="mt-1 text-xs text-[#486174]">
              {t(
                lang,
                'Click any shaded cell to compare All Organizations against the Core Cohort (250+ staff), Workforce-Weighted, and Rank-Order correlations—exposing statistical artifacts created by tiny micro-agencies.',
                'Cliquez sur une cellule pour comparer toutes les organisations à la cohorte principale (250+ employés), au calcul pondéré et aux rangs afin de détecter les distorsions liées aux micro-organismes.'
              )}
            </p>
          </div>

          {/* Cell Inspector */}
          <div className="gc-card-accent rounded-md p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 text-xs">
              <div className="font-display text-sm font-bold text-[#153b59]">
                {lang === 'fr'
                  ? getHiddenBiasMetricMeta(inspectedPair[0]).labelFr
                  : getHiddenBiasMetricMeta(inspectedPair[0]).labelEn}{' '}
                ↔{' '}
                {lang === 'fr'
                  ? getHiddenBiasMetricMeta(inspectedPair[1]).labelFr
                  : getHiddenBiasMetricMeta(inspectedPair[1]).labelEn}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
                <div className="bg-white border border-[#c6deee] rounded px-2.5 py-1.5">
                  <div className="text-[10px] font-bold uppercase text-[#486174]">
                    {t(lang, 'All Organizations', 'Toutes les org.')}
                  </div>
                  <div className="font-mono font-bold text-[#153b59]">
                    {shiftInfo.allOrgs.r !== null
                      ? `r = ${shiftInfo.allOrgs.r.toFixed(3)} (n=${shiftInfo.allOrgs.n})`
                      : '—'}
                  </div>
                </div>
                <div className="bg-white border border-[#c6deee] rounded px-2.5 py-1.5">
                  <div className="text-[10px] font-bold uppercase text-[#486174]">
                    {t(lang, 'Core Cohort (250+)', 'Cohorte 250+')}
                  </div>
                  <div className="font-mono font-bold text-[#153b59]">
                    {shiftInfo.coreCohort.r !== null
                      ? `r = ${shiftInfo.coreCohort.r.toFixed(3)} (n=${shiftInfo.coreCohort.n})`
                      : '—'}
                  </div>
                  {shiftInfo.shiftDelta !== null && (
                    <div className="text-[10px] text-[#245E94] font-semibold">
                      {t(lang, 'Size shift:', 'Écart de taille :')}{' '}
                      {shiftInfo.shiftDelta > 0 ? '+' : ''}
                      {shiftInfo.shiftDelta.toFixed(3)}
                    </div>
                  )}
                </div>
                <div className="bg-white border border-[#d3e1ed] rounded px-2.5 py-1.5">
                  <div className="text-[10px] font-bold uppercase text-[#486174]">
                    {t(lang, 'Workforce-Weighted', 'Pondéré effectif')}
                  </div>
                  <div className="font-mono font-bold text-[#0a5795]">
                    {shiftInfo.workforceWeighted.r !== null
                      ? `r = ${shiftInfo.workforceWeighted.r.toFixed(3)}`
                      : '—'}
                  </div>
                </div>
                <div className="bg-white border border-[#d3e1ed] rounded px-2.5 py-1.5">
                  <div className="text-[10px] font-bold uppercase text-[#486174]">
                    {t(lang, 'Rank Order (Robust)', 'Rangs (robuste)')}
                  </div>
                  <div className="font-mono font-bold text-[#173044]">
                    {shiftInfo.spearmanRank.r !== null
                      ? `ρ = ${shiftInfo.spearmanRank.r.toFixed(3)}`
                      : '—'}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setXKey(inspectedPair[0]);
                setYKey(inspectedPair[1]);
                setActivePresetId(null);
                setSubTab('quadrant');
              }}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-md transition-colors cursor-pointer shrink-0"
            >
              {t(lang, 'Plot in Quadrant Map', 'Afficher dans le graphique')}
            </button>
          </div>

          {/* 16x16 Heatmap Table */}
          <div className="overflow-x-auto border border-[#b9cad8] rounded-md">
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-[#173044] text-white text-left px-2.5 py-2 font-semibold min-w-[170px] border-b border-r border-[#2D6099]">
                    {t(lang, 'Indicator', 'Indicateur')}
                  </th>
                  {HIDDEN_BIAS_MATRIX_KEYS.map((colKey) => {
                    const meta = getHiddenBiasMetricMeta(colKey);
                    return (
                      <th
                        key={colKey}
                        title={lang === 'fr' ? meta.labelFr : meta.labelEn}
                        className="bg-[#173044] text-white px-1.5 py-2 font-semibold text-center min-w-[56px] border-b border-r border-[#2D6099]/60"
                      >
                        {lang === 'fr' ? meta.shortFr : meta.shortEn}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {HIDDEN_BIAS_MATRIX_KEYS.map((rowKey, i) => {
                  const rowMeta = getHiddenBiasMetricMeta(rowKey);
                  return (
                    <tr key={rowKey}>
                      <th className="sticky left-0 z-10 bg-[#f1f6f9] text-[#173044] text-left px-2.5 py-1.5 font-semibold border-b border-r border-[#d3e1ed]">
                        {lang === 'fr' ? rowMeta.shortFr : rowMeta.shortEn}
                      </th>
                      {HIDDEN_BIAS_MATRIX_KEYS.map((colKey, j) => {
                        if (i === j) {
                          return (
                            <td
                              key={colKey}
                              className="bg-[#eaf3fb] text-[#486174] font-mono text-center px-1.5 py-1.5 border-b border-r border-[#d3e1ed]"
                            >
                              1.00
                            </td>
                          );
                        }
                        const cell = matrixGrid[i][j];
                        const isInspected =
                          (inspectedPair[0] === rowKey && inspectedPair[1] === colKey) ||
                          (inspectedPair[0] === colKey && inspectedPair[1] === rowKey);
                        if (cell.r === null) {
                          return (
                            <td
                              key={colKey}
                              className="text-[#7a91a3] text-center px-1.5 py-1.5 border-b border-r border-[#d3e1ed]"
                            >
                              —
                            </td>
                          );
                        }
                        const alpha = Math.min(0.86, Math.abs(cell.r) * 0.9);
                        const bg =
                          cell.r >= 0
                            ? `rgba(45, 96, 153, ${alpha})`
                            : `rgba(178, 56, 68, ${alpha})`;
                        const fg = Math.abs(cell.r) > 0.45 ? '#ffffff' : '#173044';
                        return (
                          <td
                            key={colKey}
                            onClick={() => setInspectedPair([rowKey, colKey])}
                            style={{ backgroundColor: bg, color: fg }}
                            className={`font-mono font-bold text-center px-1.5 py-1.5 border-b border-r border-[#d3e1ed] cursor-pointer hover:opacity-90 ${
                              isInspected ? 'ring-2 ring-inset ring-[#173044]' : ''
                            }`}
                          >
                            {cell.r.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* PANEL 3: 8 CROSS-SYSTEM RISK INDEXES */}
      {subTab === 'indexes' && (
        <section className="gc-card p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-[#d8e6f1] pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#153b59]">
                {t(
                  lang,
                  '8 Cross-System Risk Indexes (Hidden Bias Detectors)',
                  '8 indices de risque inter-systèmes (détecteurs de biais cachés)'
                )}
              </h3>
              <p className="mt-1 text-xs text-[#486174] max-w-2xl">
                {t(
                  lang,
                  'Combines separate datasets into plain-language risk detectors that uncover silencing pressure, localized branch hotspots, size- and sector-adjusted outliers, and pledge-versus-results gaps.',
                  'Combine plusieurs jeux de données en détecteurs de risque qui exposent le silence forcé, les foyers par direction, les écarts ajustés selon la taille et le secteur, ainsi que l’écart promesses-résultats.'
                )}
              </p>
            </div>
            <div className="w-full lg:w-auto lg:min-w-[280px]">
              <label
                htmlFor="bias-index-select"
                className="block text-[11px] font-bold text-[#153b59] mb-1"
              >
                {t(lang, 'Choose Risk Detector', 'Choisir un détecteur de risque')}
              </label>
              <select
                id="bias-index-select"
                value={selectedIndex}
                onChange={(e) => setSelectedIndex(e.target.value as HiddenBiasMetricKey)}
                className="w-full px-2.5 py-2 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md"
              >
                {DIAGNOSTIC_INDEX_KEYS.map((key) => {
                  const meta = getHiddenBiasMetricMeta(key);
                  return (
                    <option key={key} value={key}>
                      {lang === 'fr' ? meta.labelFr : meta.labelEn}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="gc-card-accent rounded-md p-3.5 text-xs text-[#173044] leading-relaxed">
            <strong className="text-[#153b59]">
              {lang === 'fr' ? indexMeta.labelFr : indexMeta.labelEn}:{' '}
            </strong>
            {lang === 'fr' ? indexMeta.descriptionFr : indexMeta.descriptionEn}
          </div>

          {rankedIndexRows.length > 0 ? (
            <div className="divide-y divide-[#e6eff7]">
              {(() => {
                const maxVal = Math.max(
                  ...rankedIndexRows.map((r) => Math.abs(r[selectedIndex] as number)),
                  0.01
                );
                return rankedIndexRows.map((row, idx) => {
                  const val = row[selectedIndex] as number;
                  const pct = Math.min(100, Math.max(4, (Math.abs(val) / maxVal) * 100));
                  const barColor =
                    idx < 3 ? '#9c3442' : idx < 8 ? '#c96872' : '#2D6099';
                  return (
                    <button
                      key={row.deptId}
                      type="button"
                      onClick={() => {
                        setSelectedAcronym(row.acronym);
                        setSubTab('quadrant');
                      }}
                      className="w-full text-left py-2.5 px-2 hover:bg-[#f4f8fc] rounded grid grid-cols-1 sm:grid-cols-[240px_1fr_92px] items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <div className="text-xs truncate">
                        <span className="font-bold text-[#153b59]">
                          {idx + 1}. {lang === 'fr' ? row.acronymFr : row.acronym}
                        </span>{' '}
                        <span className="text-[#486174]">
                          ({Math.round(row.employees ?? 0).toLocaleString()})
                        </span>
                        <div className="text-[11px] text-[#486174] truncate">
                          {lang === 'fr' ? row.nameFr : row.name}
                        </div>
                      </div>
                      <div className="h-3.5 bg-[#eaf1f7] rounded overflow-hidden">
                        <div
                          className="h-full rounded transition-all"
                          style={{ width: `${pct}%`, backgroundColor: barColor }}
                        />
                      </div>
                      <div className="font-mono text-xs font-bold text-[#153b59] sm:text-right">
                        {indexMeta.format(val)}
                      </div>
                    </button>
                  );
                });
              })()}
            </div>
          ) : (
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                'No organizations in this filter have values for the selected index.',
                'Aucune organisation de cette cohorte n’a de données pour cet indice.'
              )}
            </p>
          )}
        </section>
      )}

      {/* PANEL 4: SIMULTANEOUS MULTIVARIABLE DRIVER MODEL */}
      {subTab === 'drivers' && (
        <section className="gc-card p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-[#d8e6f1] pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#153b59]">
                {t(
                  lang,
                  'Simultaneous Driver Model (Independent Factor Effects)',
                  'Modèle simultané des facteurs (effets indépendants)'
                )}
              </h3>
              <p className="mt-1 text-xs text-[#486174] max-w-2xl">
                {t(
                  lang,
                  'Controls for organization size, workforce representation, safe complaint confidence, hiring bias, and accommodation gaps at the exact same time to isolate which factor truly drives workplace outcomes.',
                  'Contrôle simultanément la taille, la représentation, la sécurité des plaintes, les biais à l’embauche et les mesures d’adaptation pour isoler ce qui explique réellement les résultats.'
                )}
              </p>
            </div>
            <div className="w-full lg:w-auto lg:min-w-[270px]">
              <label
                htmlFor="driver-outcome-select"
                className="block text-[11px] font-bold text-[#153b59] mb-1"
              >
                {t(lang, 'Workplace Outcome to Explain', 'Résultat au travail à expliquer')}
              </label>
              <select
                id="driver-outcome-select"
                value={driverOutcome}
                onChange={(e) => setDriverOutcome(e.target.value as DriverOutcomeKey)}
                className="w-full px-2.5 py-2 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md"
              >
                {DRIVER_OUTCOMES.map((o) => (
                  <option key={o.key} value={o.key}>
                    {lang === 'fr' ? o.labelFr : o.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Factor Checkboxes */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#153b59] mb-2">
              {t(
                lang,
                'Select Factors to Test Simultaneously',
                'Sélectionnez les facteurs à tester simultanément'
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {DRIVER_PREDICTORS.map((pred) => {
                const checked = selectedPredictors.includes(pred.key);
                return (
                  <label
                    key={pred.key}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#eaf3fb] border-[#245E94] text-[#153b59]'
                        : 'bg-white border-[#c6deee] text-[#486174] hover:bg-[#f4f8fc]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePredictor(pred.key)}
                      className="accent-[#245E94]"
                    />
                    <span>{lang === 'fr' ? pred.labelFr : pred.labelEn}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Results */}
          {driverModel.sufficient && driverModel.rSquared !== null ? (
            <div className="space-y-4">
              <div className="gc-card-accent rounded-md p-4 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-bold text-[#153b59]">
                    {t(lang, 'Organizations analyzed:', 'Organisations analysées :')}{' '}
                    <span className="font-mono">{driverModel.n}</span>
                  </span>
                  <span className="font-bold text-[#0a5795]">
                    {t(lang, 'Share of differences explained:', 'Part des écarts expliquée :')}{' '}
                    <span className="font-mono">{(driverModel.rSquared * 100).toFixed(1)}%</span>
                  </span>
                </div>
                {strongestDriver && (
                  <p className="text-[#173044] leading-relaxed">
                    <strong>{t(lang, 'Plain-language takeaway:', 'Conclusion en langage clair :')}</strong>{' '}
                    {(() => {
                      const p = DRIVER_PREDICTORS.find((x) => x.key === strongestDriver.key);
                      const pName = p ? (lang === 'fr' ? p.labelFr : p.labelEn) : strongestDriver.key;
                      const dirEn =
                        strongestDriver.beta < 0
                          ? 'strongly pushes this outcome DOWN'
                          : 'strongly pushes this outcome UP';
                      const dirFr =
                        strongestDriver.beta < 0
                          ? 'fait fortement BAISSER ce résultat'
                          : 'fait fortement MONTER ce résultat';
                      return lang === 'fr'
                        ? `Une fois tous les autres facteurs contrôlés en même temps, « ${pName} » est le levier le plus déterminant et ${dirFr} (effet standardisé ${strongestDriver.beta > 0 ? '+' : ''}${strongestDriver.beta.toFixed(2)}).`
                        : `Even after controlling for every other selected factor at once, "${pName}" is the strongest independent driver and ${dirEn} (standardized effect ${strongestDriver.beta > 0 ? '+' : ''}${strongestDriver.beta.toFixed(2)}).`;
                    })()}
                  </p>
                )}
              </div>

              <div className="overflow-x-auto border border-[#b9cad8] rounded-md">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#173044] text-white">
                      <th className="text-left px-3 py-2.5 font-semibold">
                        {t(lang, 'Tested Factor', 'Facteur testé')}
                      </th>
                      <th className="text-right px-3 py-2.5 font-semibold">
                        {t(lang, 'Independent Effect', 'Effet indépendant')}
                      </th>
                      <th className="text-left px-3 py-2.5 font-semibold w-[45%]">
                        {t(lang, 'Direction & Relative Strength', 'Sens et force relative')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eaf3fb]">
                    {driverModel.coefficients.map((item) => {
                      const meta = DRIVER_PREDICTORS.find((p) => p.key === item.key);
                      const width = Math.min(100, Math.abs(item.beta) * 100);
                      const color = item.beta >= 0 ? '#2D6099' : '#B23844';
                      return (
                        <tr key={item.key} className="bg-white">
                          <td className="px-3 py-2.5 font-semibold text-[#173044]">
                            {meta ? (lang === 'fr' ? meta.labelFr : meta.labelEn) : item.key}
                          </td>
                          <td
                            className="px-3 py-2.5 text-right font-mono font-bold"
                            style={{ color }}
                          >
                            {item.beta > 0 ? '+' : ''}
                            {item.beta.toFixed(3)}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="h-3.5 bg-[#eaf3fb] rounded overflow-hidden">
                              <div
                                className="h-full rounded"
                                style={{ width: `${Math.max(3, width)}%`, backgroundColor: color }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="gc-card-alert rounded-md p-4 flex items-center gap-2.5 text-xs text-[#9c3442]">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {t(
                  lang,
                  `Select at least one factor with enough complete organizations (currently n=${driverModel.n}). Try unchecking Accommodation Satisfaction Gap if filtering to a small sector.`,
                  `Sélectionnez au moins un facteur avec suffisamment d’organisations complètes (actuellement n=${driverModel.n}).`
                )}
              </span>
            </div>
          )}
        </section>
      )}

      {/* PANEL 5: PORTFOLIO ACTION TRIAGE & ENRICHED TABLE */}
      {subTab === 'triage' && (
        <section className="gc-card p-5 space-y-5">
          <div className="border-b border-[#d8e6f1] pb-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#153b59]">
                {t(
                  lang,
                  'Portfolio Action Triage & Full Diagnostic Table',
                  'Priorités d’action par portefeuille et tableau complet'
                )}
              </h3>
              <p className="mt-1 text-xs text-[#486174]">
                {t(
                  lang,
                  'Groups core federal organizations (250+ staff) into four clear action tiers so leaders know whether to focus on department-wide climate, hidden branches, career mobility, or peer learning.',
                  'Classe les organisations principales (250+ employés) en quatre niveaux d’action afin de cibler le climat global, les directions problématiques, la mobilité ou le partage de bonnes pratiques.'
                )}
              </p>
            </div>
            {tierFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setTierFilter('all')}
                className="px-3 py-1.5 text-xs font-semibold text-[#153b59] bg-[#eaf3fb] hover:bg-[#dcebf8] border border-[#b7d3ea] rounded-md cursor-pointer self-start"
              >
                {t(lang, 'Show All Tiers in Table', 'Afficher tous les niveaux')}
              </button>
            )}
          </div>

          {/* 4 Governance Priority Tier Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {(['tier1', 'tier2', 'tier3', 'tier4'] as InterventionTierKey[]).map((tier) => {
              const info = getInterventionTierInfo(tier, lang);
              const members = corePortfolioRows.filter((r) => r.interventionTier === tier);
              const isSelectedTier = tierFilter === tier;
              return (
                <div
                  key={tier}
                  className={`rounded-md border bg-[#f8fbfe] p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                    isSelectedTier ? 'ring-2 ring-[#245E94] border-[#245E94]' : 'border-[#c6deee]'
                  }`}
                  style={{ borderTopWidth: '4px', borderTopColor: info.color }}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => setTierFilter((prev) => (prev === tier ? 'all' : tier))}
                      className="text-left w-full cursor-pointer"
                    >
                      <h4 className="font-display text-xs font-bold text-[#153b59]">
                        {info.short} ({members.length})
                      </h4>
                    </button>
                    <p className="mt-1 text-[11px] text-[#486174] leading-relaxed">{info.desc}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => (
                      <button
                        key={m.deptId}
                        type="button"
                        onClick={() => {
                          setSelectedAcronym(m.acronym);
                          setSubTab('quadrant');
                        }}
                        className="px-2 py-0.5 text-[11px] font-bold text-[#153b59] bg-white hover:bg-[#153b59] hover:text-white border border-[#b9cad8] rounded transition-colors cursor-pointer"
                      >
                        {lang === 'fr' ? m.acronymFr : m.acronym}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Searchable, Sortable Full Table */}
          <div className="overflow-x-auto max-h-[540px] border border-[#c6deee] rounded-md">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#153b59] text-white sticky top-0 z-10">
                  {(
                    [
                      ['acronym', t(lang, 'Code', 'Sigle')],
                      ['name', t(lang, 'Organization', 'Organisation')],
                      ['employees', t(lang, 'Staff', 'Effectif')],
                      ['representationPct', t(lang, 'Workforce %', 'Repr. %')],
                      ['labourMarketGap', t(lang, 'Market Gap', 'Écart marché')],
                      ['discriminationPct', t(lang, 'Discrim.', 'Discrim.')],
                      ['recourseSafetyPct', t(lang, 'Safe Complaint', 'Plainte sûre')],
                      ['silencingIndex', t(lang, 'Silencing', 'Silence')],
                      ['pocketDisparityRatio', t(lang, 'Hotspot ×', 'Foyer ×')],
                      ['sizeAdjustedDiscResidual', t(lang, 'Size Gap', 'Écart taille')],
                      ['sectorAdjustedDiscResidual', t(lang, 'Sector Gap', 'Écart secteur')],
                      ['systemicFrictionScore', t(lang, 'Friction', 'Friction')],
                      ['interventionTier', t(lang, 'Action Tier', 'Priorité')],
                    ] as Array<[keyof HiddenBiasOrgRow, string]>
                  ).map(([col, label]) => (
                    <th
                      key={col}
                      onClick={() => handleSort(col)}
                      className="text-left px-2.5 py-2.5 font-semibold whitespace-nowrap cursor-pointer hover:bg-[#245E94] select-none"
                    >
                      <span className="inline-flex items-center gap-1">
                        {label}
                        <ArrowUpDown className="w-3 h-3 opacity-70" aria-hidden="true" />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6eff7]">
                {tableRows.map((r) => (
                  <tr
                    key={r.deptId}
                    onClick={() => {
                      if (isLiveDepartment(r.deptId)) {
                        onOpenDepartment(r.deptId);
                      } else {
                        setSelectedAcronym(r.acronym);
                        setSubTab('quadrant');
                      }
                    }}
                    className="bg-white even:bg-[#f8fbfe] hover:bg-[#eaf3fb] cursor-pointer transition-colors"
                  >
                    <td className="px-2.5 py-2 font-bold text-[#153b59] whitespace-nowrap">
                      {lang === 'fr' ? r.acronymFr : r.acronym}
                    </td>
                    <td className="px-2.5 py-2 text-[#173044] max-w-[180px] truncate">
                      {lang === 'fr' ? r.nameFr : r.name}
                    </td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                      {getHiddenBiasMetricMeta('employees').format(r.employees)}
                    </td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                      {getHiddenBiasMetricMeta('representationPct').format(r.representationPct)}
                    </td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                      {getHiddenBiasMetricMeta('labourMarketGap').format(r.labourMarketGap)}
                    </td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                      {getHiddenBiasMetricMeta('discriminationPct').format(r.discriminationPct)}
                    </td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                      {getHiddenBiasMetricMeta('recourseSafetyPct').format(r.recourseSafetyPct)}
                    </td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                      {getHiddenBiasMetricMeta('silencingIndex').format(r.silencingIndex)}
                    </td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                      {getHiddenBiasMetricMeta('pocketDisparityRatio').format(
                        r.pocketDisparityRatio
                      )}
                    </td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                      {getHiddenBiasMetricMeta('sizeAdjustedDiscResidual').format(
                        r.sizeAdjustedDiscResidual
                      )}
                    </td>
                    <td className="px-2.5 py-2 font-mono whitespace-nowrap">
                      {getHiddenBiasMetricMeta('sectorAdjustedDiscResidual').format(
                        r.sectorAdjustedDiscResidual
                      )}
                    </td>
                    <td className="px-2.5 py-2 font-mono font-bold text-[#153b59] whitespace-nowrap">
                      {getHiddenBiasMetricMeta('systemicFrictionScore').format(
                        r.systemicFrictionScore
                      )}
                    </td>
                    <td
                      className="px-2.5 py-2 whitespace-nowrap text-[11px] font-semibold"
                      title={getInterventionTierInfo(r.interventionTier, lang).title}
                    >
                      <span className="inline-flex items-center gap-1.5 text-[#153b59]">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{
                            backgroundColor: getInterventionTierInfo(r.interventionTier, lang).color,
                          }}
                        />
                        <span>
                          {r.interventionTier === 'tier1'
                            ? t(lang, 'Tier 1: Climate', 'Niv. 1 : Climat')
                            : r.interventionTier === 'tier2'
                              ? t(lang, 'Tier 2: Branches', 'Niv. 2 : Directions')
                              : r.interventionTier === 'tier3'
                                ? t(lang, 'Tier 3: Mobility', 'Niv. 3 : Mobilité')
                                : t(lang, 'Tier 4: Benchmark', 'Niv. 4 : Référence')}
                        </span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
