import { useMemo, useState } from 'react';
import rawSnapshot from './data/gcEquitySnapshot.json';
import {
  DashboardFilters,
  GcEquitySnapshot,
  Language,
  SmartInsight,
  ViewTab,
} from './types/equity';
import {
  buildCorrelationMatrix,
  buildFilteredCsv,
  filterDepartments,
  generateSmartInsights,
  getMetricCatalog,
} from './utils/analytics';
import { TopBar } from './components/TopBar';
import { FilterToolbar } from './components/FilterToolbar';
import { KpiStrip } from './components/KpiStrip';
import { CorrelationMatrixView } from './components/CorrelationMatrixView';
import { IdentityBarriersView } from './components/IdentityBarriersView';
import { TimelinesView } from './components/TimelinesView';
import { BranchesSectorsView } from './components/BranchesSectorsView';
import { SmartInsightsPanel } from './components/SmartInsightsPanel';
import { DepartmentDossierModal } from './components/DepartmentDossierModal';
import { SourcesFooter } from './components/SourcesFooter';
import { t } from './utils/i18n';

const snapshot = rawSnapshot as unknown as GcEquitySnapshot;

const INITIAL_FILTERS: DashboardFilters = {
  identityGroup: 'all',
  sector: 'All',
  sizeBand: 'All',
  year: 2025,
  search: '',
};

function getInitialLang(): Language {
  if (typeof window === 'undefined') return 'en';
  const params = new URLSearchParams(window.location.search);
  return params.get('lang') === 'fr' ? 'fr' : 'en';
}

export default function App() {
  const [lang, setLang] = useState<Language>(getInitialLang);
  const [activeView, setActiveView] = useState<ViewTab>('matrix');
  const [filters, setFilters] = useState<DashboardFilters>(INITIAL_FILTERS);
  const [selectedPair, setSelectedPair] = useState<{ xId: string; yId: string }>({
    xId: 'snps_sta14a',
    yId: 'pses_q65',
  });
  const [activeDeptId, setActiveDeptId] = useState<string | null>(null);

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

  const activeDepartment = useMemo(
    () => snapshot.departments.find((d) => d.id === activeDeptId) || null,
    [activeDeptId]
  );

  const handleChangeFilters = (next: Partial<DashboardFilters>) => {
    setFilters((prev) => ({ ...prev, ...next }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const handleInsightAction = (action: NonNullable<SmartInsight['action']>) => {
    if (action.type === 'select_pair' && action.xMetricId && action.yMetricId) {
      setSelectedPair({ xId: action.xMetricId, yId: action.yMetricId });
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

  return (
    <div id="workspace-top" className="min-h-screen flex flex-col bg-[#F6F8FA] text-[#0F1D2E]">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onExportCsv={handleExportCsv}
        lang={lang}
      />

      <FilterToolbar
        filters={filters}
        sectors={sectors}
        lang={lang}
        filteredCount={filteredDepartments.length}
        totalCount={snapshot.departments.length}
        onChangeFilters={handleChangeFilters}
        onResetFilters={handleResetFilters}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'fr' : 'en'))}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        <KpiStrip
          departments={filteredDepartments}
          filters={filters}
          matrix={matrix}
          metrics={metrics}
          insights={insights}
          lang={lang}
        />

        {filteredDepartments.length === 0 ? (
          <section className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
            <h2 className="font-display text-base font-bold text-[#0F1D2E]">
              {t(lang, 'No organizations match your filters', 'Aucune organisation ne correspond à vos filtres')}
            </h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              {t(
                lang,
                'Try clearing the search query or broadening the sector and organization size filters to restore cross-dataset correlations.',
                'Essayez d’effacer la recherche ou d’élargir les filtres de secteur et de taille pour afficher les corrélations.'
              )}
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2942] hover:bg-[#193B5C] rounded-md cursor-pointer"
            >
              {t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
            </button>
          </section>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 min-w-0">
              {activeView === 'matrix' && (
                <CorrelationMatrixView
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
      </main>

      <SourcesFooter snapshot={snapshot} lang={lang} />

      <DepartmentDossierModal
        department={activeDepartment}
        lang={lang}
        onClose={() => setActiveDeptId(null)}
      />
    </div>
  );
}
