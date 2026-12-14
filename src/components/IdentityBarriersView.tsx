import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { DepartmentRecord, IdentityGroupKey, Language } from '../types/equity';
import { BarrierLensId, buildIdentityBarrierTable } from '../utils/analytics';
import { t } from '../utils/i18n';

interface IdentityBarriersViewProps {
  departments: DepartmentRecord[];
  year: number;
  lang: Language;
  onOpenDepartment: (deptId: string) => void;
}

const LENS_OPTIONS: Array<{
  id: BarrierLensId;
  en: string;
  fr: string;
  higherIsBad: boolean;
  unit: string;
}> = [
  { id: 'pses_q65', en: 'Discrimination (Q65)', fr: 'Discrimination (Q65)', higherIsBad: true, unit: '%' },
  { id: 'pses_q58', en: 'Harassment (Q58)', fr: 'Harcèlement (Q58)', higherIsBad: true, unit: '%' },
  { id: 'snps_sta14a', en: 'Staffing Bias (STA_14A)', fr: 'Préjugés dotation (STA_14A)', higherIsBad: true, unit: '%' },
  { id: 'pses_q42', en: 'Recourse Safety (Q42)', fr: 'Recours sans crainte (Q42)', higherIsBad: false, unit: '%' },
  { id: 'pses_q24', en: 'Racism Safety (Q24)', fr: 'Parler racisme (Q24)', higherIsBad: false, unit: '%' },
  { id: 'pses_q45', en: 'Promotion Access (Q45)', fr: 'Accès promotion (Q45)', higherIsBad: false, unit: '%' },
  { id: 'wfa_gap', en: 'WFA Rep Gap (TBS)', fr: 'Écart DMT (SCT)', higherIsBad: false, unit: 'pp' },
];

type GroupCol = Exclude<IdentityGroupKey, 'all'>;
const GROUP_COLS: Array<{ key: GroupCol; en: string; fr: string }> = [
  { key: 'woman', en: 'Women', fr: 'Femmes' },
  { key: 'ind', en: 'Indigenous', fr: 'Autochtones' },
  { key: 'pwd', en: 'Disabilities', fr: 'Handicap' },
  { key: 'rac', en: 'Racialized', fr: 'Racisés' },
  { key: 'black', en: 'Black', fr: 'Noirs' },
  { key: 'lgbt', en: '2SLGBTQIA+', fr: '2ELGBTQIA+' },
];

type SortKey = 'name' | 'employees' | 'allVal' | 'worstGap' | GroupCol;

function getDisparityHeatStyle(
  val: number | null,
  isGapMode: boolean,
  higherIsBad: boolean
): { bg: string; fg: string } {
  if (val === null) return { bg: 'transparent', fg: '#94A3B8' };

  if (!isGapMode) {
    // Raw percentage heat
    if (higherIsBad) {
      if (val >= 25) return { bg: '#FEE2E2', fg: '#991B1B' };
      if (val >= 16) return { bg: '#FEF3C7', fg: '#92400E' };
      return { bg: 'transparent', fg: '#0F1D2E' };
    } else {
      if (val <= 35) return { bg: '#FEE2E2', fg: '#991B1B' };
      if (val <= 50) return { bg: '#FEF3C7', fg: '#92400E' };
      return { bg: 'transparent', fg: '#0F1D2E' };
    }
  }

  // Gap mode: positive is bad when higherIsBad, negative is bad otherwise
  const severity = higherIsBad ? val : -val;
  if (severity >= 12) return { bg: '#991B1B', fg: '#FFFFFF' };
  if (severity >= 6) return { bg: '#FECACA', fg: '#7F1D1D' };
  if (severity >= 3) return { bg: '#FEF3C7', fg: '#92400E' };
  if (severity <= -5) return { bg: '#CCFBF1', fg: '#115E59' };
  return { bg: 'transparent', fg: '#334155' };
}

export function IdentityBarriersView({
  departments,
  year,
  lang,
  onOpenDepartment,
}: IdentityBarriersViewProps) {
  const [lens, setLens] = useState<BarrierLensId>('pses_q65');
  const [mode, setMode] = useState<'gap' | 'raw'>('gap');
  const [sortKey, setSortKey] = useState<SortKey>('worstGap');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const lensMeta = LENS_OPTIONS.find((l) => l.id === lens)!;
  const effectiveMode = lens === 'wfa_gap' ? 'gap' : mode;

  const rows = useMemo(
    () => buildIdentityBarrierTable(departments, lens, year),
    [departments, lens, year]
  );

  const sortedRows = useMemo(() => {
    const mult = sortDir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      if (sortKey === 'name') {
        return (lang === 'fr' ? a.nameFr : a.name).localeCompare(
          lang === 'fr' ? b.nameFr : b.name
        ) * mult;
      }
      if (sortKey === 'employees') {
        return ((a.employees ?? -1) - (b.employees ?? -1)) * mult;
      }
      if (sortKey === 'allVal') {
        return ((a.allVal ?? -999) - (b.allVal ?? -999)) * mult;
      }
      if (sortKey === 'worstGap') {
        const sa =
          a.worstGap === null ? -999 : lensMeta.higherIsBad ? a.worstGap : -a.worstGap;
        const sb =
          b.worstGap === null ? -999 : lensMeta.higherIsBad ? b.worstGap : -b.worstGap;
        return (sa - sb) * mult;
      }
      const va = effectiveMode === 'gap' ? a.gaps[sortKey] : a.values[sortKey];
      const vb = effectiveMode === 'gap' ? b.gaps[sortKey] : b.values[sortKey];
      const na = va === null ? -999 : va;
      const nb = vb === null ? -999 : vb;
      return (na - nb) * mult;
    });
  }, [rows, sortKey, sortDir, effectiveMode, lang, lensMeta.higherIsBad]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 inline ml-0.5" aria-hidden="true" />
    ) : (
      <ArrowUp className="w-3 h-3 inline ml-0.5" aria-hidden="true" />
    );
  };

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F1D2E]">
              {t(
                lang,
                'Identity Group × Department Barrier Cross-Reference',
                'Matrice croisée : groupes d’identité × ministères'
              )}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {effectiveMode === 'gap'
                ? t(
                    lang,
                    'Values show percentage-point disparities vs. non-equity peers (or vs. Workforce Availability for TBS). Crimson shading highlights steeper barriers.',
                    'Les valeurs indiquent l’écart en points de pourcentage par rapport aux pairs (ou à la DMT pour le SCT). Le rouge signale des obstacles plus marqués.'
                  )
                : t(
                    lang,
                    'Values show published group percentages directly from PSES 2024 or SNPS 2025. Click any department row to open its full dossier.',
                    'Les valeurs indiquent les pourcentages publiés du SAFF 2024 ou du SDIP 2025. Cliquez sur un ministère pour ouvrir son dossier.'
                  )}
            </p>
          </div>

          {lens !== 'wfa_gap' && (
            <div
              role="group"
              aria-label={t(lang, 'Display mode', 'Mode d’affichage')}
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md shrink-0"
            >
              <button
                type="button"
                onClick={() => setMode('gap')}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  mode === 'gap' ? 'bg-white text-[#0F2942] font-semibold shadow-xs' : 'text-slate-600'
                }`}
              >
                {t(lang, 'Peer Gap (pp)', 'Écart pairs (pp)')}
              </button>
              <button
                type="button"
                onClick={() => setMode('raw')}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  mode === 'raw' ? 'bg-white text-[#0F2942] font-semibold shadow-xs' : 'text-slate-600'
                }`}
              >
                {t(lang, 'Raw %', '% brut')}
              </button>
            </div>
          )}
        </div>

        {/* Lens selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          {LENS_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setLens(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                lens === opt.id
                  ? 'bg-[#0F2942] text-white border-[#0F2942]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
              }`}
            >
              {lang === 'fr' ? opt.fr : opt.en}
            </button>
          ))}
        </div>
      </div>

      {/* High-density sortable data grid */}
      <div className="overflow-x-auto">
        {sortedRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t(
              lang,
              'No departments match the active filters.',
              'Aucun ministère ne correspond aux filtres actifs.'
            )}
          </div>
        ) : (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="text-left py-2.5 px-4 font-semibold min-w-[230px]">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="hover:text-[#0F2942] cursor-pointer whitespace-nowrap"
                  >
                    {t(lang, 'Department / Agency', 'Ministère / Organisme')}
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('allVal')}
                    className="hover:text-[#0F2942] cursor-pointer"
                  >
                    {t(lang, 'All Staff', 'Tous')}
                    {renderSortIcon('allVal')}
                  </button>
                </th>
                {GROUP_COLS.map((gc) => (
                  <th key={gc.key} className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort(gc.key)}
                      className="hover:text-[#0F2942] cursor-pointer"
                    >
                      {lang === 'fr' ? gc.fr : gc.en}
                      {renderSortIcon(gc.key)}
                    </button>
                  </th>
                ))}
                <th className="text-right py-2.5 px-4 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('worstGap')}
                    className="hover:text-[#0F2942] cursor-pointer"
                  >
                    {t(lang, 'Steepest Gap', 'Écart max.')}
                    {renderSortIcon('worstGap')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedRows.map((row) => (
                <tr
                  key={row.deptId}
                  onClick={() => onOpenDepartment(row.deptId)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-[#0F1D2E] leading-snug">
                      {lang === 'fr' ? row.nameFr : row.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {row.acronym ? `${row.acronym} · ` : ''}
                      {row.sector}
                      {row.employees ? ` · ${row.employees.toLocaleString()}` : ''}
                    </div>
                  </td>

                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {row.allVal !== null
                      ? `${row.allVal > 0 && lens === 'wfa_gap' ? '+' : ''}${row.allVal}${lensMeta.unit === 'pp' ? '' : '%'}`
                      : '—'}
                  </td>

                  {GROUP_COLS.map((gc) => {
                    const val = effectiveMode === 'gap' ? row.gaps[gc.key] : row.values[gc.key];
                    const { bg, fg } = getDisparityHeatStyle(
                      val,
                      effectiveMode === 'gap',
                      lensMeta.higherIsBad
                    );
                    return (
                      <td key={gc.key} className="py-2 px-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className="inline-block min-w-[56px] px-1.5 py-1 rounded-xs text-right font-medium whitespace-nowrap"
                          style={{ backgroundColor: bg, color: fg }}
                        >
                          {val !== null
                            ? `${effectiveMode === 'gap' && val > 0 ? '+' : ''}${val}${
                                effectiveMode === 'gap' ? ' pp' : '%'
                              }`
                            : '—'}
                        </span>
                      </td>
                    );
                  })}

                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {row.worstGap !== null && row.worstGroup ? (
                      <div className="flex flex-col items-end">
                        <span className="font-semibold text-[#B91C1C]">
                          {row.worstGap > 0 ? '+' : ''}
                          {row.worstGap} pp
                        </span>
                        <span className="text-[10px] font-sans text-slate-500">
                          {GROUP_COLS.find((g) => g.key === row.worstGroup)?.[lang]}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
