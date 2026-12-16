import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Building2, Compass, HelpCircle, Search, X } from 'lucide-react';
import { DepartmentRecord, Language } from '../types/equity';
import { t } from '../utils/i18n';
import { QuickFinderResult, searchHubIndex } from '../utils/userFriendlyTools';

interface QuickFinderModalProps {
  open: boolean;
  departments: DepartmentRecord[];
  lang: Language;
  onClose: () => void;
  onSelectResult: (result: QuickFinderResult) => void;
}

const SUGGESTION_CHIPS: Array<{ queryEn: string; queryFr: string }> = [
  { queryEn: 'cuts', queryFr: 'coupures' },
  { queryEn: 'CBSA', queryFr: 'ASFC' },
  { queryEn: 'mental health', queryFr: 'santé psychologique' },
  { queryEn: 'branch', queryFr: 'direction' },
  { queryEn: 'networks', queryFr: 'réseaux' },
  { queryEn: 'CAF', queryFr: 'FAC' },
];

export function QuickFinderModal({
  open,
  departments,
  lang,
  onClose,
  onSelectResult,
}: QuickFinderModalProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(
    () => searchHubIndex(query, departments, lang),
    [query, departments, lang]
  );

  useEffect(() => {
    if (!open) return;
    setActiveIdx(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (results.length ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIdx]) {
        e.preventDefault();
        onSelectResult(results[activeIdx]);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, results, activeIdx, onSelectResult, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-finder-title"
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#173044]/45 px-3 pt-10 sm:pt-16 pb-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white border border-[#b9cad8] rounded-xl shadow-lg overflow-hidden">
        {/* Header */}
        <div className="gc-hero-banner border-b border-[#d3e1ed] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <div>
            <h2 id="quick-finder-title" className="text-sm sm:text-base font-bold text-[#173044]">
              {t(
                lang,
                'Quick Finder — Ask a Question or Jump to Any Department',
                'Recherche rapide — Posez une question ou trouvez un ministère'
              )}
            </h2>
            <p className="text-xs text-[#486174]">
              {t(
                lang,
                'Search across 75 federal organizations, 50 verified datasets, and plain-language topics.',
                'Recherchez parmi 75 organisations fédérales, 50 jeux de données et sujets courants.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Close Quick Finder', 'Fermer la recherche rapide')}
            className="p-1.5 text-[#173044] bg-white/80 hover:bg-white border border-[#b9cad8] rounded-md cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Search Input */}
        <div className="p-3.5 sm:p-4 border-b border-[#d3e1ed] space-y-2.5 bg-white">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#486174] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                lang,
                'Try "CBSA", "cuts", "mental health", "branch", "CAF", or "accommodations"...',
                'Essayez « ASFC », « coupures », « santé psychologique », « direction »...'
              )}
              aria-label={t(lang, 'Search departments, topics, or questions', 'Rechercher un ministère ou un sujet')}
              className="w-full pl-9 pr-3 py-2.5 text-sm text-[#173044] bg-[#f1f6f9] border border-[#b9cad8] rounded-[0.48rem] focus:bg-white focus:border-[#0a5795]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-[#486174] font-medium">
              {t(lang, 'Popular searches:', 'Recherches fréquentes :')}
            </span>
            {SUGGESTION_CHIPS.map((chip) => {
              const label = lang === 'fr' ? chip.queryFr : chip.queryEn;
              return (
                <button
                  key={chip.queryEn}
                  type="button"
                  onClick={() => setQuery(label)}
                  className="px-2 py-0.5 text-[#0a5795] bg-[#eaf3fb] hover:bg-[#d3e1ed] border border-[#b9cad8] rounded-[0.38rem] font-medium cursor-pointer"
                >
                  {label}
                </button>
              );
            })}
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="ml-auto text-[#9c3442] font-semibold underline cursor-pointer"
              >
                {t(lang, 'Clear', 'Effacer')}
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto divide-y divide-[#eaf3fb]">
          {results.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[#173044]">
                {t(lang, 'No exact match found.', 'Aucun résultat exact trouvé.')}
              </p>
              <p className="text-xs text-[#486174]">
                {t(
                  lang,
                  'Try a shorter word like "cuts", "health", "branch", or an acronym like "ESDC" or "CBSA".',
                  'Essayez un mot plus court comme « coupures », « santé », « direction » ou « ASFC ».'
                )}
              </p>
            </div>
          ) : (
            results.map((item, idx) => {
              const isSelected = idx === activeIdx;
              const Icon =
                item.kind === 'department'
                  ? Building2
                  : item.kind === 'question'
                  ? HelpCircle
                  : Compass;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    onSelectResult(item);
                    onClose();
                  }}
                  className={`w-full text-left px-4 sm:px-5 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#eaf3fb]' : 'bg-white hover:bg-[#f1f6f9]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      item.kind === 'department' ? 'text-[#083c6b]' : 'text-[#0a5795]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-[13px] font-bold text-[#173044] leading-snug">
                        {item.title}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#f1f6f9] border border-[#d3e1ed] text-[#2d4d65]">
                        {item.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#486174] leading-snug">{item.subtitle}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#0a5795] mt-1 shrink-0" aria-hidden="true" />
                </button>
              );
            })
          )}
        </div>

        {/* Footer tip */}
        <div className="bg-[#f1f6f9] border-t border-[#d3e1ed] px-4 sm:px-5 py-2 flex items-center justify-between text-[11px] text-[#486174]">
          <span>
            {t(
              lang,
              'Tip: Press / anywhere on the hub to open Quick Finder.',
              'Astuce : appuyez sur / n’importe où pour ouvrir la recherche rapide.'
            )}
          </span>
          <span className="hidden sm:inline">
            {t(lang, 'Use ↑ ↓ and Enter to navigate', 'Utilisez ↑ ↓ et Entrée')}
          </span>
        </div>
      </div>
    </div>
  );
}
