import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Bookmark, Download, Scale, X } from 'lucide-react';
import { DepartmentRecord, Language } from '../types/equity';
import { t } from '../utils/i18n';
import {
  buildHeadToHeadComparison,
  buildHeadToHeadCsv,
} from '../utils/hubDirectory';
import { triggerCsvDownload } from '../utils/partitionLoader';
import { buildDepartmentPlainSummary } from '../utils/userFriendlyTools';

interface DepartmentCompareModalProps {
  open: boolean;
  departments: DepartmentRecord[];
  initialDeptAId?: string | null;
  lang: Language;
  onClose: () => void;
  onPinDepartment: (dept: DepartmentRecord, summaryEn: string, summaryFr: string) => void;
  onOpenDossier: (deptId: string) => void;
}

export function DepartmentCompareModal({
  open,
  departments,
  initialDeptAId,
  lang,
  onClose,
  onPinDepartment,
  onOpenDossier,
}: DepartmentCompareModalProps) {
  const sortedDepts = useMemo(
    () =>
      [...departments].sort((a, b) =>
        (lang === 'fr' ? a.nameFr : a.name).localeCompare(lang === 'fr' ? b.nameFr : b.name)
      ),
    [departments, lang]
  );

  const defaultA = useMemo(() => {
    const cbsa = departments.find((d) => d.id === 'canada-border-services-agency');
    return cbsa?.id || sortedDepts[0]?.id || '';
  }, [departments, sortedDepts]);

  const defaultB = useMemo(() => {
    const hc = departments.find((d) => d.id === 'health-canada');
    return hc?.id || sortedDepts[1]?.id || sortedDepts[0]?.id || '';
  }, [departments, sortedDepts]);

  const [deptAId, setDeptAId] = useState<string>(defaultA);
  const [deptBId, setDeptBId] = useState<string>(defaultB);
  const [pinnedNotice, setPinnedNotice] = useState(false);

  useEffect(() => {
    if (open && initialDeptAId) {
      setDeptAId(initialDeptAId);
      if (initialDeptAId === deptBId) {
        const alt = sortedDepts.find((d) => d.id !== initialDeptAId);
        if (alt) setDeptBId(alt.id);
      }
    }
  }, [open, initialDeptAId, deptBId, sortedDepts]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const deptA = useMemo(
    () => departments.find((d) => d.id === deptAId) || sortedDepts[0],
    [departments, deptAId, sortedDepts]
  );
  const deptB = useMemo(
    () => departments.find((d) => d.id === deptBId) || sortedDepts[1] || sortedDepts[0],
    [departments, deptBId, sortedDepts]
  );

  const comparison = useMemo(
    () => (deptA && deptB ? buildHeadToHeadComparison(deptA, deptB) : null),
    [deptA, deptB]
  );

  if (!open || !comparison) return null;

  const nameA = lang === 'fr' ? comparison.deptA.nameFr : comparison.deptA.name;
  const nameB = lang === 'fr' ? comparison.deptB.nameFr : comparison.deptB.name;

  const formatMetricVal = (val: number | null, unit: '%' | 'pp' | 'count') => {
    if (val === null) return t(lang, 'Not published', 'Non publié');
    if (unit === 'count') return val.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA');
    if (unit === 'pp') return `${val > 0 ? '+' : ''}${val} pts`;
    return `${val}%`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#173044]/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-4xl max-h-[90vh] flex flex-col border border-[#b9cad8] rounded-xl overflow-hidden shadow-xl">
        {/* Header */}
        <div className="gc-hero-banner border-b border-[#b9cad8] px-5 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#0a5795]">
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Side-by-Side Organization Comparator', 'Comparateur côte à côte')}</span>
            </div>
            <h2 id="compare-modal-title" className="text-base sm:text-lg font-bold text-[#173044]">
              {t(
                lang,
                'Compare Any 2 Federal Departments Across 10 Verified Indicators',
                'Comparer 2 ministères fédéraux sur 10 indicateurs vérifiés'
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Close department comparator', 'Fermer le comparateur')}
            className="p-2 text-[#173044] bg-white/85 hover:bg-white border border-[#b9cad8] rounded-md cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Selector Bar */}
        <div className="px-5 py-3.5 bg-[#f7fafd] border-b border-[#d3e1ed] grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2.5 items-end shrink-0">
          <div>
            <label htmlFor="cmp-dept-a" className="block text-[11px] font-bold text-[#083c6b] mb-1">
              {t(lang, 'Organization A (Navy)', 'Organisation A (Bleu marine)')}
            </label>
            <select
              id="cmp-dept-a"
              value={comparison.deptA.id}
              onChange={(e) => setDeptAId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-semibold bg-white border border-[#2D6099] rounded-md text-[#173044]"
            >
              {sortedDepts.map((d) => (
                <option key={d.id} value={d.id}>
                  {lang === 'fr' ? d.nameFr : d.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              const prevA = comparison.deptA.id;
              setDeptAId(comparison.deptB.id);
              setDeptBId(prevA);
            }}
            aria-label={t(lang, 'Swap organizations', 'Inverser les organisations')}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
            <span>{t(lang, 'Swap', 'Inverser')}</span>
          </button>

          <div>
            <label htmlFor="cmp-dept-b" className="block text-[11px] font-bold text-[#9c3442] mb-1">
              {t(lang, 'Organization B (Crimson)', 'Organisation B (Rouge foncé)')}
            </label>
            <select
              id="cmp-dept-b"
              value={comparison.deptB.id}
              onChange={(e) => setDeptBId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-semibold bg-white border border-[#B23844] rounded-md text-[#173044]"
            >
              {sortedDepts.map((d) => (
                <option key={d.id} value={d.id}>
                  {lang === 'fr' ? d.nameFr : d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Comparison Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* Plain-Language Takeaways */}
          <div className="bg-[#eaf3fb] border-l-4 border-l-[#2D6099] rounded-r-md p-3.5 space-y-1.5 text-xs text-[#173044]">
            <div className="font-bold text-[#083c6b] uppercase tracking-wide text-[11px]">
              {t(lang, 'Plain-Language Summary', 'Résumé en langage clair')}
            </div>
            {(lang === 'fr' ? comparison.takeawaysFr : comparison.takeawaysEn).map((line) => (
              <p key={line} className="leading-relaxed">
                {line}
              </p>
            ))}
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDossier(comparison.deptA.id);
                }}
                className="text-xs font-semibold text-[#0a5795] underline cursor-pointer"
              >
                {t(lang, `Open ${nameA} full profile`, `Profil complet : ${nameA}`)}
              </button>
              <span className="text-[#b9cad8]">·</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDossier(comparison.deptB.id);
                }}
                className="text-xs font-semibold text-[#9c3442] underline cursor-pointer"
              >
                {t(lang, `Open ${nameB} full profile`, `Profil complet : ${nameB}`)}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const sumA = buildDepartmentPlainSummary(comparison.deptA, departments);
                  const sumB = buildDepartmentPlainSummary(comparison.deptB, departments);
                  onPinDepartment(
                    comparison.deptA,
                    `${sumA.headlineEn} ${sumA.bulletsEn[0] || ''}`.trim(),
                    `${sumA.headlineFr} ${sumA.bulletsFr[0] || ''}`.trim()
                  );
                  onPinDepartment(
                    comparison.deptB,
                    `${sumB.headlineEn} ${sumB.bulletsEn[0] || ''}`.trim(),
                    `${sumB.headlineFr} ${sumB.bulletsFr[0] || ''}`.trim()
                  );
                  setPinnedNotice(true);
                  window.setTimeout(() => setPinnedNotice(false), 2200);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
                <span>
                  {pinnedNotice
                    ? t(lang, 'Pinned to My Briefing!', 'Épinglé dans Mon dossier!')
                    : t(lang, 'Pin Both to Briefing', 'Épingler les deux')}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  triggerCsvDownload(
                    `gc-equity-compare-${comparison.deptA.id}-vs-${comparison.deptB.id}.csv`,
                    buildHeadToHeadCsv(comparison, lang)
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'Download CSV', 'Télécharger CSV')}</span>
              </button>
            </div>
          </div>

          {/* Visual 10-Indicator Side-by-Side Rows */}
          <div className="divide-y divide-[#d3e1ed] border border-[#d3e1ed] rounded-lg overflow-hidden">
            {comparison.rows.map((row) => {
              const pctA =
                row.valA !== null ? Math.min(100, Math.max(2, (Math.abs(row.valA) / row.maxScale) * 100)) : 0;
              const pctB =
                row.valB !== null ? Math.min(100, Math.max(2, (Math.abs(row.valB) / row.maxScale) * 100)) : 0;

              return (
                <div key={row.id} className="p-3.5 bg-white space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-bold text-[#173044]">
                      {lang === 'fr' ? row.labelFr : row.labelEn}
                    </div>
                    <div className="text-[11px] font-semibold text-[#486174]">
                      {row.id === 'employees'
                        ? t(lang, 'Workforce size', 'Taille de l’effectif')
                        : row.higherIsBetter
                        ? t(lang, 'Higher is stronger', 'Plus haut = meilleur')
                        : t(lang, 'Lower is safer', 'Plus bas = mieux')}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    {/* Bar A */}
                    <div className="grid grid-cols-[minmax(110px,170px)_1fr_88px] items-center gap-2">
                      <span className="truncate font-medium text-[#083c6b]">{nameA}</span>
                      <div className="h-3 bg-[#f1f6f9] rounded overflow-hidden border border-[#d3e1ed]">
                        {row.valA !== null && (
                          <div
                            className="h-full bg-[#2D6099] rounded-r"
                            style={{ width: `${pctA}%` }}
                          />
                        )}
                      </div>
                      <span className="text-right font-bold text-[#083c6b] tabular-nums">
                        {formatMetricVal(row.valA, row.unit)}
                      </span>
                    </div>

                    {/* Bar B */}
                    <div className="grid grid-cols-[minmax(110px,170px)_1fr_88px] items-center gap-2">
                      <span className="truncate font-medium text-[#9c3442]">{nameB}</span>
                      <div className="h-3 bg-[#f1f6f9] rounded overflow-hidden border border-[#d3e1ed]">
                        {row.valB !== null && (
                          <div
                            className="h-full bg-[#B23844] rounded-r"
                            style={{ width: `${pctB}%` }}
                          />
                        )}
                      </div>
                      <span className="text-right font-bold text-[#9c3442] tabular-nums">
                        {formatMetricVal(row.valB, row.unit)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
