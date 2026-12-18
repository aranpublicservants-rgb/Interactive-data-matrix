import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Download, Plus, Scale, Trash2, X } from 'lucide-react';
import { DepartmentRecord, IdentityGroupKey, Language } from '../types/equity';
import { buildCsvFromRows, triggerCsvDownload } from '../utils/csvDownload';
import { formatInt, formatPct, formatPP, IDENTITY_GROUPS, t } from '../utils/i18n';
import { buildMultiOrgComparison } from '../utils/systemicBarriers';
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

const ORG_ACCENT_BORDERS = [
  'border-[#2D6099] text-[#083c6b]',
  'border-[#B23844] text-[#9c3442]',
  'border-[#1f6b58] text-[#145344]',
  'border-[#7c5310] text-[#664109]',
];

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

  const defaultIds = useMemo(() => {
    const preferred = [
      'canada-border-services-agency',
      'health-canada',
      'correctional-service-canada',
    ];
    const picked: string[] = [];
    for (const id of preferred) {
      if (departments.some((d) => d.id === id)) picked.push(id);
    }
    for (const d of sortedDepts) {
      if (picked.length >= 2) break;
      if (!picked.includes(d.id)) picked.push(d.id);
    }
    return picked.slice(0, 3);
  }, [departments, sortedDepts]);

  const [selectedIds, setSelectedIds] = useState<string[]>(defaultIds);
  const [identityGroup, setIdentityGroup] = useState<IdentityGroupKey>('all');
  const [gapMode, setGapMode] = useState<boolean>(false);
  const [pinnedNotice, setPinnedNotice] = useState(false);

  useEffect(() => {
    if (open && initialDeptAId) {
      setSelectedIds((prev) => {
        const rest = prev.filter((id) => id !== initialDeptAId);
        const next = [initialDeptAId, ...rest].slice(0, Math.max(2, prev.length));
        if (next.length < 2) {
          const alt = sortedDepts.find((d) => d.id !== initialDeptAId);
          if (alt) next.push(alt.id);
        }
        return next;
      });
    }
  }, [open, initialDeptAId, sortedDepts]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const selectedDepts = useMemo(
    () =>
      selectedIds
        .map((id) => departments.find((d) => d.id === id))
        .filter((d): d is DepartmentRecord => Boolean(d)),
    [selectedIds, departments]
  );

  const rows = useMemo(
    () => buildMultiOrgComparison(selectedDepts, departments, identityGroup, 2025),
    [selectedDepts, departments, identityGroup]
  );

  if (!open || selectedDepts.length < 2) return null;

  const handleChangeOrg = (slotIndex: number, nextId: string) => {
    setSelectedIds((prev) => prev.map((id, idx) => (idx === slotIndex ? nextId : id)));
  };

  const handleAddOrg = () => {
    if (selectedIds.length >= 4) return;
    const nextCandidate = sortedDepts.find((d) => !selectedIds.includes(d.id));
    if (nextCandidate) {
      setSelectedIds((prev) => [...prev, nextCandidate.id]);
    }
  };

  const handleRemoveOrg = (slotIndex: number) => {
    if (selectedIds.length <= 2) return;
    setSelectedIds((prev) => prev.filter((_, idx) => idx !== slotIndex));
  };

  const formatCell = (
    val: number | null,
    gap: number | null,
    unit: '%' | 'pp' | 'count'
  ) => {
    if (val === null) return t(lang, 'Not reported', 'Non publié');
    if (unit === 'count') return formatInt(val, lang);
    if (gapMode && gap !== null) {
      return formatPP(gap, lang);
    }
    if (unit === 'pp') return formatPP(val, lang);
    return formatPct(val, lang, 1);
  };

  const handleDownloadCsv = () => {
    const headers = [
      t(lang, 'Indicator', 'Indicateur'),
      t(lang, 'Year', 'Année'),
      t(lang, 'Public Service Benchmark', 'Repère fonction publique'),
      ...selectedDepts.map((d) => (lang === 'fr' ? d.nameFr : d.name)),
    ];
    const csvRows = rows.map((row) => [
      lang === 'fr' ? row.labelFr : row.labelEn,
      row.yearLabel,
      row.benchmark ?? 'not_applicable',
      ...row.values.map((v) => (v.value === null ? 'suppressed_or_not_reported' : v.value)),
    ]);
    const headerNote = [
      `# Source: GC Equity Interactive Data Matrix — Multi-Organization Comparator (${identityGroup}, 2025)`,
      '# Note: Suppressed or unpublished values are explicitly labeled and never converted to zero.',
    ].join('\n');
    const csv = `${headerNote}\n${buildCsvFromRows(headers, csvRows)}`;
    triggerCsvDownload(`gc-equity-compare-${selectedDepts.length}-orgs.csv`, csv);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      data-testid="multi-org-compare-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#173044]/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-6xl max-h-[92vh] flex flex-col border border-[#b9cad8] rounded-xl overflow-hidden shadow-xl">
        {/* Header */}
        <div className="gc-hero-banner border-b border-[#b9cad8] px-5 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#0a5795]">
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Multi-Organization Comparator', 'Comparateur multi-organisations')}</span>
            </div>
            <h2 id="compare-modal-title" className="font-display text-base sm:text-lg font-bold text-[#173044]">
              {t(
                lang,
                `Compare 2 to 4 Federal Organizations Against the Public Service Benchmark`,
                `Comparer de 2 à 4 organisations fédérales au repère de la fonction publique`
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

        {/* Controls Bar: Org Pickers (2–4) + Identity Group + Equity Gap Toggle */}
        <div className="px-5 py-3.5 bg-[#f7fafd] border-b border-[#d3e1ed] space-y-3 shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {selectedDepts.map((dept, idx) => (
              <div key={`${dept.id}-${idx}`} className="space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor={`cmp-dept-${idx}`}
                    className={`text-[11px] font-bold ${ORG_ACCENT_BORDERS[idx % ORG_ACCENT_BORDERS.length].split(' ')[1]}`}
                  >
                    {t(lang, `Organization ${idx + 1}`, `Organisation ${idx + 1}`)}
                  </label>
                  {selectedDepts.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOrg(idx)}
                      aria-label={t(lang, `Remove organization ${idx + 1}`, `Retirer l’organisation ${idx + 1}`)}
                      className="text-[11px] text-[#486174] hover:text-[#9c3442] inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>{t(lang, 'Remove', 'Retirer')}</span>
                    </button>
                  )}
                </div>
                <select
                  id={`cmp-dept-${idx}`}
                  value={dept.id}
                  onChange={(e) => handleChangeOrg(idx, e.target.value)}
                  className={`w-full px-2.5 py-1.5 text-xs font-semibold bg-white border-2 rounded-md text-[#173044] ${
                    ORG_ACCENT_BORDERS[idx % ORG_ACCENT_BORDERS.length].split(' ')[0]
                  }`}
                >
                  {sortedDepts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {lang === 'fr' ? d.nameFr : d.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            {selectedDepts.length < 4 && (
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleAddOrg}
                  className="w-full h-[34px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-dashed border-[#2D6099] rounded-md cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t(lang, 'Add organization (up to 4)', 'Ajouter une organisation (max. 4)')}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#d3e1ed]">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#173044]">
                <span>{t(lang, 'Equity group:', 'Groupe d’équité :')}</span>
                <select
                  value={identityGroup}
                  onChange={(e) => setIdentityGroup(e.target.value as IdentityGroupKey)}
                  className="px-2.5 py-1 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044]"
                >
                  {IDENTITY_GROUPS.map((g) => (
                    <option key={g.key} value={g.key}>
                      {lang === 'fr' ? g.fr : g.en}
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#083c6b] cursor-pointer">
                <input
                  type="checkbox"
                  checked={gapMode}
                  onChange={(e) => setGapMode(e.target.checked)}
                  className="accent-[#2D6099]"
                />
                <span>
                  {t(
                    lang,
                    'Equity Gap Mode (show pp difference vs. Public Service Benchmark)',
                    'Mode écart (différence en pts c. repère fédéral)'
                  )}
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  selectedDepts.forEach((dept) => {
                    const sum = buildDepartmentPlainSummary(dept, departments);
                    onPinDepartment(
                      dept,
                      `${sum.headlineEn} ${sum.bulletsEn[0] || ''}`.trim(),
                      `${sum.headlineFr} ${sum.bulletsFr[0] || ''}`.trim()
                    );
                  });
                  setPinnedNotice(true);
                  window.setTimeout(() => setPinnedNotice(false), 2200);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
                <span>
                  {pinnedNotice
                    ? t(lang, 'Pinned to My Briefing!', 'Épinglé dans Mon dossier !')
                    : t(lang, `Pin all ${selectedDepts.length}`, `Épingler les ${selectedDepts.length}`)}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-md cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(lang, 'Download CSV', 'Télécharger CSV')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Comparison Table with Pinned Public Service Benchmark Column */}
        <div className="p-5 overflow-y-auto flex-1 space-y-3">
          <div className="overflow-x-auto border border-[#d3e1ed] rounded-lg">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#eaf3fb] border-b border-[#b9cad8] text-[#173044]">
                  <th scope="col" className="text-left py-2.5 px-3 font-bold min-w-[200px]">
                    {t(lang, 'Verified Federal Indicator', 'Indicateur fédéral vérifié')}
                  </th>
                  <th
                    scope="col"
                    className="text-right py-2.5 px-3 font-bold bg-[#dceaf8] text-[#083c6b] whitespace-nowrap"
                  >
                    {t(lang, 'Public Service Benchmark', 'Repère fédéral')}
                  </th>
                  {selectedDepts.map((dept, idx) => (
                    <th key={`${dept.id}-h-${idx}`} scope="col" className="text-right py-2.5 px-3 font-bold min-w-[140px]">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDossier(dept.id);
                        }}
                        className="text-right underline hover:text-[#0a5795] cursor-pointer"
                      >
                        {lang === 'fr' ? dept.nameFr : dept.name}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eaf3fb]">
                {rows.map((row) => (
                  <tr key={row.metricId} className="hover:bg-[#f7fafd]">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#173044]">
                        {lang === 'fr' ? row.labelFr : row.labelEn}
                      </div>
                      <div className="text-[10.5px] font-mono text-[#486174]">
                        {row.yearLabel} ·{' '}
                        {row.unit === 'count'
                          ? t(lang, 'Headcount', 'Effectif')
                          : row.higherIsBarrier
                          ? t(lang, 'Lower is safer', 'Plus bas = mieux')
                          : t(lang, 'Higher is stronger', 'Plus haut = meilleur')}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#083c6b] bg-[#f7fafd] tabular-nums whitespace-nowrap">
                      {row.benchmark !== null
                        ? row.unit === 'pp'
                          ? formatPP(row.benchmark, lang)
                          : formatPct(row.benchmark, lang, 1)
                        : '—'}
                    </td>
                    {row.values.map((cell, idx) => {
                      const adverse =
                        cell.gapVsBenchmark !== null &&
                        (row.higherIsBarrier ? cell.gapVsBenchmark >= 2.5 : cell.gapVsBenchmark <= -2.5);
                      const favorable =
                        cell.gapVsBenchmark !== null &&
                        (row.higherIsBarrier ? cell.gapVsBenchmark <= -2.5 : cell.gapVsBenchmark >= 2.5);
                      return (
                        <td
                          key={`${row.metricId}-${cell.deptId}-${idx}`}
                          className={`py-2.5 px-3 text-right tabular-nums whitespace-nowrap ${
                            cell.value === null
                              ? 'text-[#62788a] italic'
                              : adverse
                              ? 'text-[#9c3442] font-bold bg-[#fdf5f6]'
                              : favorable
                              ? 'text-[#083c6b] font-semibold'
                              : 'text-[#173044] font-medium'
                          }`}
                        >
                          <div>{formatCell(cell.value, cell.gapVsBenchmark, row.unit)}</div>
                          {!gapMode && cell.gapVsBenchmark !== null && (
                            <div className="text-[10px] font-normal text-[#486174]">
                              {formatPP(cell.gapVsBenchmark, lang)} {t(lang, 'vs. PS', 'c. FP')}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#486174]">
            {t(
              lang,
              'Public Service Benchmark shows the workforce-weighted federal baseline across reporting organizations. Missing or suppressed figures are marked "Not reported" and never converted to zero.',
              'Le repère de la fonction publique affiche la moyenne pondérée selon l’effectif parmi les organismes déclarants. Les valeurs non publiées ou supprimées ne sont jamais remplacées par zéro.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
