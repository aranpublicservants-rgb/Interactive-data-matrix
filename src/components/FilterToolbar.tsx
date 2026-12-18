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
import { countActiveSecondaryFilters, hasAnyActiveFilter } from '../utils/navigation';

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
  const [moreOpen, setMoreOpen] = useState(false);

  const secondaryCount = countActiveSecondaryFilters(filters);
  const hasFilters = hasAnyActiveFilter(filters);
  const activeGroupShort = getGroupLabel(filters.identityGroup, lang, true);

  return (
    <section
      aria-label={t(lang, 'Dataset filters', 'Filtres des jeux de données')}
      className="bg-[#eaf3fb]/70 border-b border-[#d3e1ed]"
    >
      <div className="max-w-[1260px] mx-auto px-3 sm:px-6 py-2 space-y-2">
        {/* Compact Single-Row Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
            {/* Identity Group Selector */}
            <label className="inline-flex items-center gap-1.5 text-xs text-[#173044]">
              <span className="font-semibold text-[#486174] whitespace-nowrap">
                {t(lang, 'Group:', 'Groupe :')}
              </span>
              <select
                aria-label={t(lang, 'Identity group filter', 'Filtre par groupe d’identité')}
                value={filters.identityGroup}
                onChange={(e) =>
                  onChangeFilters({ identityGroup: e.target.value as IdentityGroupKey })
                }
                className="h-8 px-2.5 text-xs font-semibold text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:border-[#0a5795] cursor-pointer"
              >
                {IDENTITY_GROUPS.map((g) => (
                  <option key={g.key} value={g.key}>
                    {lang === 'fr' ? g.fr : g.en}
                  </option>
                ))}
              </select>
            </label>

            {/* EE Workforce Year Selector + Play */}
            <div className="inline-flex items-center gap-1">
              <label className="inline-flex items-center gap-1.5 text-xs text-[#173044]">
                <span
                  title={t(
                    lang,
                    'Employment Equity workforce year (2017–2025). PSES survey stays 2024 and SNPS hiring survey stays 2025.',
                    'Année de l’effectif ÉE (2017–2025). Le SAFF reste 2024 et le SDNP reste 2025.'
                  )}
                  className="font-semibold text-[#486174] whitespace-nowrap"
                >
                  {t(lang, 'EE Year:', 'Effectif :')}
                </span>
                <select
                  id="filter-year"
                  aria-label={t(lang, 'Employment Equity workforce year', 'Année de l’effectif ÉE')}
                  value={filters.year}
                  onChange={(e) => onChangeFilters({ year: Number(e.target.value) })}
                  className="h-8 px-2 text-xs font-semibold text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:border-[#0a5795] tabular-nums cursor-pointer"
                >
                  {AVAILABLE_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={onTogglePlayTimeline}
                title={
                  isPlayingTimeline
                    ? t(lang, 'Pause 2017–2025 playback', 'Mettre en pause')
                    : t(lang, 'Animate 2017–2025 workforce years', 'Animer 2017–2025')
                }
                aria-label={
                  isPlayingTimeline
                    ? t(lang, 'Pause timeline playback', 'Mettre en pause')
                    : t(lang, 'Play 2017–2025 timeline animation', 'Animer 2017–2025')
                }
                className={`inline-flex items-center justify-center w-8 h-8 rounded-md border shrink-0 cursor-pointer transition-colors ${
                  isPlayingTimeline
                    ? 'bg-[#B23844] text-white border-[#B23844]'
                    : 'bg-white text-[#0a5795] border-[#b9cad8] hover:bg-[#eaf3fb]'
                }`}
              >
                {isPlayingTimeline ? (
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Inline Quick Department Filter on Medium+ Screens */}
            <div className="hidden md:block relative w-52">
              <label htmlFor="filter-search-inline" className="sr-only">
                {t(lang, 'Filter department or branch', 'Filtrer ministère ou direction')}
              </label>
              <Search
                className="w-3.5 h-3.5 text-[#486174] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="filter-search-inline"
                type="search"
                value={filters.search}
                onChange={(e) => onChangeFilters({ search: e.target.value })}
                placeholder={t(lang, 'Filter department…', 'Filtrer un ministère…')}
                className="w-full h-8 pl-8 pr-2.5 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded-md placeholder:text-[#486174]/80 focus:border-[#0a5795]"
              />
            </div>

            {/* Collapsible More Filters Toggle */}
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                moreOpen || secondaryCount > 0
                  ? 'bg-[#2D6099] text-white border-[#2D6099]'
                  : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {t(lang, 'Filters', 'Filtres')}
                {secondaryCount > 0 ? ` (${secondaryCount})` : ''}
              </span>
              {moreOpen ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Right: Active Scope Readout & 1-Click Reset */}
          <div className="flex items-center gap-2 shrink-0 text-xs">
            <span className="text-[#2d4d65] font-semibold tabular-nums whitespace-nowrap">
              <span className="hidden sm:inline">{activeGroupShort} · </span>
              {filteredCount}/{totalCount}{' '}
              <span className="hidden sm:inline">{t(lang, 'orgs', 'org.')}</span>
            </span>

            {hasFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                title={t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
                aria-label={t(lang, 'Reset all filters', 'Réinitialiser tous les filtres')}
                className="inline-flex items-center gap-1 h-8 px-2 text-xs font-semibold text-[#9c3442] bg-white hover:bg-[#fbf2f3] border border-[#d89aa1] rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>{t(lang, 'Reset', 'Réinit.')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Expanded Secondary Filter Drawer (Sector, Size, Mobile Search) */}
        {moreOpen && (
          <div className="pt-2 border-t border-[#d3e1ed] grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
            <div>
              <label htmlFor="filter-sector" className="block text-[11px] font-semibold text-[#486174] mb-1">
                {t(lang, 'Sector or portfolio', 'Secteur ou portefeuille')}
              </label>
              <select
                id="filter-sector"
                value={filters.sector}
                onChange={(e) => onChangeFilters({ sector: e.target.value })}
                className="w-full h-8 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:border-[#0a5795]"
              >
                <option value="All">{getSectorLabel('All', lang)}</option>
                {sectors.map((s) => (
                  <option key={s} value={s}>
                    {getSectorLabel(s, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-size" className="block text-[11px] font-semibold text-[#486174] mb-1">
                {t(lang, 'Organization size', 'Taille de l’organisation')}
              </label>
              <select
                id="filter-size"
                value={filters.sizeBand}
                onChange={(e) => onChangeFilters({ sizeBand: e.target.value as SizeBand })}
                className="w-full h-8 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:border-[#0a5795]"
              >
                {SIZE_BANDS.map((sb) => (
                  <option key={sb.value} value={sb.value}>
                    {lang === 'fr' ? sb.fr : sb.en}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:hidden">
              <label htmlFor="filter-search-mobile" className="block text-[11px] font-semibold text-[#486174] mb-1">
                {t(lang, 'Filter department or branch', 'Filtrer ministère ou direction')}
              </label>
              <input
                id="filter-search-mobile"
                type="search"
                value={filters.search}
                onChange={(e) => onChangeFilters({ search: e.target.value })}
                placeholder={t(lang, 'Search department…', 'Rechercher un ministère…')}
                className="w-full h-8 px-2.5 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:border-[#0a5795]"
              />
            </div>

            <div className="hidden md:block text-[11px] text-[#486174] self-end pb-1">
              {t(
                lang,
                'PSES employee survey stays 2024 and SNPS hiring survey stays 2025 across all EE workforce years.',
                'Le SAFF reste 2024 et le SDNP reste 2025 quelle que soit l’année d’effectif ÉE choisie.'
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
