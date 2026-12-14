import { useMemo, useState } from 'react';
import { AlertTriangle, Search } from 'lucide-react';
import {
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
} from '../types/equity';
import { buildSectorRollups } from '../utils/analytics';
import { getSectorLabel, t } from '../utils/i18n';

interface BranchesSectorsViewProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  allDepartments: DepartmentRecord[];
  identityGroup: IdentityGroupKey;
  activeSector: string;
  year: number;
  lang: Language;
  onSelectSector: (sector: string) => void;
  onOpenDepartment: (deptId: string) => void;
}

const BRANCH_GROUP_OPTIONS: Array<{ value: string; en: string; fr: string }> = [
  { value: 'All', en: 'All published equity groups', fr: 'Tous les groupes publiés' },
  { value: 'Persons with disability', en: 'Persons with Disabilities', fr: 'Personnes en situation de handicap' },
  { value: 'Black', en: 'Black Employees', fr: 'Employés noirs' },
  { value: 'Racialized', en: 'Racialized Employees', fr: 'Employés racisés' },
  { value: 'Indigenous', en: 'Indigenous Peoples', fr: 'Autochtones' },
  { value: '2SLGBTQIA+', en: '2SLGBTQIA+ Employees', fr: 'Employés 2ELGBTQIA+' },
  { value: 'Woman', en: 'Women', fr: 'Femmes' },
  { value: 'First official language', en: 'First Official Language', fr: 'Première langue officielle' },
];

function cleanGroupDisplay(raw: string, lang: Language): string {
  const norm = raw === '2SLBGTQIA+' ? '2SLGBTQIA+' : raw;
  const found = BRANCH_GROUP_OPTIONS.find((o) => o.value.toLowerCase() === norm.toLowerCase());
  if (found) return lang === 'fr' ? found.fr : found.en;
  return norm;
}

export function BranchesSectorsView({
  snapshot,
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
  const [branchDeptFilter, setBranchDeptFilter] = useState<string>('ALL');
  const [branchSearch, setBranchSearch] = useState<string>('');
  const [minGapPP, setMinGapPP] = useState<number>(10);
  const [visibleLimit, setVisibleLimit] = useState<number>(60);
  const [notFileGroup, setNotFileGroup] = useState<'racialized' | 'black' | 'lgbt' | 'trans'>('racialized');

  const sectorRollups = useMemo(
    () => buildSectorRollups(allDepartments, identityGroup, year),
    [allDepartments, identityGroup, year]
  );

  const deptsWithBranches = useMemo(
    () =>
      departments
        .filter((d) => d.branchSummary && d.branchSummary.rows.length > 0)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [departments]
  );

  const branchRows = useMemo(() => {
    const q = branchSearch.trim().toLowerCase();
    const out: Array<{
      deptId: string;
      deptName: string;
      deptNameFr: string;
      sector: string;
      deptDisc: number | null;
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
      if (branchDeptFilter !== 'ALL' && d.id !== branchDeptFilter) continue;
      for (const r of d.branchSummary.rows) {
        const cleanGroup = r.group === '2SLBGTQIA+' ? '2SLGBTQIA+' : r.group;
        if (
          branchGroupFilter !== 'All' &&
          cleanGroup.toLowerCase() !== branchGroupFilter.toLowerCase()
        ) {
          continue;
        }
        if (r.gapPP < minGapPP) continue;
        if (
          q &&
          !`${r.branchEn} ${r.branchFr} ${d.name} ${d.nameFr} ${cleanGroup}`
            .toLowerCase()
            .includes(q)
        ) {
          continue;
        }
        out.push({
          deptId: d.id,
          deptName: d.name,
          deptNameFr: d.nameFr,
          sector: d.sector,
          deptDisc: d.psesAll?.Q65 ?? null,
          branchId: r.branchId,
          branchEn: r.branchEn,
          branchFr: r.branchFr,
          group: cleanGroup,
          groupPct: r.groupPct,
          otherPct: r.otherPct,
          gapPP: r.gapPP,
          groupN: r.groupN,
        });
      }
    }

    return out.sort((a, b) => b.gapPP - a.gapPP || b.groupPct - a.groupPct);
  }, [departments, branchDeptFilter, branchGroupFilter, branchSearch, minGapPP]);

  const branchStats = useMemo(() => {
    const orgsAffected = new Set(branchRows.map((r) => r.deptId)).size;
    const uniqueBranches = new Set(branchRows.map((r) => `${r.deptId}-${r.branchId}`)).size;
    const peak = branchRows[0]?.gapPP ?? 0;
    const avg = branchRows.length
      ? Number((branchRows.reduce((s, r) => s + r.gapPP, 0) / branchRows.length).toFixed(1))
      : 0;
    return { orgsAffected, uniqueBranches, peak, avg };
  }, [branchRows]);

  const maxSectorDisc = Math.max(1, ...sectorRollups.map((s) => s.avgDiscriminationQ65 ?? 0));
  const reasonsNotFiling = snapshot.reasonsNotFiling || [];
  const hazard = snapshot.hazardOccurrences;
  const recourse = snapshot.recourseSummary;

  const claims2425 = useMemo(() => {
    const workplaceRows = new Set([
      'Heyder–Beattie class action',
      'Claims labelled as publication-exempt',
      'Grievance settlements and payments under Board decisions',
      'Employment, wrongful dismissal and labour relations',
      'Phoenix pay-system compensation',
      'Other human rights claims',
      'External investigation contract values, research sample',
    ]);
    return (recourse?.costs || [])
      .filter(
        (c) =>
          workplaceRows.has(c.typeEn) &&
          (c.fiscalYear === '2024-25' || c.typeEn.includes('External investigation'))
      )
      .sort((a, b) => b.amountCad - a.amountCad)
      .slice(0, 6);
  }, [recourse]);

  return (
    <div className="space-y-6">
      {/* Section 1: Expanded Branches to Watch Out For Watchlist */}
      <section className="gc-card-alert overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#d3e1ed] space-y-3.5 bg-[#f1f6f9]/75">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-3xl">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9c3442]">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {t(lang, 'Expanded Branch Watchlist · 51 Federal Organizations', 'Liste de surveillance des directions · 51 organisations')}
                </span>
              </div>
              <h2 className="mt-0.5 font-display text-base sm:text-lg font-bold text-[#173044]">
                {t(
                  lang,
                  'Branches to Watch Out For: Hidden Workplace Discrimination Hotspots',
                  'Directions à surveiller : points chauds cachés de discrimination au travail'
                )}
              </h2>
              <p className="mt-1 text-xs text-[#486174] leading-relaxed">
                {t(
                  lang,
                  'A department’s overall average can look moderate while specific operational branches experience severe gaps. Search and filter all 1,297 published branch comparisons from the 2024 Federal Employee Survey to spot exactly which units need immediate attention.',
                  'La moyenne d’un ministère peut sembler modérée alors que certaines directions affichent des écarts majeurs. Filtrez les 1 297 comparaisons publiées par direction pour repérer les unités prioritaires.'
                )}
              </p>
            </div>
          </div>

          {/* Quick Severity Preset Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#173044] mr-1">
              {t(lang, 'Watchlist level:', 'Seuil d’alerte :')}
            </span>
            {[
              { gap: 25, en: 'Extreme Spikes (+25 pts or more)', fr: 'Pics extrêmes (+25 pts et plus)' },
              { gap: 15, en: 'High Watch (+15 pts or more)', fr: 'Haute vigilance (+15 pts et plus)' },
              { gap: 10, en: 'Notable Gaps (+10 pts or more)', fr: 'Écarts notables (+10 pts et plus)' },
              { gap: 0, en: 'All Published Branches', fr: 'Toutes les directions publiées' },
            ].map((preset) => (
              <button
                key={preset.gap}
                type="button"
                onClick={() => {
                  setMinGapPP(preset.gap);
                  setVisibleLimit(60);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  minGapPP === preset.gap
                    ? 'bg-[#B23844] text-white border-[#B23844]'
                    : 'bg-white text-[#173044] border-[#b9cad8] hover:border-[#B23844]'
                }`}
              >
                {lang === 'fr' ? preset.fr : preset.en}
              </button>
            ))}
          </div>

          {/* Search, Department, Group, and Gap Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
            <div className="lg:col-span-4 relative">
              <Search className="w-3.5 h-3.5 text-[#486174] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={branchSearch}
                onChange={(e) => {
                  setBranchSearch(e.target.value);
                  setVisibleLimit(60);
                }}
                placeholder={t(lang, 'Search branch or department name…', 'Chercher une direction ou un ministère…')}
                className="w-full h-9 pl-8 pr-3 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded-md placeholder:text-[#486174]/70 focus:border-[#2D6099] focus:outline-none"
              />
            </div>

            <div className="lg:col-span-3">
              <select
                aria-label={t(lang, 'Filter by organization', 'Filtrer par organisation')}
                value={branchDeptFilter}
                onChange={(e) => {
                  setBranchDeptFilter(e.target.value);
                  setVisibleLimit(60);
                }}
                className="w-full h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:border-[#2D6099] focus:outline-none"
              >
                <option value="ALL">
                  {t(lang, `All ${deptsWithBranches.length} organizations with branch data`, `Toutes les ${deptsWithBranches.length} organisations`)}
                </option>
                {deptsWithBranches.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'fr' ? d.nameFr : d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <select
                aria-label={t(lang, 'Branch equity group filter', 'Groupe d’équité des directions')}
                value={branchGroupFilter}
                onChange={(e) => {
                  setBranchGroupFilter(e.target.value);
                  setVisibleLimit(60);
                }}
                className="w-full h-9 px-2.5 text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:border-[#2D6099] focus:outline-none"
              >
                {BRANCH_GROUP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {lang === 'fr' ? opt.fr : opt.en}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 flex items-center gap-2 px-2.5 h-9 border border-[#b9cad8] rounded-md bg-white text-xs">
              <label htmlFor="min-branch-gap" className="text-[#486174] whitespace-nowrap">
                {t(lang, 'Min:', 'Min :')}
              </label>
              <input
                id="min-branch-gap"
                type="range"
                min={0}
                max={30}
                step={2}
                value={minGapPP}
                onChange={(e) => setMinGapPP(Number(e.target.value))}
                className="w-full accent-[#B23844] cursor-pointer"
              />
              <span className="font-mono font-bold text-[#9c3442] tabular-nums whitespace-nowrap">
                +{minGapPP}
              </span>
            </div>
          </div>

          {/* Watchlist Live Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
            <div className="bg-white border border-[#d3e1ed] rounded-md px-3 py-2">
              <div className="text-[11px] text-[#486174]">{t(lang, 'Matching Branch Alerts', 'Alertes correspondantes')}</div>
              <div className="font-mono text-base font-bold text-[#173044] tabular-nums">
                {branchRows.length.toLocaleString()}
              </div>
            </div>
            <div className="bg-white border border-[#d3e1ed] rounded-md px-3 py-2">
              <div className="text-[11px] text-[#486174]">{t(lang, 'Distinct Branches', 'Directions distinctes')}</div>
              <div className="font-mono text-base font-bold text-[#2D6099] tabular-nums">
                {branchStats.uniqueBranches} <span className="text-[11px] font-sans font-normal text-[#486174]">({branchStats.orgsAffected} {t(lang, 'orgs', 'org.')})</span>
              </div>
            </div>
            <div className="bg-white border border-[#d3e1ed] rounded-md px-3 py-2">
              <div className="text-[11px] text-[#486174]">{t(lang, 'Worst Single Branch Gap', 'Pire écart en direction')}</div>
              <div className="font-mono text-base font-bold text-[#9c3442] tabular-nums">
                +{branchStats.peak} {t(lang, 'pts', 'pts')}
              </div>
            </div>
            <div className="bg-white border border-[#d3e1ed] rounded-md px-3 py-2">
              <div className="text-[11px] text-[#486174]">{t(lang, 'Average Listed Gap', 'Écart moyen affiché')}</div>
              <div className="font-mono text-base font-bold text-[#173044] tabular-nums">
                +{branchStats.avg} {t(lang, 'pts', 'pts')}
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {branchRows.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#486174]">
              {t(
                lang,
                'No published branch comparisons match these filters. Try lowering the minimum gap slider or clearing the branch search.',
                'Aucune comparaison par direction ne correspond à ces filtres. Essayez d’abaisser le seuil minimal.'
              )}
            </div>
          ) : (
            <>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#eaf3fb]/70 border-b border-[#d3e1ed] text-[#173044]">
                    <th className="text-left py-2.5 px-4 font-semibold min-w-[240px]">
                      {t(lang, 'Branch & Federal Organization', 'Direction et organisation')}
                    </th>
                    <th className="text-left py-2.5 px-3 font-semibold whitespace-nowrap">
                      {t(lang, 'Affected Group', 'Groupe touché')}
                    </th>
                    <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">
                      {t(lang, 'Dept Overall Avg', 'Moy. du ministère')}
                    </th>
                    <th className="text-left py-2.5 px-4 font-semibold min-w-[205px]">
                      {t(lang, 'Coworkers → Group Discrimination Rate', 'Collègues → taux du groupe')}
                    </th>
                    <th className="text-right py-2.5 px-4 font-semibold whitespace-nowrap">
                      {t(lang, 'Gap (percentage points)', 'Écart (points)')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d3e1ed]">
                  {branchRows.slice(0, visibleLimit).map((row) => (
                    <tr
                      key={`${row.deptId}-${row.branchId}-${row.group}`}
                      onClick={() => onOpenDepartment(row.deptId)}
                      className="hover:bg-[#f1f6f9] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[#173044] leading-snug">
                          {lang === 'fr' ? row.branchFr : row.branchEn}
                        </div>
                        <div className="text-[11px] text-[#486174]">
                          {lang === 'fr' ? row.deptNameFr : row.deptName} · ~{row.groupN}{' '}
                          {t(lang, 'respondents', 'répondants')}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#173044] whitespace-nowrap font-medium">
                        {cleanGroupDisplay(row.group, lang)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#486174]">
                        {row.deptDisc !== null ? `${row.deptDisc}%` : '—'}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1 h-2 bg-[#eaf3fb] rounded-xs">
                            <div
                              className="absolute top-0 bottom-0 bg-[#B23844] rounded-xs"
                              style={{
                                left: `${Math.min(100, row.otherPct)}%`,
                                width: `${Math.max(2, Math.min(100 - row.otherPct, row.groupPct - row.otherPct))}%`,
                              }}
                            />
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-[#173044] whitespace-nowrap">
                            {row.otherPct}% → <strong>{row.groupPct}%</strong>
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-[#9c3442] whitespace-nowrap">
                        +{row.gapPP} {t(lang, 'pts', 'pts')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {branchRows.length > visibleLimit && (
                <div className="p-3.5 bg-[#f1f6f9] border-t border-[#d3e1ed] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#486174]">
                    {t(
                      lang,
                      `Showing ${Math.min(visibleLimit, branchRows.length)} of ${branchRows.length} matching branch alerts.`,
                      `Affichage de ${Math.min(visibleLimit, branchRows.length)} alertes sur ${branchRows.length}.`
                    )}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((v) => v + 100)}
                      className="px-3 py-1.5 font-semibold text-[#2D6099] bg-white border border-[#b9cad8] hover:border-[#2D6099] rounded-md cursor-pointer"
                    >
                      {t(lang, 'Show 100 more branches', 'Afficher 100 directions de plus')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibleLimit(branchRows.length)}
                      className="px-3 py-1.5 font-semibold text-white bg-[#2D6099] hover:bg-[#083c6b] rounded-md cursor-pointer"
                    >
                      {t(lang, `Show all ${branchRows.length}`, `Tout afficher (${branchRows.length})`)}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Section 2: Sector / Portfolio Comparison */}
      <section className="gc-card-accent overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#d3e1ed] flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#173044]">
              {t(lang, 'Cross-Sector Equity & Barrier Comparison', 'Comparaison intersectorielle de l’équité et des obstacles')}
            </h2>
            <p className="mt-0.5 text-xs text-[#486174]">
              {t(
                lang,
                'Click any sector row to focus the entire site on federal organizations in that portfolio.',
                'Cliquez sur un secteur pour concentrer l’ensemble du site sur ce portefeuille.'
              )}
            </p>
          </div>
          {activeSector !== 'All' && (
            <button
              type="button"
              onClick={() => onSelectSector('All')}
              className="px-3 py-1.5 text-xs font-semibold text-[#173044] bg-[#eaf3fb] hover:bg-[#dceaf6] border border-[#b9cad8] rounded-md cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'Clear sector filter', 'Effacer le filtre sectoriel')}
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#eaf3fb]/70 border-b border-[#d3e1ed] text-[#173044]">
                <th className="text-left py-2.5 px-3 font-semibold min-w-[180px]">{t(lang, 'Federal Sector', 'Secteur fédéral')}</th>
                <th className="text-right py-2.5 px-2 font-semibold">{t(lang, 'Orgs', 'Org.')}</th>
                <th className="text-left py-2.5 px-3 font-semibold min-w-[150px]">{t(lang, 'Discrimination Rate', 'Discrimination')}</th>
                <th className="text-right py-2.5 px-2 font-semibold whitespace-nowrap">{t(lang, 'Hiring Bias', 'Préjugés embauche')}</th>
                <th className="text-right py-2.5 px-2 font-semibold whitespace-nowrap">{t(lang, 'Safe Complaints', 'Plaintes sûres')}</th>
                <th className="text-right py-2.5 px-2 font-semibold whitespace-nowrap">{t(lang, 'Labour Market Gap', 'Écart marché')}</th>
                <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">{t(lang, 'Worst Branch Gap', 'Pire écart dir.')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d3e1ed]">
              {sectorRollups.map((sec) => {
                const isSelected = activeSector === sec.sector;
                const barW =
                  sec.avgDiscriminationQ65 !== null
                    ? Math.round((sec.avgDiscriminationQ65 / maxSectorDisc) * 100)
                    : 0;
                return (
                  <tr
                    key={sec.sector}
                    onClick={() => onSelectSector(isSelected ? 'All' : sec.sector)}
                    className={`cursor-pointer transition-colors ${isSelected ? 'bg-[#eaf3fb]' : 'hover:bg-[#f1f6f9]'}`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#173044] leading-snug">{getSectorLabel(sec.sector, lang)}</div>
                      <div className="text-[11px] text-[#486174] font-mono tabular-nums">
                        {sec.totalEmployees.toLocaleString()} {t(lang, 'employees', 'employés')}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#173044]">{sec.deptCount}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                          <div className="h-full bg-[#B23844] rounded-xs" style={{ width: `${barW}%` }} />
                        </div>
                        <span className="font-mono font-semibold text-[#173044] tabular-nums w-10 text-right">
                          {sec.avgDiscriminationQ65 !== null ? `${sec.avgDiscriminationQ65}%` : '—'}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#173044] whitespace-nowrap">
                      {sec.avgStaffingBiasSta14a !== null ? `${sec.avgStaffingBiasSta14a}%` : '—'}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#173044] whitespace-nowrap">
                      {sec.avgRecourseQ42 !== null ? `${sec.avgRecourseQ42}%` : '—'}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        sec.avgWfaGap !== null && sec.avgWfaGap < 0 ? 'text-[#9c3442]' : 'text-[#0a5795]'
                      }`}
                    >
                      {sec.avgWfaGap !== null ? `${sec.avgWfaGap > 0 ? '+' : ''}${sec.avgWfaGap} pts` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#9c3442] whitespace-nowrap">
                      {sec.avgBranchPeakGap !== null ? `+${sec.avgBranchPeakGap} pts` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Silence on Complaints, Harassment Surge, Tribunals & Public Costs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {reasonsNotFiling.length > 0 && (
          <section className="gc-card overflow-hidden">
            <div className="p-4 border-b border-[#d3e1ed] space-y-2.5">
              <div>
                <h3 className="font-display text-base font-bold text-[#173044]">
                  {t(lang, 'Why Employees Do Not File Formal Complaints', 'Pourquoi les victimes ne portent pas plainte')}
                </h3>
                <p className="mt-0.5 text-xs text-[#486174]">
                  {t(
                    lang,
                    'Plain-language conclusion: Low complaint numbers do not mean low discrimination—most victims stay silent because they believe nothing will change (62%) or fear retaliation (45%).',
                    'Conclusion simple : Peu de plaintes ne signifie pas peu de discrimination : la majorité se tait par manque de confiance (62 %) ou crainte de représailles (45 %).'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'racialized', en: 'Racialized', fr: 'Racisés' },
                    { id: 'black', en: 'Black', fr: 'Noirs' },
                    { id: 'lgbt', en: '2SLGBTQIA+', fr: '2ELGBTQIA+' },
                    { id: 'trans', en: 'Transgender', fr: 'Transgenres' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setNotFileGroup(g.id)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                      notFileGroup === g.id
                        ? 'bg-[#2D6099] text-white border-[#2D6099]'
                        : 'bg-[#f1f6f9] text-[#173044] border-[#b9cad8]'
                    }`}
                  >
                    {lang === 'fr' ? g.fr : g.en}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-4 space-y-2.5">
              {reasonsNotFiling.slice(0, 8).map((r) => {
                const val =
                  notFileGroup === 'racialized'
                    ? r.racializedPct
                    : notFileGroup === 'black'
                    ? r.blackPct
                    : notFileGroup === 'lgbt'
                    ? r.lgbtPct
                    : r.transPct;
                const pct = val ?? 0;
                return (
                  <div key={r.code} className="space-y-1 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[#173044] leading-snug">{lang === 'fr' ? r.reasonFr : r.reasonEn}</span>
                      <span className="font-mono font-bold text-[#173044] tabular-nums shrink-0">{pct}%</span>
                    </div>
                    <div className="h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                      <div
                        className="h-full rounded-xs"
                        style={{
                          width: `${Math.min(100, (pct / 70) * 100)}%`,
                          backgroundColor: pct >= 35 ? '#9c3442' : pct >= 15 ? '#c96872' : '#2D6099',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="gc-card overflow-hidden flex flex-col">
          <div className="p-4 border-b border-[#d3e1ed]">
            <h3 className="font-display text-base font-bold text-[#173044]">
              {t(lang, 'Reported Workplace Incidents, Tribunals & Taxpayer Costs', 'Incidents déclarés, tribunaux et coûts publics')}
            </h3>
            <p className="mt-0.5 text-xs text-[#486174]">
              {t(
                lang,
                'Plain-language conclusion: Official harassment and violence reports rose 51% from 2021 to 2024, while accommodation and harassment disputes dominate tribunal decisions and taxpayer settlements.',
                'Conclusion simple : Les incidents officiels ont bondi de 51 % (2021–2024), et les mesures d’adaptation ainsi que le harcèlement dominent les recours et règlements.'
              )}
            </p>
          </div>
          <div className="p-4 space-y-5 flex-1">
            {hazard && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-[#173044] uppercase tracking-wide">
                  {t(lang, 'Reported Federal Harassment & Violence Incidents (2021–2024)', 'Incidents fédéraux déclarés (2021–2024)')}
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {hazard.timeline.map((row) => {
                    const maxOcc = Math.max(...hazard.timeline.map((x) => x.totalOccurrences ?? 0), 1);
                    const hPct = Math.round(((row.totalOccurrences ?? 0) / maxOcc) * 100);
                    return (
                      <div key={row.year} className="border border-[#d3e1ed] rounded-md p-2 flex flex-col items-center justify-end bg-[#f1f6f9]/60">
                        <span className="font-mono text-xs font-bold text-[#173044] tabular-nums">
                          {row.totalOccurrences?.toLocaleString()}
                        </span>
                        <div className="w-full h-14 flex items-end justify-center my-1">
                          <div className="w-7 bg-[#2D6099] rounded-t-xs" style={{ height: `${hPct}%` }} />
                        </div>
                        <span className="font-mono text-[10px] text-[#486174]">{row.year}</span>
                        <span className="font-mono text-[10px] text-[#9c3442]">
                          {row.discriminationLinked} {t(lang, 'linked to bias', 'liés à un motif')}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#486174] pt-1">
                  <span className="font-semibold text-[#173044]">{t(lang, '2024 discrimination grounds:', 'Motifs 2024 :')}</span>
                  {hazard.grounds2024.map((g) => (
                    <span key={g.groundEn} className="font-mono">
                      {lang === 'fr' ? g.groundFr : g.groundEn}: <strong>{g.count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {recourse && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#d3e1ed] text-xs">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#173044]">
                    {t(lang, `Top Issues in ${recourse.totalCases} Legal Decisions`, `Motifs clés (${recourse.totalCases} décisions)`)}
                  </div>
                  {recourse.byIssue.slice(0, 6).map((iss) => (
                    <div key={iss.issue} className="flex items-center justify-between">
                      <span className="capitalize text-[#173044]">{iss.issue.replace(/-/g, ' ')}</span>
                      <span className="font-mono font-bold text-[#173044] tabular-nums">{iss.count}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#173044]">
                    {t(lang, 'Public Accounts Workplace Claims (2024–25)', 'Réclamations publiques (2024–25)')}
                  </div>
                  {claims2425.map((c) => (
                    <div key={c.typeEn} className="flex items-center justify-between gap-2">
                      <span className="truncate text-[#173044]" title={lang === 'fr' ? c.typeFr : c.typeEn}>
                        {lang === 'fr' ? c.typeFr : c.typeEn}
                      </span>
                      <span className="font-mono font-bold text-[#9c3442] tabular-nums shrink-0">
                        ${(c.amountCad / 1_000_000).toFixed(1)}M
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
