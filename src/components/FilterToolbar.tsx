import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { DashboardFilters, IdentityGroupKey, Language, SizeBand } from '../types/equity';
import { AVAILABLE_YEARS } from '../utils/analytics';
import { IDENTITY_GROUPS, getGroupLabel, getSectorLabel, t } from '../utils/i18n';

interface FilterToolbarProps {
  filters: DashboardFilters;
  sectors: string[];
  lang: Language;
  filteredCount: number;
  totalCount: number;
  isPlayingTimeline: boolean;
  onTogglePlayTimeline: () => void;
  onChangeFilters: (next: Partial<DashboardFilters>) => void;
  onResetFilters: () => void;
}

const SIZE_BANDS: Array<{ value: SizeBand; en: string; fr: string }> = [
  { value: 'All', en: 'All organization sizes', fr: 'Toutes les tailles' },
  { value: 'Large (10,000+)', en: 'Large (10,000+ staff)', fr: 'Grandes (10 000+ employés)' },
  { value: 'Medium (2,000–9,999)', en: 'Medium (2,000–9,999 staff)', fr: 'Moyennes (2 000–9 999)' },
  { value: 'Small (<2,000)', en: 'Small (under 2,000 staff)', fr: 'Petites (moins de 2 000)' },
];

export function FilterToolbar({
  filters,
  sectors,
  lang,
  filteredCount,
  totalCount,
  isPlayingTimeline,
  onTogglePlayTimeline,
  onChangeFilters,
  onResetFilters,
}: FilterToolbarProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const hasActiveFilters =
    filters.identityGroup !== 'all' ||
    filters.sector !== 'All' ||
    filters.sizeBand !== 'All' ||
    filters.year !== 2025 ||
    filters.search.trim() !== '';

  const activeGroupShort = getGroupLabel(filters.identityGroup, lang, true);

  return (
    <section
      aria-label={t(lang, 'Dataset filters', 'Filtres des jeux de données')}
      className="gc-hero-banner"
    >
      <div className="max-w-[1260px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-3 sm:space-y-4">
        {/* Authentic ARAN / GC Equity Hero Editorial Block */}
        <div className="max-w-3xl space-y-1.5">
          <div className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.08em] text-[#9c3442]">
            {t(lang, 'GC Equity · ARAN / RAAR', 'Équité-GC · RAAR / ARAN')}
          </div>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[#173044] leading-tight">
            {t(
              lang,
              'Interactive Data Visualisation Hub',
              'Carrefour interactif de visualisation des données'
            )}
          </h1>
          <p className="text-sm sm:text-[15px] text-[#2d4d65] leading-relaxed">
            {t(
              lang,
              'Compare representation, employee experiences, hiring fairness, workforce changes, specialized employers, accommodations and branch disparities across published federal public service data.',
              'Comparez la représentation, les expériences du personnel, l’équité en dotation, l’évolution des effectifs, les employeurs distincts, les mesures d’adaptation et les écarts par direction à partir des données fédérales publiées.'
            )}
          </p>
          <p className="text-xs text-[#486174]">
            {t(
              lang,
              'Independent resource based on published federal data. Not an official Government of Canada website.',
              'Ressource indépendante fondée sur des données fédérales publiées. Ce site n’est pas un site officiel du gouvernement du Canada.'
            )}
          </p>
        </div>

        {/* Compact mobile filter bar toggle so phone users see page content right away */}
        <div className="md:hidden flex items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            aria-expanded={mobileFiltersOpen}
            className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#0a5795] shrink-0" aria-hidden="true" />
              <span className="truncate">
                {t(lang, 'Filters:', 'Filtres :')} {activeGroupShort} ·{' '}
                {t(lang, `EE ${filters.year}`, `Effectif ${filters.year}`)} · {filteredCount}/{totalCount}
              </span>
            </span>
            {mobileFiltersOpen ? (
              <ChevronUp className="w-4 h-4 text-[#0a5795] shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#0a5795] shrink-0" aria-hidden="true" />
            )}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              title={t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
              aria-label={t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
              className="inline-flex items-center gap-1 px-2.5 h-9 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Reset', 'Réinit.')}</span>
            </button>
          )}
        </div>

        {/* Filter Controls Drawer (collapsible on phone, always visible on tablet/desktop) */}
        <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} md:block space-y-2.5 sm:space-y-3 pt-1`}>
          {/* Identity Group segmented selector */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 max-w-full">
              <span className="text-xs font-semibold text-[#173044] whitespace-nowrap shrink-0">
                {t(lang, 'Identity group:', 'Groupe d’identité :')}
              </span>
              <div
                role="group"
                aria-label={t(lang, 'Identity group filter', 'Filtre par groupe d’identité')}
                className="inline-flex items-center gap-1 p-1 bg-white border border-[#b9cad8] rounded-[0.48rem]"
              >
                {IDENTITY_GROUPS.map((g) => {
                  const active = filters.identityGroup === g.key;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => onChangeFilters({ identityGroup: g.key as IdentityGroupKey })}
                      aria-pressed={active}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-[0.36rem] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#2D6099] text-white font-semibold'
                          : 'text-[#2d4d65] hover:text-[#083c6b] hover:bg-[#eaf3fb]'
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
            <div className="lg:col-span-3">
              <label htmlFor="filter-sector" className="sr-only">
                {t(lang, 'Sector or portfolio', 'Secteur ou portefeuille')}
              </label>
              <select
                id="filter-sector"
                value={filters.sector}
                onChange={(e) => onChangeFilters({ sector: e.target.value })}
                className="w-full h-9 px-3 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-[0.48rem] focus:border-[#0a5795]"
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
                className="w-full h-9 px-3 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-[0.48rem] focus:border-[#0a5795]"
              >
                {SIZE_BANDS.map((sb) => (
                  <option key={sb.value} value={sb.value}>
                    {lang === 'fr' ? sb.fr : sb.en}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3 flex items-center gap-2 px-2.5 h-9 border border-[#b9cad8] rounded-[0.48rem] bg-white">
              <button
                type="button"
                onClick={onTogglePlayTimeline}
                title={
                  isPlayingTimeline
                    ? t(lang, 'Pause timeline playback', 'Mettre en pause')
                    : t(lang, 'Play 2017–2025 timeline animation', 'Animer 2017–2025')
                }
                aria-label={
                  isPlayingTimeline
                    ? t(lang, 'Pause timeline playback', 'Mettre en pause')
                    : t(lang, 'Play 2017–2025 timeline animation', 'Animer 2017–2025')
                }
                className={`inline-flex items-center justify-center w-6 h-6 rounded shrink-0 cursor-pointer transition-colors ${
                  isPlayingTimeline
                    ? 'bg-[#B23844] text-white'
                    : 'bg-[#eaf3fb] text-[#0a5795] hover:bg-[#d3e1ed]'
                }`}
              >
                {isPlayingTimeline ? (
                  <Pause className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <Play className="w-3 h-3" aria-hidden="true" />
                )}
              </button>
              <label
                htmlFor="filter-year"
                title={t(
                  lang,
                  'Employment Equity workforce year (2017–2025). PSES survey stays 2024 and SNPS hiring survey stays 2025.',
                  'Année de l’effectif ÉE (2017–2025). Le SAFF reste 2024 et le SDNP reste 2025.'
                )}
                className="text-xs font-medium text-[#486174] whitespace-nowrap shrink-0"
              >
                {t(lang, 'EE Year:', 'Effectif :')}
              </label>
              <input
                id="filter-year"
                type="range"
                min={AVAILABLE_YEARS[0]}
                max={AVAILABLE_YEARS[AVAILABLE_YEARS.length - 1]}
                step={1}
                value={filters.year}
                onChange={(e) => onChangeFilters({ year: Number(e.target.value) })}
                className="w-full accent-[#2D6099] cursor-pointer"
              />
              <span className="text-xs font-bold text-[#173044] tabular-nums shrink-0">
                {filters.year}
              </span>
            </div>

            <div className="lg:col-span-3 relative">
              <label htmlFor="filter-search" className="sr-only">
                {t(lang, 'Search departments or branches', 'Rechercher ministères ou directions')}
              </label>
              <Search
                className="w-3.5 h-3.5 text-[#486174] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="filter-search"
                type="search"
                value={filters.search}
                onChange={(e) => onChangeFilters({ search: e.target.value })}
                placeholder={t(
                  lang,
                  'Filter department or branch…',
                  'Filtrer ministère ou direction…'
                )}
                className="w-full h-9 pl-8 pr-3 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded-[0.48rem] placeholder:text-[#486174]/80 focus:border-[#0a5795]"
              />
            </div>

            <div className="lg:col-span-1 flex items-center justify-between lg:justify-end gap-2">
              <span className="text-xs text-[#173044] font-semibold tabular-nums whitespace-nowrap">
                {filteredCount}/{totalCount}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  title={t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
                  aria-label={t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
                  className="inline-flex items-center justify-center w-8 h-8 text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
