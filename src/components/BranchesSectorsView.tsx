import { useMemo, useState } from 'react';
import {
  DepartmentRecord,
  IdentityGroupKey,
  Language,
} from '../types/equity';
import { buildSectorRollups } from '../utils/analytics';
import { getSectorLabel, t } from '../utils/i18n';

interface BranchesSectorsViewProps {
  departments: DepartmentRecord[];
  allDepartments: DepartmentRecord[];
  identityGroup: IdentityGroupKey;
  activeSector: string;
  year: number;
  lang: Language;
  onSelectSector: (sector: string) => void;
  onOpenDepartment: (deptId: string) => void;
}

const BRANCH_GROUP_OPTIONS = [
  'All',
  'Persons with disability',
  'Black',
  'Racialized',
  'Indigenous',
  '2SLGBTQIA+',
  'Woman',
  'First official language',
];

export function BranchesSectorsView({
  departments,
  allDepartments,
  identityGroup,
  activeSector,
  year,
  lang,
  onSelectSector,
  onOpenDepartment,
}: BranchesSectorsViewProps) {
  const [branchGroupFilter, setBranchGroupFilter] = useState<string>('All');
  const [minGapPP, setMinGapPP] = useState<number>(8);

  const sectorRollups = useMemo(
    () => buildSectorRollups(allDepartments, identityGroup, year),
    [allDepartments, identityGroup, year]
  );

  // Flatten branch-level Q65 disparities across filtered departments
  const branchRows = useMemo(() => {
    const out: Array<{
      deptId: string;
      deptName: string;
      deptNameFr: string;
      acronym: string;
      sector: string;
      deptQ65: number | null;
      branchId: string;
      branchEn: string;
      branchFr: string;
      group: string;
      groupPct: number;
      otherPct: number;
      gapPP: number;
      groupN: number;
    }> = [];

    for (const d of departments) {
      if (!d.branchSummary?.rows.length) continue;
      for (const r of d.branchSummary.rows) {
        if (
          branchGroupFilter !== 'All' &&
          r.group.toLowerCase() !== branchGroupFilter.toLowerCase()
        ) {
          continue;
        }
        if (r.gapPP < minGapPP) continue;
        out.push({
          deptId: d.id,
          deptName: d.name,
          deptNameFr: d.nameFr,
          acronym: d.acronym,
          sector: d.sector,
          deptQ65: d.psesAll?.Q65 ?? null,
          branchId: r.branchId,
          branchEn: r.branchEn,
          branchFr: r.branchFr,
          group: r.group,
          groupPct: r.groupPct,
          otherPct: r.otherPct,
          gapPP: r.gapPP,
          groupN: r.groupN,
        });
      }
    }

    return out.sort((a, b) => b.gapPP - a.gapPP);
  }, [departments, branchGroupFilter, minGapPP]);

  const maxSectorQ65 = Math.max(
    1,
    ...sectorRollups.map((s) => s.avgDiscriminationQ65 ?? 0)
  );

  return (
    <div className="space-y-6">
      {/* Sector / Portfolio Comparison */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F1D2E]">
              {t(
                lang,
                'Cross-Sector Equity & Barrier Comparison',
                'Comparaison intersectorielle de l’équité et des obstacles'
              )}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {t(
                lang,
                'Click any sector row to focus the entire dashboard on departments in that portfolio.',
                'Cliquez sur un secteur pour concentrer l’ensemble du tableau de bord sur ce portefeuille.'
              )}
            </p>
          </div>
          {activeSector !== 'All' && (
            <button
              type="button"
              onClick={() => onSelectSector('All')}
              className="px-3 py-1.5 text-xs font-medium text-[#0F2942] bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Clear sector filter', 'Effacer le filtre sectoriel')}
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="text-left py-2.5 px-3 font-semibold min-w-[175px]">
                  {t(lang, 'Federal Sector', 'Secteur fédéral')}
                </th>
                <th className="text-right py-2.5 px-2 font-semibold">{t(lang, 'Orgs', 'Org.')}</th>
                <th className="text-left py-2.5 px-3 font-semibold min-w-[140px]">
                  {t(lang, 'Q65 Discr.', 'Q65 Discr.')}
                </th>
                <th className="text-right py-2.5 px-2 font-semibold whitespace-nowrap">
                  {t(lang, 'STA_14A Bias', 'Préj. dot.')}
                </th>
                <th className="text-right py-2.5 px-2 font-semibold whitespace-nowrap">
                  {t(lang, 'Q42 Recourse', 'Q42 Recours')}
                </th>
                <th className="text-right py-2.5 px-2 font-semibold whitespace-nowrap">
                  {t(lang, 'WFA Gap', 'Écart DMT')}
                </th>
                <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">
                  {t(lang, 'Peak Branch', 'Pic dir.')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sectorRollups.map((sec) => {
                const isSelected = activeSector === sec.sector;
                const barW =
                  sec.avgDiscriminationQ65 !== null
                    ? Math.round((sec.avgDiscriminationQ65 / maxSectorQ65) * 100)
                    : 0;
                return (
                  <tr
                    key={sec.sector}
                    onClick={() =>
                      onSelectSector(isSelected ? 'All' : sec.sector)
                    }
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#0F1D2E] leading-snug">
                        {getSectorLabel(sec.sector, lang)}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {sec.totalEmployees.toLocaleString()} {t(lang, 'staff', 'empl.')}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                      {sec.deptCount}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-100 rounded-xs overflow-hidden">
                          <div
                            className="h-full bg-[#B91C1C] rounded-xs"
                            style={{ width: `${barW}%` }}
                          />
                        </div>
                        <span className="font-mono font-semibold text-[#0F1D2E] tabular-nums w-10 text-right">
                          {sec.avgDiscriminationQ65 !== null
                            ? `${sec.avgDiscriminationQ65}%`
                            : '—'}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {sec.avgStaffingBiasSta14a !== null
                        ? `${sec.avgStaffingBiasSta14a}%`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {sec.avgRecourseQ42 !== null ? `${sec.avgRecourseQ42}%` : '—'}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        sec.avgWfaGap !== null && sec.avgWfaGap < 0
                          ? 'text-[#B91C1C]'
                          : 'text-[#0F766E]'
                      }`}
                    >
                      {sec.avgWfaGap !== null
                        ? `${sec.avgWfaGap > 0 ? '+' : ''}${sec.avgWfaGap} pp`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#B91C1C] whitespace-nowrap">
                      {sec.avgBranchPeakGap !== null ? `+${sec.avgBranchPeakGap} pp` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Branch-Level Hidden Barrier Explorer */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F1D2E]">
              {t(
                lang,
                'Within-Department Branch Discrimination Hotspots (PSES 2024 Q65)',
                'Points chauds de discrimination par direction (SAFF 2024 Q65)'
              )}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {t(
                lang,
                'Departmental averages often mask severe branch-level disparities. Compare each branch equity rate against non-group colleagues and the department headline.',
                'Les moyennes ministérielles masquent souvent des écarts importants entre directions. Comparez chaque direction à la moyenne du ministère.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label={t(lang, 'Branch equity group filter', 'Groupe d’équité des directions')}
              value={branchGroupFilter}
              onChange={(e) => setBranchGroupFilter(e.target.value)}
              className="h-8 px-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md"
            >
              {BRANCH_GROUP_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'All'
                    ? t(lang, 'All published branch groups', 'Tous les groupes publiés')
                    : opt}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 px-2.5 h-8 border border-slate-300 rounded-md text-xs">
              <label htmlFor="min-branch-gap" className="text-slate-600 whitespace-nowrap">
                {t(lang, 'Min gap:', 'Écart min. :')}
              </label>
              <input
                id="min-branch-gap"
                type="range"
                min={0}
                max={30}
                step={2}
                value={minGapPP}
                onChange={(e) => setMinGapPP(Number(e.target.value))}
                className="w-20 accent-[#B91C1C]"
              />
              <span className="font-mono font-semibold text-[#B91C1C] tabular-nums">
                +{minGapPP}pp
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {branchRows.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {t(
                lang,
                'No published branch comparisons exceed the selected gap threshold for the current filters.',
                'Aucune comparaison par direction ne dépasse ce seuil avec les filtres actifs.'
              )}
            </div>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="text-left py-2.5 px-4 font-semibold min-w-[230px]">
                    {t(lang, 'Branch & Department', 'Direction et ministère')}
                  </th>
                  <th className="text-left py-2.5 px-3 font-semibold whitespace-nowrap">
                    {t(lang, 'Identity Group', 'Groupe')}
                  </th>
                  <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">
                    {t(lang, 'Dept Avg Q65', 'Moy. min. Q65')}
                  </th>
                  <th className="text-left py-2.5 px-4 font-semibold min-w-[190px]">
                    {t(lang, 'Branch Peer → Group Rate', 'Taux pairs → groupe')}
                  </th>
                  <th className="text-right py-2.5 px-4 font-semibold whitespace-nowrap">
                    {t(lang, 'Branch Gap', 'Écart')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {branchRows.slice(0, 40).map((row) => (
                  <tr
                    key={`${row.deptId}-${row.branchId}-${row.group}`}
                    onClick={() => onOpenDepartment(row.deptId)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-[#0F1D2E] leading-snug">
                        {lang === 'fr' ? row.branchFr : row.branchEn}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {lang === 'fr' ? row.deptNameFr : row.deptName} · n ≈ {row.groupN}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap font-medium">
                      {row.group === '2SLBGTQIA+' ? '2SLGBTQIA+' : row.group}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.deptQ65 !== null ? `${row.deptQ65}%` : '—'}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1 h-2 bg-slate-100 rounded-xs">
                          {/* Peer to Group disparity bar */}
                          <div
                            className="absolute top-0 bottom-0 bg-[#DC2626]/80 rounded-xs"
                            style={{
                              left: `${Math.min(100, row.otherPct)}%`,
                              width: `${Math.max(2, Math.min(100 - row.otherPct, row.groupPct - row.otherPct))}%`,
                            }}
                          />
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-slate-700 whitespace-nowrap">
                          {row.otherPct}% → <strong>{row.groupPct}%</strong>
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-[#B91C1C]">
                      +{row.gapPP} pp
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
