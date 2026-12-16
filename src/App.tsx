import { useEffect, useMemo, useRef, useState } from 'react';
import rawSnapshot from './data/gcEquitySnapshot.json';
import {
  DashboardFilters,
  GcEquitySnapshot,
  Language,
  SmartInsight,
  ViewTab,
} from './types/equity';
import {
  AVAILABLE_YEARS,
  buildCorrelationMatrix,
  buildFilteredCsv,
  filterDepartments,
  generatePlainLanguageConclusions,
  generateSmartInsights,
  getMetricCatalog,
} from './utils/analytics';
import { TopBar } from './components/TopBar';
import { FilterToolbar } from './components/FilterToolbar';
import { KpiStrip } from './components/KpiStrip';
import { ConclusionsAtlasView } from './components/ConclusionsAtlasView';
import { HiddenBiasExplorerView } from './components/HiddenBiasExplorerView';
import { SpatialObservatory3D } from './components/SpatialObservatory3D';
import { PredictiveLabView } from './components/PredictiveLabView';
import { WorkplaceAccommodationReader } from './components/WorkplaceAccommodationReader';
import { ThemeOverview } from './components/ThemeOverview';
import { CorrelationMatrixView } from './components/CorrelationMatrixView';
import { CreateChart } from './components/CreateChart';
import { IdentityBarriersView } from './components/IdentityBarriersView';
import { TimelinesView } from './components/TimelinesView';
import { BranchesSectorsView } from './components/BranchesSectorsView';
import { SmartInsightsPanel } from './components/SmartInsightsPanel';
import { DepartmentDossierModal } from './components/DepartmentDossierModal';
import { PlainLanguageGuide } from './components/PlainLanguageGuide';
import { SourcesFooter } from './components/SourcesFooter';
import { IDENTITY_GROUPS, t } from './utils/i18n';

const originalSnapshot = rawSnapshot as unknown as GcEquitySnapshot;
// The source uses English for these four nameFr fields. Keep the original
// records and use the organizations' published French names at the app boundary.
const officialFrenchNames: Readonly<Partial<Record<string, string>>> = {
  'canada-revenue-agency': 'Agence du revenu du Canada',
  'canadian-food-inspection-agency': 'Agence canadienne d’inspection des aliments',
  'parks-canada': 'Parcs Canada',
  'national-research-council-canada': 'Conseil national de recherches Canada',
};
const snapshot: GcEquitySnapshot = {
  ...originalSnapshot,
  departments: originalSnapshot.departments.map((department) => {
    const nameFr = officialFrenchNames[department.id];
    return nameFr ? { ...department, nameFr } : department;
  }),
};

const INITIAL_FILTERS: DashboardFilters = {
  identityGroup: 'all',
  sector: 'All',
  sizeBand: 'All',
  year: 2025,
  search: '',
};

function getInitialFilters(): DashboardFilters {
  if (typeof window === 'undefined') return INITIAL_FILTERS;
  const params = new URLSearchParams(window.location.search);
  const groups = params.getAll('group');
  const years = params.getAll('year');
  const group = groups.length === 1
    ? IDENTITY_GROUPS.find(({ key }) => key === groups[0])
    : undefined;
  const year = years.length === 1
    ? AVAILABLE_YEARS.find((candidate) => String(candidate) === years[0])
    : undefined;
  return {
    ...INITIAL_FILTERS,
    identityGroup: group?.key ?? INITIAL_FILTERS.identityGroup,
    year: year ?? INITIAL_FILTERS.year,
  };
}

function getInitialLang(): Language {
  if (typeof window === 'undefined') return 'en';
  const params = new URLSearchParams(window.location.search);
  return params.get('lang') === 'fr' ? 'fr' : 'en';
}

export default function App() {
  const [lang, setLang] = useState<Language>(getInitialLang);
  const [matrixMode, setMatrixMode] = useState<'theme' | 'advanced' | 'accommodation' | 'chart'>(() => {
    const view = new URLSearchParams(window.location.search).get('view');
    return view === 'matrix' ? 'advanced' : view === 'accommodation' ? 'accommodation' : 'theme';
  });
  const mainRef = useRef<HTMLElement>(null);
  const [activeView, setActiveView] = useState<ViewTab>('matrix');
  const [filters, setFilters] = useState<DashboardFilters>(getInitialFilters);
  const [isPlayingTimeline, setIsPlayingTimeline] = useState<boolean>(false);
  const [selectedPair, setSelectedPair] = useState<{ xId: string; yId: string }>({
    xId: 'snps_sta14a',
    yId: 'pses_q65',
  });
  const [activeDeptId, setActiveDeptId] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [textSize, setTextSize] = useState<'standard' | 'large'>('standard');
  const [highContrast, setHighContrast] = useState<boolean>(false);

  // Sync ARAN accessibility preferences to <html>
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (textSize === 'large') {
      document.documentElement.dataset.textSize = 'large';
    } else {
      delete document.documentElement.dataset.textSize;
    }
    if (highContrast) {
      document.documentElement.dataset.contrast = 'on';
    } else {
      delete document.documentElement.dataset.contrast;
    }
  }, [textSize, highContrast]);

  // Keep document title, language, and ?lang= query parameter synced for GC Equity GitHub Pages linking
  useEffect(() => {
    if (typeof window === 'undefined') return;
    document.documentElement.lang = lang;
    document.title =
      lang === 'fr'
        ? 'Carrefour interactif de visualisation des données — Équité-GC'
        : 'Interactive Data Visualisation Hub — GC Equity';
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('lang') !== lang) {
        url.searchParams.set('lang', lang);
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore history errors inside restricted sandboxes
    }
  }, [lang]);

  const chartOpening = activeView === 'matrix' && matrixMode === 'chart';

  // 4D Timeline playback (cycles smoothly 2017 -> 2025)
  useEffect(() => {
    if (!isPlayingTimeline || chartOpening) return;
    const id = window.setInterval(() => {
      setFilters((prev) => {
        const idx = (AVAILABLE_YEARS as readonly number[]).indexOf(prev.year);
        const nextYr =
          idx < 0 || idx >= AVAILABLE_YEARS.length - 1
            ? AVAILABLE_YEARS[0]
            : AVAILABLE_YEARS[idx + 1];
        return { ...prev, year: nextYr };
      });
    }, 1150);
    return () => window.clearInterval(id);
  }, [isPlayingTimeline, chartOpening]);

  const sectors = useMemo(
    () => [...new Set(snapshot.departments.map((d) => d.sector))].sort(),
    []
  );

  const filteredDepartments = useMemo(
    () => filterDepartments(snapshot.departments, filters),
    [filters]
  );

  const metrics = useMemo(
    () => getMetricCatalog(filters.identityGroup, filters.year),
    [filters.identityGroup, filters.year]
  );

  const matrix = useMemo(
    () =>
      buildCorrelationMatrix(
        filteredDepartments,
        metrics,
        filters.identityGroup,
        filters.year
      ),
    [filteredDepartments, metrics, filters.identityGroup, filters.year]
  );

  const insights = useMemo(
    () =>
      generateSmartInsights(
        snapshot,
        filteredDepartments,
        filters,
        matrix,
        metrics
      ),
    [filteredDepartments, filters, matrix, metrics]
  );

  const conclusions = useMemo(
    () =>
      generatePlainLanguageConclusions(
        snapshot,
        filteredDepartments,
        filters,
        matrix
      ),
    [filteredDepartments, filters, matrix]
  );

  const activeDepartment = useMemo(
    () => snapshot.departments.find((d) => d.id === activeDeptId) || null,
    [activeDeptId]
  );

  const handleChangeFilters = (next: Partial<DashboardFilters>) => {
    if (next.year !== undefined) {
      setIsPlayingTimeline(false);
    }
    setFilters((prev) => ({ ...prev, ...next }));
  };

  const handleResetFilters = () => {
    setIsPlayingTimeline(false);
    setFilters(INITIAL_FILTERS);
  };

  const handleInsightAction = (action: NonNullable<SmartInsight['action']>) => {
    if (action.type === 'select_pair' && action.xMetricId && action.yMetricId) {
      setSelectedPair({ xId: action.xMetricId, yId: action.yMetricId });
      setMatrixMode('advanced');
      setActiveView('matrix');
    } else if (action.type === 'open_dept' && action.deptId) {
      setActiveDeptId(action.deptId);
    } else if (action.type === 'switch_view' && action.view) {
      setActiveView(action.view);
    }
  };

  const handleExportCsv = () => {
    const csv = buildFilteredCsv(
      filteredDepartments,
      filters.identityGroup,
      filters.year
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gc-equity-correlations-${filters.identityGroup}-${filters.year}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isFullWidthStage =
    activeView === 'spatial' || activeView === 'predictive' || activeView === 'bias';
  const isDeepDiveView =
    activeView === 'barriers' || activeView === 'timelines' || activeView === 'branches';

  const themeOpening = activeView === 'matrix' && matrixMode === 'theme';
  const scopeFilters = (
    <FilterToolbar
      controlsOnly={themeOpening}
      filters={filters}
      sectors={sectors}
      lang={lang}
      filteredCount={filteredDepartments.length}
      totalCount={snapshot.departments.length}
      isPlayingTimeline={isPlayingTimeline}
      onTogglePlayTimeline={() => setIsPlayingTimeline((p) => !p)}
      onChangeFilters={handleChangeFilters}
      onResetFilters={handleResetFilters}
    />
  );

  return (
    <div
      id="workspace-top"
      className="min-h-screen flex flex-col bg-[#f1f6f9] text-[#173044] overflow-x-clip"
    >
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onExportCsv={chartOpening ? undefined : handleExportCsv}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'fr' : 'en'))}
        onOpenGuide={() => setGuideOpen(true)}
        textSize={textSize}
        onChangeTextSize={setTextSize}
        highContrast={highContrast}
        onToggleHighContrast={() => setHighContrast((v) => !v)}
        lang={lang}
      />

      {!themeOpening && !chartOpening && scopeFilters}

      <main ref={mainRef} tabIndex={-1} className="flex-1 max-w-[1260px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5">
        {activeView === 'matrix' && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t(lang, 'Comparison view', 'Vue de comparaison')}>
            <button type="button" aria-pressed={matrixMode === 'theme'} onClick={() => setMatrixMode('theme')}
              className="min-h-11 rounded-md px-3 py-2 border border-[#b9cad8] aria-pressed:bg-[#245E94] aria-pressed:text-white text-sm font-semibold">
              {t(lang, 'Compare by theme', 'Comparer par thème')}
            </button>
            <button type="button" aria-pressed={matrixMode === 'accommodation'} onClick={() => setMatrixMode('accommodation')}
              className="min-h-11 rounded-md px-3 py-2 border border-[#b9cad8] aria-pressed:bg-[#245E94] aria-pressed:text-white text-sm font-semibold">
              {t(lang, 'Workplace accommodation', 'Adaptation au travail')}
            </button>
            {!themeOpening && <>
            <button type="button" aria-pressed={matrixMode === 'advanced'} onClick={() => setMatrixMode('advanced')}
              className="min-h-11 rounded-md px-3 py-2 border border-[#b9cad8] aria-pressed:bg-[#245E94] aria-pressed:text-white text-sm font-semibold">
              {t(lang, 'Advanced matrix', 'Matrice avancée')}
            </button>
            <button type="button" aria-pressed={matrixMode === 'chart'} onClick={() => setMatrixMode('chart')}
              className="min-h-11 rounded-md px-3 py-2 border border-[#b9cad8] aria-pressed:bg-[#245E94] aria-pressed:text-white text-sm font-semibold">
              {t(lang, 'Create a chart', 'Créer un graphique')}
            </button>
            </>}
          </div>
        )}
        {activeView === 'matrix' && matrixMode === 'theme' && (
          <ThemeOverview departments={filteredDepartments} filters={filters} lang={lang} onOpenDepartment={setActiveDeptId} scopeFilters={scopeFilters} overviewActions={
            <div className="flex flex-wrap gap-2 py-2" role="group" aria-label={t(lang, 'Interactive visualisation tools', 'Outils interactifs de visualisation')}>
              <button type="button" className="min-h-11 rounded-md bg-[#245E94] px-4 py-2 font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#245E94]"
                onClick={() => { setMatrixMode('chart'); mainRef.current?.focus(); }}>
                {t(lang, 'Build Your Own Chart', 'Créer votre graphique')}
              </button>
              <button type="button" className="min-h-11 rounded-md border border-[#245E94] bg-white px-4 py-2 font-semibold text-[#173044] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#245E94]"
                onClick={() => { setMatrixMode('advanced'); mainRef.current?.focus(); }}>
                {t(lang, 'Explore Full Matrix', 'Explorer la matrice complète')}
              </button>
            </div>
          } />
        )}
        {activeView === 'matrix' && matrixMode === 'accommodation' && (
          <WorkplaceAccommodationReader lang={lang} organizations={filteredDepartments} onOpenDepartment={setActiveDeptId} />
        )}
        {chartOpening && (
          <CreateChart departments={snapshot.departments} lang={lang} initialGroup={filters.identityGroup} />
        )}
        {!(activeView === 'matrix' && matrixMode !== 'advanced') && <>
        <p className="border-s-[3px] border-[#B23844] ps-3 text-sm leading-relaxed text-[#486174]">
          {t(lang, 'Correlations compare organizations. They do not show that one measure caused another. The scenario tools show what might happen under the assumptions you select, not a prediction of actual results.', 'Les corrélations comparent les organismes. Elles ne montrent pas qu’une mesure en cause une autre. Les outils de scénarios illustrent ce qui pourrait se produire selon les hypothèses choisies, sans prédire les résultats réels.')}
        </p>
        <KpiStrip
          departments={filteredDepartments}
          filters={filters}
          matrix={matrix}
          metrics={metrics}
          insights={insights}
          lang={lang}
        />

        {isDeepDiveView && (
          <div
            role="tablist"
            aria-label={t(lang, 'Detailed deep dive sections', 'Sections d’analyse détaillée')}
            className="flex flex-wrap items-center gap-1.5 gc-card p-1.5"
          >
            {(
              [
                {
                  id: 'branches',
                  en: 'Branches to Watch Out For & Sectors',
                  fr: 'Directions à surveiller et secteurs',
                },
                {
                  id: 'barriers',
                  en: 'Identity & Intersectional Groups (68+)',
                  fr: 'Identités et groupes intersectionnels (68+)',
                },
                {
                  id: 'timelines',
                  en: 'Timelines, Pay & Career Pipelines',
                  fr: 'Tendances, salaires et filières',
                },
              ] as Array<{ id: ViewTab; en: string; fr: string }>
            ).map((sub) => {
              const active = activeView === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveView(sub.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-[0.48rem] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2D6099] text-white font-semibold'
                      : 'text-[#2d4d65] hover:text-[#083c6b] hover:bg-[#eaf3fb]'
                  }`}
                >
                  {lang === 'fr' ? sub.fr : sub.en}
                </button>
              );
            })}
          </div>
        )}

        {filteredDepartments.length === 0 ? (
          <section className="gc-card p-10 text-center space-y-3">
            <h2 className="font-display text-base font-bold text-[#153b59]">
              {t(lang, 'No organizations match your filters', 'Aucune organisation ne correspond à vos filtres')}
            </h2>
            <p className="text-xs text-[#486174] max-w-md mx-auto">
              {t(
                lang,
                'Try clearing the search box or choosing a broader sector or organization size to see cross-dataset comparisons.',
                'Essayez d’effacer la recherche ou d’élargir les filtres de secteur et de taille pour afficher les comparaisons.'
              )}
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#245E94] hover:bg-[#153b59] rounded-md cursor-pointer"
            >
              {t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
            </button>
          </section>
        ) : isFullWidthStage ? (
          <div className="space-y-6">
            {activeView === 'bias' && (
              <HiddenBiasExplorerView
                departments={snapshot.departments}
                identityGroup={filters.identityGroup}
                year={filters.year}
                lang={lang}
                onOpenDepartment={setActiveDeptId}
              />
            )}

            {activeView === 'spatial' && (
              <SpatialObservatory3D
                snapshot={snapshot}
                departments={filteredDepartments}
                metrics={metrics}
                filters={filters}
                lang={lang}
                isPlayingTimeline={isPlayingTimeline}
                onTogglePlayTimeline={() => setIsPlayingTimeline((p) => !p)}
                onOpenDepartment={setActiveDeptId}
              />
            )}

            {activeView === 'predictive' && (
              <PredictiveLabView
                snapshot={snapshot}
                departments={filteredDepartments}
                identityGroup={filters.identityGroup}
                year={filters.year}
                lang={lang}
                onOpenDepartment={setActiveDeptId}
              />
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 min-w-0">
              {activeView === 'conclusions' && (
                <ConclusionsAtlasView
                  snapshot={snapshot}
                  departments={filteredDepartments}
                  conclusions={conclusions}
                  identityGroup={filters.identityGroup}
                  lang={lang}
                  onAction={handleInsightAction}
                  onOpenDepartment={setActiveDeptId}
                />
              )}

              {activeView === 'matrix' && (
                <CorrelationMatrixView
                  departments={filteredDepartments}
                  metrics={metrics}
                  matrix={matrix}
                  selectedPair={selectedPair}
                  filters={filters}
                  lang={lang}
                  onSelectPair={(xId, yId) => setSelectedPair({ xId, yId })}
                  onOpenDepartment={setActiveDeptId}
                />
              )}

              {activeView === 'barriers' && (
                <IdentityBarriersView
                  snapshot={snapshot}
                  departments={filteredDepartments}
                  year={filters.year}
                  lang={lang}
                  onOpenDepartment={setActiveDeptId}
                />
              )}

              {activeView === 'timelines' && (
                <TimelinesView
                  snapshot={snapshot}
                  departments={filteredDepartments}
                  activeYear={filters.year}
                  identityGroup={filters.identityGroup}
                  lang={lang}
                  onSelectYear={(yr) => handleChangeFilters({ year: yr })}
                />
              )}

              {activeView === 'branches' && (
                <BranchesSectorsView
                  snapshot={snapshot}
                  departments={filteredDepartments}
                  allDepartments={snapshot.departments}
                  identityGroup={filters.identityGroup}
                  activeSector={filters.sector}
                  year={filters.year}
                  lang={lang}
                  onSelectSector={(sector) => handleChangeFilters({ sector })}
                  onOpenDepartment={setActiveDeptId}
                />
              )}
            </div>

            <div className="xl:col-span-4 xl:sticky xl:top-20">
              <SmartInsightsPanel
                insights={insights}
                lang={lang}
                onAction={handleInsightAction}
              />
            </div>
          </div>
        )}
        </>}
      </main>

      <SourcesFooter snapshot={snapshot} lang={lang} />

      <DepartmentDossierModal
        department={activeDepartment}
        lang={lang}
        onClose={() => setActiveDeptId(null)}
      />

      <PlainLanguageGuide
        open={guideOpen}
        lang={lang}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
}
