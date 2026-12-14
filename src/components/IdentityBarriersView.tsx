import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import {
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
} from '../types/equity';
import { BarrierLensId, buildIdentityBarrierTable } from '../utils/analytics';
import { t } from '../utils/i18n';

interface IdentityBarriersViewProps {
  snapshot: GcEquitySnapshot;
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
  { id: 'pses_q65', en: 'Workplace Discrimination', fr: 'Discrimination au travail', higherIsBad: true, unit: '%' },
  { id: 'pses_q58', en: 'Workplace Harassment', fr: 'Harcèlement au travail', higherIsBad: true, unit: '%' },
  { id: 'snps_sta14a', en: 'Bias in Hiring', fr: 'Préjugés à l’embauche', higherIsBad: true, unit: '%' },
  { id: 'pses_q42', en: 'Feel Safe Filing a Complaint', fr: 'Recours sans crainte', higherIsBad: false, unit: '%' },
  { id: 'pses_q24', en: 'Safe Discussing Racism', fr: 'Parler de racisme sans crainte', higherIsBad: false, unit: '%' },
  { id: 'pses_q45', en: 'Fair Promotion Opportunities', fr: 'Accès aux promotions', higherIsBad: false, unit: '%' },
  { id: 'wfa_gap', en: 'Gap vs. Canadian Labour Market', fr: 'Écart au marché du travail', higherIsBad: false, unit: 'pts' },
];

const INTERSECTIONAL_METRICS: Array<{
  code: string;
  en: string;
  fr: string;
  higherIsBad: boolean;
}> = [
  { code: 'Q65', en: 'Workplace Discrimination', fr: 'Discrimination au travail', higherIsBad: true },
  { code: 'Q58', en: 'Workplace Harassment', fr: 'Harcèlement au travail', higherIsBad: true },
  { code: 'Q42', en: 'Feel Safe Filing a Complaint', fr: 'Recours sans crainte', higherIsBad: false },
  { code: 'Q24', en: 'Safe Discussing Racism', fr: 'Parler de racisme', higherIsBad: false },
  { code: 'Q45', en: 'Fair Promotion Opportunities', fr: 'Accès aux promotions', higherIsBad: false },
  { code: 'Q12', en: 'Feel Valued at Work', fr: 'Se sentir valorisé', higherIsBad: false },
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
type SubgroupTab = 'intersectional' | 'disability' | 'racialized' | 'pride' | 'indigenous' | 'dta_fol';

function getDisparityHeatStyle(
  val: number | null,
  isGapMode: boolean,
  higherIsBad: boolean
): { bg: string; fg: string } {
  if (val === null) return { bg: 'transparent', fg: '#7a91a3' };

  if (!isGapMode) {
    if (higherIsBad) {
      if (val >= 25) return { bg: '#f2d5d8', fg: '#7f232e' };
      if (val >= 16) return { bg: '#fbf2f3', fg: '#9c3442' };
      return { bg: 'transparent', fg: '#173044' };
    } else {
      if (val <= 35) return { bg: '#f2d5d8', fg: '#7f232e' };
      if (val <= 50) return { bg: '#fbf2f3', fg: '#9c3442' };
      return { bg: 'transparent', fg: '#173044' };
    }
  }

  const severity = higherIsBad ? val : -val;
  if (severity >= 12) return { bg: '#B23844', fg: '#FFFFFF' };
  if (severity >= 6) return { bg: '#f2d5d8', fg: '#7f232e' };
  if (severity >= 3) return { bg: '#fbf2f3', fg: '#9c3442' };
  if (severity <= -5) return { bg: '#eaf3fb', fg: '#083c6b' };
  return { bg: 'transparent', fg: '#2d4d65' };
}

export function IdentityBarriersView({
  snapshot,
  departments,
  year,
  lang,
  onOpenDepartment,
}: IdentityBarriersViewProps) {
  const [subgroupTab, setSubgroupTab] = useState<SubgroupTab>('intersectional');
  const [interMetric, setInterMetric] = useState<string>('Q65');
  const [interSearch, setInterSearch] = useState<string>('');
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
        return (
          (lang === 'fr' ? a.nameFr : a.name).localeCompare(
            lang === 'fr' ? b.nameFr : b.name
          ) * mult
        );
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

  const intersectionalGroups = snapshot.intersectionalSubgroups || [];
  const disabilityTypes = snapshot.disabilityTypes || [];
  const racializedSubgroups = snapshot.racializedSubgroupPses || [];
  const prideIdentities = snapshot.prideIdentities || [];
  const dtaSummary = snapshot.dtaGroupSummary || [];
  const folFederal = snapshot.folFederal || [];

  const activeInterMetric =
    INTERSECTIONAL_METRICS.find((m) => m.code === interMetric) || INTERSECTIONAL_METRICS[0];

  const filteredIntersectional = useMemo(() => {
    const q = interSearch.trim().toLowerCase();
    return intersectionalGroups
      .filter((row) => {
        const cell = row.metrics?.[interMetric];
        if (!cell || cell.pct === null) return false;
        if (q && !`${row.groupEn} ${row.groupFr}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const va = a.metrics[interMetric]?.pct ?? 0;
        const vb = b.metrics[interMetric]?.pct ?? 0;
        return activeInterMetric.higherIsBad ? vb - va : va - vb;
      });
  }, [intersectionalGroups, interMetric, interSearch, activeInterMetric.higherIsBad]);

  const indigenousDeptRows = useMemo(
    () =>
      departments
        .filter((d) => d.indSubgroups2025 && d.indSubgroups2025.totalPct !== null)
        .sort((a, b) => (b.indSubgroups2025?.totalPct ?? 0) - (a.indSubgroups2025?.totalPct ?? 0)),
    [departments]
  );

  return (
    <div className="space-y-6">
      {/* Section 1: Expanded Subgroup & Intersectional Explorer */}
      <section className="gc-card-accent overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#d3e1ed] space-y-3.5 bg-[#f1f6f9]/75">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#173044]">
              {t(
                lang,
                'Inside Broad Categories: 68 Intersectional Communities & Subgroup Barriers',
                'Au-delà des grandes catégories : 68 groupes intersectionnels et sous-groupes'
              )}
            </h2>
            <p className="mt-1 text-xs text-[#486174] max-w-3xl leading-relaxed">
              {t(
                lang,
                'Combining diverse communities into a single category hides dramatic differences. Switch between all six detailed views below to compare overlapping identities, disability types, racialized subgroups, 2SLGBTQIA+ communities, Indigenous groups, workplace accommodations, and official languages.',
                'Regrouper des communautés variées en une seule catégorie masque des écarts majeurs. Basculez entre les six vues ci-dessous pour comparer chaque sous-groupe.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'intersectional', en: `68 Intersectional Groups`, fr: `68 groupes intersectionnels` },
                { id: 'disability', en: `Disability Types (${disabilityTypes.length})`, fr: `Types de handicap (${disabilityTypes.length})` },
                { id: 'racialized', en: `Racialized Subgroups (${racializedSubgroups.length})`, fr: `Sous-groupes racisés (${racializedSubgroups.length})` },
                { id: 'pride', en: `2SLGBTQIA+ Identities (${prideIdentities.length})`, fr: `Identités 2ELGBTQIA+ (${prideIdentities.length})` },
                { id: 'indigenous', en: `Indigenous Subgroups (${indigenousDeptRows.length} orgs)`, fr: `Sous-groupes autochtones (${indigenousDeptRows.length})` },
                { id: 'dta_fol', en: 'Accommodations & Official Languages', fr: 'Adaptation et langues officielles' },
              ] as Array<{ id: SubgroupTab; en: string; fr: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubgroupTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer transition-colors whitespace-nowrap ${
                  subgroupTab === tab.id
                    ? 'bg-[#2D6099] text-white border-[#2D6099]'
                    : 'bg-white text-[#173044] border-[#b9cad8] hover:border-[#2D6099] hover:bg-[#eaf3fb]'
                }`}
              >
                {lang === 'fr' ? tab.fr : tab.en}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {subgroupTab === 'intersectional' && (
            <>
              <div className="p-3 rounded-md bg-[#eaf3fb]/65 border border-[#d3e1ed] text-xs text-[#173044] leading-relaxed">
                <strong className="text-[#173044]">
                  {t(lang, 'Plain-language takeaway: ', 'Conclusion simple : ')}
                </strong>
                {t(
                  lang,
                  'Barriers multiply when identities overlap. Employees who belong to two or more equity groups—such as racialized or Indigenous employees with disabilities, or gender-diverse employees—report the sharpest discrimination rates and the lowest confidence in safe complaints.',
                  'Les obstacles se multiplient lorsque les identités se croisent : les employés appartenant à deux groupes d’équité ou plus déclarent les taux de discrimination les plus élevés et la plus faible confiance envers les recours.'
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {INTERSECTIONAL_METRICS.map((m) => (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => setInterMetric(m.code)}
                      className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                        interMetric === m.code
                          ? 'bg-[#173044] text-white border-[#173044]'
                          : 'bg-[#f1f6f9] text-[#173044] border-[#b9cad8] hover:border-[#2D6099]'
                      }`}
                    >
                      {lang === 'fr' ? m.fr : m.en}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-60">
                  <Search className="w-3.5 h-3.5 text-[#486174] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={interSearch}
                    onChange={(e) => setInterSearch(e.target.value)}
                    placeholder={t(lang, 'Filter 68 groups (e.g. Black, Trans)…', 'Filtrer les 68 groupes…')}
                    className="w-full h-8 pl-8 pr-3 text-xs text-[#173044] bg-white border border-[#b9cad8] rounded-md focus:border-[#2D6099] focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto max-h-[420px] overflow-y-auto border border-[#d3e1ed] rounded-md">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 bg-[#eaf3fb] border-b border-[#d3e1ed] text-[#173044]">
                    <tr>
                      <th className="text-left py-2.5 px-3 font-semibold">{t(lang, 'Intersectional Identity Group', 'Groupe intersectionnel')}</th>
                      <th className="text-left py-2.5 px-3 font-semibold min-w-[180px]">
                        {lang === 'fr' ? activeInterMetric.fr : activeInterMetric.en}
                      </th>
                      <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">{t(lang, 'Coworkers', 'Collègues')}</th>
                      <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">{t(lang, 'Gap (pts)', 'Écart (pts)')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d3e1ed]">
                    {filteredIntersectional.map((row) => {
                      const cell = row.metrics[interMetric];
                      const pct = cell?.pct ?? 0;
                      const gap = cell?.gapPP ?? null;
                      const isSevere =
                        gap !== null && (activeInterMetric.higherIsBad ? gap >= 8 : gap <= -8);
                      return (
                        <tr key={row.groupEn} className="hover:bg-[#f1f6f9]">
                          <td className="py-2 px-3 font-medium text-[#173044]">
                            {lang === 'fr' ? row.groupFr : row.groupEn}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                                <div
                                  className="h-full rounded-xs"
                                  style={{
                                    width: `${Math.min(100, pct)}%`,
                                    backgroundColor: activeInterMetric.higherIsBad
                                      ? pct >= 20
                                        ? '#B23844'
                                        : '#2D6099'
                                      : pct <= 45
                                      ? '#B23844'
                                      : '#2D6099',
                                  }}
                                />
                              </div>
                              <span className="font-mono font-bold text-[#173044] tabular-nums w-9 text-right">
                                {pct}%
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-[#486174]">
                            {cell?.otherPct !== null ? `${cell.otherPct}%` : '—'}
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                              isSevere ? 'text-[#9c3442]' : 'text-[#486174]'
                            }`}
                          >
                            {gap !== null ? `${gap > 0 ? '+' : ''}${gap} pts` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {subgroupTab === 'disability' && (
            <>
              <p className="text-xs text-[#173044] bg-[#eaf3fb]/65 border border-[#d3e1ed] rounded-md px-3 py-2.5 leading-relaxed">
                <strong className="text-[#173044]">{t(lang, 'Plain-language conclusion: ', 'Conclusion simple : ')}</strong>
                {t(
                  lang,
                  'Workplace discrimination varies widely across the 15 disability types—reaching 34% for speech and communication disabilities and 29% for sensory or environmental disabilities, compared to 20% for hearing disabilities and 8% for staff without disabilities.',
                  'La discrimination varie fortement selon les 15 types de handicap, atteignant 34 % pour les troubles de parole/communication et 29 % pour les handicaps sensoriels, contre 8 % chez les employés sans handicap.'
                )}
              </p>
              <div className="space-y-2">
                {disabilityTypes.map((d) => {
                  const disc = d.q65Discrimination ?? 0;
                  const har = d.q58Harassment ?? 0;
                  return (
                    <div key={d.code} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <div className="col-span-5 sm:col-span-4 truncate font-medium text-[#173044]" title={lang === 'fr' ? d.labelFr : d.labelEn}>
                        {lang === 'fr' ? d.labelFr : d.labelEn}
                        {d.respondents ? (
                          <span className="text-[10px] text-[#486174] ml-1 font-mono">
                            ({d.respondents.toLocaleString()})
                          </span>
                        ) : null}
                      </div>
                      <div className="col-span-7 sm:col-span-8 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <div className="flex-1 h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                            <div className="h-full bg-[#B23844]" style={{ width: `${Math.min(100, (disc / 40) * 100)}%` }} />
                          </div>
                          <span className="font-mono text-[11px] font-bold text-[#9c3442] w-9 text-right tabular-nums">
                            {disc}%
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="flex-1 h-1.5 bg-[#eaf3fb] rounded-xs overflow-hidden">
                            <div className="h-full bg-[#5584b5]" style={{ width: `${Math.min(100, (har / 40) * 100)}%` }} />
                          </div>
                          <span className="font-mono text-[10px] text-[#486174] w-9 text-right tabular-nums">
                            {har}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#486174] pt-2 border-t border-[#d3e1ed]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-2 bg-[#B23844] rounded-xs inline-block" />
                  {t(lang, 'Workplace Discrimination (%)', 'Discrimination au travail (%)')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-1.5 bg-[#5584b5] rounded-xs inline-block" />
                  {t(lang, 'Workplace Harassment (%)', 'Harcèlement au travail (%)')}
                </span>
                <span>{t(lang, 'Numbers in parentheses show 2024 survey respondents.', 'Nombres entre parenthèses : répondants au sondage 2024.')}</span>
              </div>
            </>
          )}

          {subgroupTab === 'racialized' && (
            <>
              <p className="text-xs text-[#173044] bg-[#eaf3fb]/65 border border-[#d3e1ed] rounded-md px-3 py-2.5 leading-relaxed">
                <strong className="text-[#173044]">{t(lang, 'Plain-language conclusion: ', 'Conclusion simple : ')}</strong>
                {t(
                  lang,
                  'Combining all racialized staff into one number (11% discrimination) hides a two-to-one divide—Black (15%) and West Asian (14%) public servants face double the discrimination rate of East Asian (7%) and White (8%) colleagues.',
                  'Regrouper tous les employés racisés en un seul chiffre (11 %) masque un écart du simple au double entre employés noirs (15 %) ou ouest-asiatiques (14 %) et est-asiatiques (7 %) ou blancs (8 %).'
                )}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#eaf3fb]/70 border-b border-[#d3e1ed] text-[#173044]">
                      <th className="text-left py-2.5 px-3 font-semibold">{t(lang, 'Community / Comparison Group', 'Communauté / Groupe')}</th>
                      <th className="text-left py-2.5 px-3 font-semibold min-w-[155px]">{t(lang, 'Discrimination', 'Discrimination')}</th>
                      <th className="text-right py-2.5 px-2 font-semibold">{t(lang, 'Harassment', 'Harcèlement')}</th>
                      <th className="text-right py-2.5 px-2 font-semibold">{t(lang, 'Safe Complaints', 'Plaintes sûres')}</th>
                      <th className="text-right py-2.5 px-3 font-semibold">{t(lang, 'Promotion Access', 'Accès promotion')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d3e1ed]">
                    {[...racializedSubgroups]
                      .sort((a, b) => (b.q65Discrimination ?? 0) - (a.q65Discrimination ?? 0))
                      .map((r) => {
                        const isRef = r.groupEn === 'White' || r.groupEn === 'All racialized';
                        return (
                          <tr key={r.groupEn} className={isRef ? 'bg-[#f1f6f9]' : ''}>
                            <td className={`py-2 px-3 ${isRef ? 'font-bold text-[#173044]' : 'font-medium text-[#173044]'}`}>
                              {r.groupEn}
                            </td>
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                                  <div
                                    className="h-full rounded-xs"
                                    style={{
                                      width: `${Math.min(100, ((r.q65Discrimination ?? 0) / 22) * 100)}%`,
                                      backgroundColor: (r.q65Discrimination ?? 0) >= 12 ? '#B23844' : '#2D6099',
                                    }}
                                  />
                                </div>
                                <span className="font-mono font-bold tabular-nums w-9 text-right">
                                  {r.q65Discrimination ?? '—'}%
                                </span>
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-[#173044]">
                              {r.q58Harassment ?? '—'}%
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-[#173044]">
                              {r.q42RecourseSafe ?? '—'}%
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-[#173044]">
                              {r.q45Promotion ?? '—'}%
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {subgroupTab === 'pride' && (
            <>
              <p className="text-xs text-[#173044] bg-[#eaf3fb]/65 border border-[#d3e1ed] rounded-md px-3 py-2.5 leading-relaxed">
                <strong className="text-[#173044]">{t(lang, 'Plain-language conclusion: ', 'Conclusion simple : ')}</strong>
                {t(
                  lang,
                  'Harassment and discrimination hit gender-diverse and Indigenous 2SLGBTQIA+ staff hardest—26% of Two-Spirit and Another Gender employees and 22% of Transgender employees report harassment, more than double the 11% rate for non-2SLGBTQIA+ colleagues.',
                  'Le harcèlement touche particulièrement les personnes bispirituelles (26 %), d’un autre genre (26 %) et transgenres (22 %), soit plus du double du taux des employés non 2ELGBTQIA+ (11 %).'
                )}
              </p>
              <div className="space-y-2">
                {[...prideIdentities]
                  .sort((a, b) => (b.q58Harassment ?? 0) - (a.q58Harassment ?? 0))
                  .map((p) => {
                    const isBase = p.groupEn === 'Not 2SLGBTQIA+';
                    return (
                      <div key={p.groupEn} className={`grid grid-cols-12 items-center gap-2 text-xs py-0.5 ${isBase ? 'pt-2 border-t border-[#d3e1ed] font-semibold' : ''}`}>
                        <div className="col-span-4 sm:col-span-3 truncate text-[#173044] font-medium">
                          {p.groupEn}
                        </div>
                        <div className="col-span-6 sm:col-span-7 grid grid-cols-2 gap-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-[#486174] w-14 shrink-0">{t(lang, 'Harassment', 'Harc.')}</span>
                            <div className="flex-1 h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                              <div
                                className="h-full rounded-xs"
                                style={{
                                  width: `${Math.min(100, ((p.q58Harassment ?? 0) / 30) * 100)}%`,
                                  backgroundColor: isBase ? '#486174' : '#B23844',
                                }}
                              />
                            </div>
                            <span className="font-mono font-bold tabular-nums w-8 text-right">
                              {p.q58Harassment ?? '—'}%
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-[#486174] w-14 shrink-0">{t(lang, 'Discrim.', 'Discr.')}</span>
                            <div className="flex-1 h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                              <div
                                className="h-full rounded-xs"
                                style={{
                                  width: `${Math.min(100, ((p.q65Discrimination ?? 0) / 30) * 100)}%`,
                                  backgroundColor: isBase ? '#7a91a3' : '#2D6099',
                                }}
                              />
                            </div>
                            <span className="font-mono font-bold tabular-nums w-8 text-right">
                              {p.q65Discrimination ?? '—'}%
                            </span>
                          </div>
                        </div>
                        <div className="col-span-2 text-right font-mono text-[11px] text-[#486174] tabular-nums whitespace-nowrap">
                          {p.q42RecourseSafe != null
                            ? `${p.q42RecourseSafe}% ${t(lang, 'safe', 'sûr')}`
                            : '—'}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </>
          )}

          {subgroupTab === 'indigenous' && (
            <>
              <p className="text-xs text-[#173044] bg-[#eaf3fb]/65 border border-[#d3e1ed] rounded-md px-3 py-2.5 leading-relaxed">
                <strong className="text-[#173044]">{t(lang, 'Plain-language conclusion: ', 'Conclusion simple : ')}</strong>
                {t(
                  lang,
                  'Indigenous workforce representation is heavily concentrated in a few mission-specific departments, while Inuit employees remain below 0.3% in the vast majority of federal organizations.',
                  'La représentation autochtone est concentrée dans quelques ministères, tandis que les employés inuits demeurent sous 0,3 % dans la majorité des organisations.'
                )}
              </p>
              <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-[#d3e1ed] rounded-md">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 bg-[#eaf3fb] border-b border-[#d3e1ed] text-[#173044]">
                    <tr>
                      <th className="text-left py-2.5 px-3 font-semibold">{t(lang, 'Federal Organization', 'Organisation fédérale')}</th>
                      <th className="text-right py-2.5 px-3 font-semibold">{t(lang, 'First Nations', 'Premières Nations')}</th>
                      <th className="text-right py-2.5 px-3 font-semibold">{t(lang, 'Métis', 'Métis')}</th>
                      <th className="text-right py-2.5 px-3 font-semibold">{t(lang, 'Inuit', 'Inuits')}</th>
                      <th className="text-right py-2.5 px-3 font-semibold">{t(lang, 'Total Indigenous', 'Total Autochtones')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d3e1ed] font-mono tabular-nums">
                    {indigenousDeptRows.map((d) => (
                      <tr
                        key={d.id}
                        onClick={() => onOpenDepartment(d.id)}
                        className="hover:bg-[#f1f6f9] cursor-pointer"
                      >
                        <td className="py-2 px-3 font-sans font-medium text-[#173044]">
                          {lang === 'fr' ? d.nameFr : d.name}
                        </td>
                        <td className="py-2 px-3 text-right text-[#173044]">
                          {d.indSubgroups2025?.firstNationsPct != null ? `${d.indSubgroups2025.firstNationsPct}%` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right text-[#173044]">
                          {d.indSubgroups2025?.metisPct != null ? `${d.indSubgroups2025.metisPct}%` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right text-[#173044]">
                          {d.indSubgroups2025?.inuitPct != null ? `${d.indSubgroups2025.inuitPct}%` : '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-[#2D6099]">
                          {d.indSubgroups2025?.totalPct != null ? `${d.indSubgroups2025.totalPct}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {subgroupTab === 'dta_fol' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Workplace Accommodations */}
              <div className="border border-[#d3e1ed] rounded-md p-4 space-y-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#173044]">
                    {t(lang, 'Workplace Accommodations: Equal Requests, Unequal Satisfaction', 'Mesures d’adaptation : demandes égales, satisfaction inégale')}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#486174]">
                    {t(
                      lang,
                      'All communities request accommodations at roughly 18–19%, yet satisfaction with how the request was handled drops 19 percentage points for Black employees.',
                      'Tous les groupes demandent des adaptations (~18–19 %), mais la satisfaction chute de 19 points chez les employés noirs.'
                    )}
                  </p>
                </div>
                <div className="space-y-2.5">
                  {dtaSummary.map((row) => (
                    <div key={row.groupEn} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[#173044]">
                          {lang === 'fr' ? row.groupFr : row.groupEn}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#486174]">
                          {t(lang, 'Satisfied', 'Satisfaits')}:{' '}
                          <strong className={(row.satisfiedQ85 ?? 100) <= 52 ? 'text-[#9c3442]' : 'text-[#0a5795]'}>
                            {row.satisfiedQ85}%
                          </strong>{' '}
                          · {t(lang, 'Requested', 'Demandé')}: {row.requestedQ84}%
                        </span>
                      </div>
                      <div className="h-2 bg-[#eaf3fb] rounded-xs overflow-hidden">
                        <div
                          className="h-full rounded-xs"
                          style={{
                            width: `${row.satisfiedQ85 ?? 0}%`,
                            backgroundColor: (row.satisfiedQ85 ?? 100) <= 52 ? '#B23844' : '#2D6099',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Official Languages */}
              <div className="border border-[#d3e1ed] rounded-md p-4 space-y-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#173044]">
                    {t(lang, 'Official Languages by Region (English vs. French)', 'Langues officielles selon la région (français c. anglais)')}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#486174]">
                    {t(
                      lang,
                      'Comparing Workplace Discrimination, Fair Promotion Access, and Feeling Valued at Work across Canadian language regions.',
                      'Comparaison de la discrimination, de l’accès aux promotions et du sentiment de valorisation selon la région linguistique.'
                    )}
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#d3e1ed] text-[#173044]">
                        <th className="text-left py-1.5 font-semibold">{t(lang, 'Language & Region', 'Langue et région')}</th>
                        <th className="text-right py-1.5 px-2 font-semibold">{t(lang, 'Discrim.', 'Discr.')}</th>
                        <th className="text-right py-1.5 px-2 font-semibold">{t(lang, 'Promotions', 'Promotions')}</th>
                        <th className="text-right py-1.5 pl-2 font-semibold">{t(lang, 'Valued', 'Valorisé')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d3e1ed] font-mono tabular-nums">
                      {folFederal.map((f) => (
                        <tr key={f.regionEn}>
                          <td className="py-2 pr-2 font-sans text-[#173044] font-medium">
                            {lang === 'fr' ? f.regionFr : f.regionEn}
                          </td>
                          <td className="py-2 px-2 text-right text-[#173044]">{f.metrics.Q65 ?? '—'}%</td>
                          <td className="py-2 px-2 text-right text-[#173044]">{f.metrics.Q45 ?? '—'}%</td>
                          <td className="py-2 pl-2 text-right text-[#173044]">{f.metrics.Q12 ?? '—'}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Departmental Identity Group Cross-Reference Table */}
      <section className="gc-card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#d3e1ed] space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#173044]">
                {t(
                  lang,
                  'Identity Group × Federal Organization Barrier Table',
                  'Tableau croisé : groupes d’identité × organisations fédérales'
                )}
              </h2>
              <p className="mt-0.5 text-xs text-[#486174]">
                {effectiveMode === 'gap'
                  ? t(
                      lang,
                      'Numbers show how many percentage points worse (or better) each group fares compared to coworkers in the same organization. Darker crimson means a steeper barrier. Click any organization row for its full profile.',
                      'Les chiffres indiquent l’écart en points de pourcentage par rapport aux collègues du même ministère. Le cramoisi foncé indique un obstacle plus prononcé.'
                    )
                  : t(
                      lang,
                      'Numbers show published percentages from the 2024 Federal Employee Survey or 2025 Federal Hiring Survey. Click any organization row to open its full profile.',
                      'Pourcentages publiés des sondages fédéraux 2024–2025. Cliquez sur une organisation pour ouvrir son dossier.'
                    )}
              </p>
            </div>

            {lens !== 'wfa_gap' && (
              <div
                role="group"
                aria-label={t(lang, 'Display mode', 'Mode d’affichage')}
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#eaf3fb] rounded-md self-start sm:shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setMode('gap')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                    mode === 'gap' ? 'bg-white text-[#173044] shadow-xs' : 'text-[#486174]'
                  }`}
                >
                  {t(lang, 'Gap vs. Coworkers (pts)', 'Écart collègues (pts)')}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('raw')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                    mode === 'raw' ? 'bg-white text-[#173044] shadow-xs' : 'text-[#486174]'
                  }`}
                >
                  {t(lang, 'Published %', '% publié')}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {LENS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLens(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  lens === opt.id
                    ? 'bg-[#2D6099] text-white border-[#2D6099]'
                    : 'bg-white text-[#173044] border-[#b9cad8] hover:border-[#2D6099]'
                }`}
              >
                {lang === 'fr' ? opt.fr : opt.en}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          {sortedRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#486174]">
              {t(lang, 'No organizations match the active filters.', 'Aucune organisation ne correspond aux filtres actifs.')}
            </div>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#eaf3fb]/70 border-b border-[#d3e1ed] text-[#173044]">
                  <th className="text-left py-2.5 px-4 font-semibold min-w-[220px]">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="hover:text-[#2D6099] cursor-pointer whitespace-nowrap"
                    >
                      {t(lang, 'Department / Agency', 'Ministère / Organisme')}
                      {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="text-right py-2.5 px-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('allVal')}
                      className="hover:text-[#2D6099] cursor-pointer"
                    >
                      {t(lang, 'All Staff', 'Tous')}
                      {renderSortIcon('allVal')}
                    </button>
                  </th>
                  {GROUP_COLS.map((gc) => (
                    <th key={gc.key} className="text-right py-2.5 px-2 font-semibold whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort(gc.key)}
                        className="hover:text-[#2D6099] cursor-pointer"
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
                      className="hover:text-[#2D6099] cursor-pointer"
                    >
                      {t(lang, 'Steepest Gap', 'Écart max.')}
                      {renderSortIcon('worstGap')}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d3e1ed]">
                {sortedRows.map((row) => (
                  <tr
                    key={row.deptId}
                    onClick={() => onOpenDepartment(row.deptId)}
                    className="hover:bg-[#f1f6f9] transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-[#173044] leading-snug">
                        {lang === 'fr' ? row.nameFr : row.name}
                      </div>
                      <div className="text-[11px] text-[#486174]">
                        {row.sector}
                        {row.employees ? ` · ${row.employees.toLocaleString()} ${t(lang, 'employees', 'employés')}` : ''}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#173044] whitespace-nowrap">
                      {row.allVal !== null
                        ? `${row.allVal > 0 && lens === 'wfa_gap' ? '+' : ''}${row.allVal}${lensMeta.unit === 'pts' ? ' pts' : '%'}`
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
                            className="inline-block min-w-[56px] px-1.5 py-1 rounded-xs text-right font-semibold whitespace-nowrap"
                            style={{ backgroundColor: bg, color: fg }}
                          >
                            {val !== null
                              ? `${effectiveMode === 'gap' && val > 0 ? '+' : ''}${val}${
                                  effectiveMode === 'gap' ? ' pts' : '%'
                                }`
                              : '—'}
                          </span>
                        </td>
                      );
                    })}

                    <td className="py-2.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {row.worstGap !== null && row.worstGroup ? (
                        <div className="flex flex-col items-end">
                          <span className="font-bold text-[#9c3442]">
                            {row.worstGap > 0 ? '+' : ''}
                            {row.worstGap} pts
                          </span>
                          <span className="text-[10px] font-sans text-[#486174]">
                            {GROUP_COLS.find((g) => g.key === row.worstGroup)?.[lang]}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#486174]">—</span>
                      )}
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
