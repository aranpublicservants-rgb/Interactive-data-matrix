import { ExternalLink, RotateCcw, Search } from 'lucide-react';
import { DashboardFilters, IdentityGroupKey, Language, SizeBand } from '../types/equity';
import { AVAILABLE_YEARS } from '../utils/analytics';
import { IDENTITY_GROUPS, getSectorLabel, t } from '../utils/i18n';

interface FilterToolbarProps {
  filters: DashboardFilters;
  sectors: string[];
  lang: Language;
  filteredCount: number;
  totalCount: number;
  onChangeFilters: (next: Partial<DashboardFilters>) => void;
  onResetFilters: () => void;
  onToggleLang: () => void;
}

const SIZE_BANDS: Array<{ value: SizeBand; en: string; fr: string }> = [
  { value: 'All', en: 'All org sizes', fr: 'Toutes tailles' },
  { value: 'Large (10,000+)', en: 'Large (10,000+)', fr: 'Grandes (10 000+)' },
  { value: 'Medium (2,000–9,999)', en: 'Medium (2,000–9,999)', fr: 'Moyennes (2 000–9 999)' },
  { value: 'Small (<2,000)', en: 'Small (<2,000)', fr: 'Petites (<2 000)' },
];

export function FilterToolbar({
  filters,
  sectors,
  lang,
  filteredCount,
  totalCount,
  onChangeFilters,
  onResetFilters,
  onToggleLang,
}: FilterToolbarProps) {
  const hasActiveFilters =
    filters.identityGroup !== 'all' ||
    filters.sector !== 'All' ||
    filters.sizeBand !== 'All' ||
    filters.year !== 2025 ||
    filters.search.trim() !== '';

  return (
    <section
      aria-label={t(lang, 'Dataset filters', 'Filtres des jeux de données')}
      className="bg-white border-b border-slate-200"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-3.5">
        {/* Top editorial context row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#0F1D2E]">
              {t(
                lang,
                'Federal Public Service Cross-Dataset Barrier Explorer',
                'Explorateur inter-jeux des obstacles dans la fonction publique fédérale'
              )}
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
              {t(
                lang,
                'Correlating TBS representation (2017–2025), PSES 2024 workplace surveys, SNPS 2025 staffing fairness, pay equity, and branch-level gaps.',
                'Corrélation des données du SCT (2017–2025), du SAFF 2024, du SDIP 2025, de l’équité salariale et des écarts par direction.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
            <a
              href={`https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/index.html?lang=${lang}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-[#0F2942] hover:underline whitespace-nowrap"
            >
              <span>{t(lang, 'GC-Equity-Equite-GC Portal', 'Portail Équité-GC')}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <button
              type="button"
              onClick={onToggleLang}
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer whitespace-nowrap"
              aria-label={t(lang, 'Switch language to French', 'Passer en anglais')}
            >
              {lang === 'en' ? 'Français' : 'English'}
            </button>
          </div>
        </div>

        {/* Identity Group segmented selector */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
              {t(lang, 'Identity group:', 'Groupe d’identité :')}
            </span>
            <div
              role="group"
              aria-label={t(lang, 'Identity group filter', 'Filtre par groupe d’identité')}
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md"
            >
              {IDENTITY_GROUPS.map((g) => {
                const active = filters.identityGroup === g.key;
                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => onChangeFilters({ identityGroup: g.key as IdentityGroupKey })}
                    aria-pressed={active}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0F2942] ${
                      active
                        ? 'bg-white text-[#0F2942] font-semibold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang === 'fr' ? g.shortFr : g.shortEn}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Secondary controls row: Sector, Size, Timeline Year, Search, Reset */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center pt-1">
          <div className="lg:col-span-3">
            <label htmlFor="filter-sector" className="sr-only">
              {t(lang, 'Sector or portfolio', 'Secteur ou portefeuille')}
            </label>
            <select
              id="filter-sector"
              value={filters.sector}
              onChange={(e) => onChangeFilters({ sector: e.target.value })}
              className="w-full h-9 px-3 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md focus:border-[#0F2942] focus:outline-none"
            >
              <option value="All">{getSectorLabel('All', lang)}</option>
              {sectors.map((s) => (
                <option key={s} value={s}>
                  {getSectorLabel(s, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-size" className="sr-only">
              {t(lang, 'Organization size', 'Taille de l’organisation')}
            </label>
            <select
              id="filter-size"
              value={filters.sizeBand}
              onChange={(e) => onChangeFilters({ sizeBand: e.target.value as SizeBand })}
              className="w-full h-9 px-3 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md focus:border-[#0F2942] focus:outline-none"
            >
              {SIZE_BANDS.map((sb) => (
                <option key={sb.value} value={sb.value}>
                  {lang === 'fr' ? sb.fr : sb.en}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3 flex items-center gap-2.5 px-3 h-9 border border-slate-300 rounded-md bg-white">
            <label
              htmlFor="filter-year"
              className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0"
            >
              {t(lang, 'Timeline:', 'Année :')}
            </label>
            <input
              id="filter-year"
              type="range"
              min={AVAILABLE_YEARS[0]}
              max={AVAILABLE_YEARS[AVAILABLE_YEARS.length - 1]}
              step={1}
              value={filters.year}
              onChange={(e) => onChangeFilters({ year: Number(e.target.value) })}
              className="w-full accent-[#0F2942] cursor-pointer"
            />
            <span className="font-mono text-xs font-semibold text-[#0F2942] tabular-nums shrink-0">
              {filters.year}
            </span>
          </div>

          <div className="lg:col-span-3 relative">
            <label htmlFor="filter-search" className="sr-only">
              {t(lang, 'Search departments or branches', 'Rechercher ministères ou directions')}
            </label>
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="filter-search"
              type="search"
              value={filters.search}
              onChange={(e) => onChangeFilters({ search: e.target.value })}
              placeholder={t(
                lang,
                'Filter department, acronym, or branch…',
                'Filtrer ministère, sigle ou direction…'
              )}
              className="w-full h-9 pl-8 pr-3 text-xs text-slate-800 bg-white border border-slate-300 rounded-md placeholder:text-slate-400 focus:border-[#0F2942] focus:outline-none"
            />
          </div>

          <div className="lg:col-span-1 flex items-center justify-between lg:justify-end gap-2">
            <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              {filteredCount}/{totalCount}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                title={t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
                aria-label={t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
                className="inline-flex items-center justify-center w-8 h-8 text-slate-600 hover:text-[#0F2942] hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
