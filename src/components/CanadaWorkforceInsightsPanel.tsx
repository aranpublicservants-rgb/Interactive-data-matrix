import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Language } from '../types/equity';
import { t } from '../utils/i18n';
import {
  buildCsvFromRows,
  GcEquityCompletePartition,
  triggerCsvDownload,
} from '../utils/partitionLoader';

interface CanadaWorkforceInsightsPanelProps {
  data: GcEquityCompletePartition;
  lang: Language;
}

type InsightTopic = 'regions' | 'orgSize' | 'ageSecurity' | 'communities' | 'executives';
type CommunityKey =
  | 'racializedSubgroups'
  | 'indigenousSubgroups'
  | 'disabilityTypes'
  | 'sexualOrientation'
  | 'genderIdentity';

export function CanadaWorkforceInsightsPanel({ data, lang }: CanadaWorkforceInsightsPanelProps) {
  const [topic, setTopic] = useState<InsightTopic>('regions');
  const [communityTab, setCommunityTab] = useState<CommunityKey>('racializedSubgroups');
  const [ageSort, setAgeSort] = useState<'youngest' | 'oldest'>('youngest');

  const sortedAges = useMemo(() => {
    const arr = [...data.departmentAverageAges.departments];
    return ageSort === 'youngest'
      ? arr.sort((a, b) => a.avgAge - b.avgAge).slice(0, 14)
      : arr.sort((a, b) => b.avgAge - a.avgAge).slice(0, 14);
  }, [data.departmentAverageAges.departments, ageSort]);

  const communityRows = data.staffingByCommunity2025[communityTab] || [];

  const maxRegionEmp = Math.max(1, ...data.regionalWorkforce.regions.map((r) => r.employees));
  const latestGen = data.generationalTimeline[data.generationalTimeline.length - 1];
  const firstGen = data.generationalTimeline[0];
  const latestExec = data.executivePopulationTimeline[data.executivePopulationTimeline.length - 1];
  const firstExec = data.executivePopulationTimeline[0];

  return (
    <section className="space-y-5" data-testid="canada-workforce-insights">
      <div className="gc-card p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[#173044]">
            {t(
              lang,
              'Everyday Questions Across Canada’s Federal Public Service',
              'Questions courantes sur la fonction publique fédérale au Canada'
            )}
          </h2>
          <p className="text-xs sm:text-sm text-[#486174]">
            {t(
              lang,
              'Explore where federal jobs and bilingual roles are located, whether smaller departments feel safer, how age and temporary jobs compare, and how hiring barriers differ across communities.',
              'Explorez la répartition régionale et bilingue des emplois, le climat selon la taille du ministère, l’âge et les postes temporaires, et les obstacles à l’embauche selon la communauté.'
            )}
          </p>
        </div>

        {/* Clean Plain-Language Topic Switcher (Visible Upfront, Zero Accordions) */}
        <div role="tablist" className="flex flex-wrap gap-2 pt-1">
          {(
            [
              {
                id: 'regions',
                en: 'Where jobs & bilingual roles are',
                fr: 'Régions et postes bilingues',
              },
              {
                id: 'orgSize',
                en: 'Small vs. huge departments',
                fr: 'Petits c. grands ministères',
              },
              {
                id: 'ageSecurity',
                en: 'Age, youth & temporary jobs',
                fr: 'Âge, jeunes et postes temporaires',
              },
              {
                id: 'communities',
                en: 'Hiring barriers by community',
                fr: 'Obstacles à l’embauche par communauté',
              },
              {
                id: 'executives',
                en: 'Executive ranks (2010–2026)',
                fr: 'Cadres supérieurs (2010–2026)',
              },
            ] as Array<{ id: InsightTopic; en: string; fr: string }>
          ).map((item) => {
            const active = topic === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTopic(item.id)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md border cursor-pointer whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#2D6099] text-white border-[#083c6b]'
                    : 'bg-[#f7fafd] text-[#173044] border-[#b9cad8] hover:border-[#2D6099] hover:bg-[#eaf3fb]'
                }`}
              >
                {lang === 'fr' ? item.fr : item.en}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. REGIONS & BILINGUAL POSITIONS */}
      {topic === 'regions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="gc-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#173044]">
                  {t(
                    lang,
                    `Where Federal Employees Work Across Canada (${data.regionalWorkforce.year})`,
                    `Où travaillent les fonctionnaires fédéraux au Canada (${data.regionalWorkforce.year})`
                  )}
                </h3>
                <p className="text-xs text-[#486174] mt-0.5">
                  {t(
                    lang,
                    `${data.regionalWorkforce.totalEmployees.toLocaleString('en-CA')} employees across provinces, territories, and the National Capital Region.`,
                    `${data.regionalWorkforce.totalEmployees.toLocaleString('fr-CA')} employés dans les provinces, territoires et la région de la capitale nationale.`
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  triggerCsvDownload(
                    'gc-equity-federal-workforce-by-region.csv',
                    buildCsvFromRows(
                      ['Region', 'Employees', 'Share_Pct'],
                      data.regionalWorkforce.regions.map((r) => [
                        lang === 'fr' ? r.regionFr : r.regionEn,
                        r.employees,
                        r.sharePct,
                      ])
                    )
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-md cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>

            <div className="space-y-2.5 tabular-nums">
              {data.regionalWorkforce.regions.map((r) => (
                <div key={r.regionEn} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#173044]">
                      {lang === 'fr' ? r.regionFr : r.regionEn}
                    </span>
                    <span className="text-[#2d4d65] font-semibold">
                      {r.employees.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')} ({r.sharePct}%)
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#eaf3fb] rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-[#2D6099] rounded-sm"
                      style={{ width: `${Math.max(1.5, (r.employees / maxRegionEmp) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="gc-card p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Share of Positions Requiring Bilingualism (2025)',
                  'Part des postes exigeant le bilinguisme (2025)'
                )}
              </h3>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'Compares bilingual position requirements across employee groups and regions.',
                  'Compare les exigences de bilinguisme selon les groupes d’employés et les régions.'
                )}
              </p>
            </div>

            <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-[#083c6b]">
                {t(lang, 'By Employee Group', 'Selon le groupe d’employés')}
              </div>
              {data.bilingualByGroup.map((g) => {
                const isBelow = (g.bilingualPct ?? 0) < 40;
                return (
                  <div key={g.groupEn} className="space-y-1 tabular-nums">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#173044]">
                        {lang === 'fr' ? g.groupFr : g.groupEn}
                      </span>
                      <span className={`font-bold ${isBelow ? 'text-[#9c3442]' : 'text-[#083c6b]'}`}>
                        {g.bilingualPct ?? '—'}% {t(lang, 'bilingual', 'bilingues')}
                      </span>
                    </div>
                    <div className="h-2 bg-white border border-[#d3e1ed] rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${isBelow ? 'bg-[#B23844]' : 'bg-[#2D6099]'}`}
                        style={{ width: `${Math.min(100, g.bilingualPct ?? 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="max-h-72 overflow-y-auto border border-[#d3e1ed] rounded-lg p-3 space-y-2 bg-white tabular-nums">
              <div className="text-xs font-bold text-[#083c6b]">
                {t(lang, 'By Province or Region', 'Selon la province ou la région')}
              </div>
              {data.bilingualByRegion.map((r) => (
                <div key={r.regionEn} className="space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#173044] truncate">
                      {lang === 'fr' ? r.regionFr : r.regionEn}
                    </span>
                    <span className="shrink-0">
                      <strong className="text-[#083c6b]">
                        {r.bilingualPct !== null ? `${r.bilingualPct}%` : '—'}
                      </strong>
                      <span className="text-[11px] text-[#486174]">
                        {' '}
                        · {r.totalPositions?.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA') ?? '—'}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 bg-[#f1f6f9] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2D6099] rounded-full"
                      style={{ width: `${Math.min(100, Math.max(2, r.bilingualPct ?? 0))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-[#173044] bg-[#eaf3fb] rounded-md p-3 leading-relaxed">
              <strong>{t(lang, 'Bottom line: ', 'À retenir : ')}</strong>
              {t(
                lang,
                '42.6% of core federal jobs require bilingualism overall, but only 36.6% of positions held by Racialized staff and 33.8% held by Indigenous staff are bilingual — a key factor affecting access to senior management.',
                '42,6 % des postes fédéraux exigent le bilinguisme dans l’ensemble, contre 36,6 % chez les employés racisés et 33,8 % chez les employés autochtones — un facteur clé pour l’accès aux postes de direction.'
              )}
            </p>
          </div>
        </div>
      )}

      {/* 2. SMALL VS HUGE DEPARTMENTS */}
      {topic === 'orgSize' && (
        <div className="gc-card p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#173044]">
              {t(
                lang,
                'Do Smaller Federal Organizations Feel Safer Than Huge Departments? (2024)',
                'Les petits organismes fédéraux offrent-ils un climat plus sûr que les grands ministères ? (2024)'
              )}
            </h3>
            <p className="text-xs text-[#486174] mt-0.5">
              {t(
                lang,
                'Compares discrimination, harassment, and feeling safe speaking about racism across six organization sizes.',
                'Compare la discrimination, le harcèlement et la sécurité pour parler de racisme selon six tailles d’organisation.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#486174]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2.5 rounded-xs bg-[#B23844] inline-block" aria-hidden="true" />
              <span>{t(lang, 'Experienced Discrimination', 'A vécu de la discrimination')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2.5 rounded-xs bg-[#c96872] inline-block" aria-hidden="true" />
              <span>{t(lang, 'Experienced Harassment', 'A vécu du harcèlement')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2.5 rounded-xs bg-[#2D6099] inline-block" aria-hidden="true" />
              <span>{t(lang, 'Safe Speaking About Racism', 'À l’aise de parler de racisme')}</span>
            </span>
          </div>

          <div className="space-y-3 tabular-nums" data-testid="org-size-visual-chart">
            {data.orgSizeClimate.map((row) => (
              <div
                key={row.sizeEn}
                className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-bold text-[#173044]">
                    {lang === 'fr' ? row.sizeFr : row.sizeEn}
                  </span>
                  <span className="text-xs text-[#486174]">
                    {row.responses?.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA') ?? '—'}{' '}
                    {t(lang, 'survey responses', 'répondants')}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[
                    {
                      label: t(lang, 'Discrimination', 'Discrimination'),
                      val: row.discriminationPct,
                      max: 25,
                      color: '#B23844',
                      textCls: 'text-[#9c3442]',
                    },
                    {
                      label: t(lang, 'Harassment', 'Harcèlement'),
                      val: row.harassmentPct,
                      max: 25,
                      color: '#c96872',
                      textCls: 'text-[#9c3442]',
                    },
                    {
                      label: t(lang, 'Safe speaking about racism', 'Parler de racisme'),
                      val: row.safeSpeakRacismPct,
                      max: 100,
                      color: '#2D6099',
                      textCls: 'text-[#083c6b]',
                    },
                  ].map((m) => (
                    <div key={m.label} className="space-y-1">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="text-[#486174]">{m.label}</span>
                        <strong className={m.textCls}>
                          {m.val !== null ? `${m.val}%` : '—'}
                        </strong>
                      </div>
                      <div className="h-2.5 bg-white border border-[#d3e1ed] rounded-full overflow-hidden">
                        {m.val !== null && (
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(4, (m.val / m.max) * 100))}%`,
                              backgroundColor: m.color,
                            }}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#173044] bg-[#eaf3fb] rounded-md p-3 leading-relaxed">
            <strong>{t(lang, 'Bottom line: ', 'À retenir : ')}</strong>
            {t(
              lang,
              'Smaller federal organizations report notably lower discrimination (6% in organizations under 500 staff) and higher psychological safety speaking about racism (78–79%) compared with the largest 10,000+ departments.',
              'Les petits organismes fédéraux (moins de 500 employés) enregistrent moins de discrimination (6 %) et un meilleur sentiment de sécurité pour parler de racisme (78–79 %) que les très grands ministères.'
            )}
          </p>
        </div>
      )}

      {/* 3. AGE, YOUTH & TEMPORARY JOBS */}
      {topic === 'ageSecurity' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="gc-card p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Temporary (Term) Jobs by Age Band (2024)',
                  'Part des postes temporaires (durée déterminée) par tranche d’âge (2024)'
                )}
              </h3>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'Shows what percentage of each age group works in a temporary Term role instead of a permanent job — plus the share of Racialized staff in Term vs. Permanent jobs.',
                  'Montre la part de chaque groupe d’âge dans un poste temporaire plutôt que permanent, ainsi que la part des employés racisés.'
                )}
              </p>
            </div>

            <div className="space-y-2.5 tabular-nums">
              {data.ageTenure2024.map((b) => {
                const termPct = b.termShareAllPct ?? 0;
                return (
                  <div key={b.bandEn} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#173044]">
                        {lang === 'fr' ? b.bandFr : b.bandEn}
                      </span>
                      <span className={termPct >= 20 ? 'font-bold text-[#9c3442]' : 'text-[#2d4d65]'}>
                        {termPct}% {t(lang, 'temporary', 'temporaires')}
                        {b.termRacializedPct !== null
                          ? ` · ${b.termRacializedPct}% ${t(lang, 'racialized in term', 'racisés (dét.)')}`
                          : ''}
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#eaf3fb] rounded-sm overflow-hidden">
                      <div
                        className={termPct >= 20 ? 'h-full bg-[#B23844]' : 'h-full bg-[#2D6099]'}
                        style={{ width: `${Math.min(100, termPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {firstGen && latestGen && (
              <p className="text-xs text-[#173044] bg-[#eaf3fb] rounded-md p-3 leading-relaxed">
                <strong>{t(lang, '16-year trend: ', 'Tendance sur 16 ans : ')}</strong>
                {t(
                  lang,
                  `Employees under age 35 represent ${latestGen.under35Pct}% of the federal public service in ${latestGen.year} (${latestGen.under35Count.toLocaleString('en-CA')} staff), compared with ${firstGen.under35Pct}% in ${firstGen.year}.`,
                  `Les employés de moins de 35 ans représentent ${latestGen.under35Pct} % de la fonction publique en ${latestGen.year} (${latestGen.under35Count.toLocaleString('fr-CA')} personnes), contre ${firstGen.under35Pct} % en ${firstGen.year}.`
                )}
              </p>
            )}
          </div>

          <div className="gc-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#173044]">
                  {t(
                    lang,
                    `Average Employee Age Across ${data.departmentAverageAges.count} Departments (${data.departmentAverageAges.year})`,
                    `Âge moyen des employés dans ${data.departmentAverageAges.count} ministères (${data.departmentAverageAges.year})`
                  )}
                </h3>
                <p className="text-xs text-[#486174]">
                  {t(lang, 'Compare the youngest and oldest federal workforces.', 'Comparez les organismes les plus jeunes et les plus expérimentés.')}
                </p>
              </div>
              <div className="inline-flex border border-[#b9cad8] rounded-md overflow-hidden text-xs">
                <button
                  type="button"
                  onClick={() => setAgeSort('youngest')}
                  className={`px-3 py-1.5 font-semibold cursor-pointer ${
                    ageSort === 'youngest' ? 'bg-[#2D6099] text-white' : 'bg-white text-[#173044]'
                  }`}
                >
                  {t(lang, 'Youngest', 'Plus jeunes')}
                </button>
                <button
                  type="button"
                  onClick={() => setAgeSort('oldest')}
                  className={`px-3 py-1.5 font-semibold cursor-pointer ${
                    ageSort === 'oldest' ? 'bg-[#2D6099] text-white' : 'bg-white text-[#173044]'
                  }`}
                >
                  {t(lang, 'Oldest', 'Plus âgés')}
                </button>
              </div>
            </div>

            <div className="space-y-2 tabular-nums">
              {sortedAges.map((d) => {
                const barPct = Math.min(100, Math.max(8, ((d.avgAge - 34) / 22) * 100));
                return (
                  <div key={d.orgEn} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#173044] truncate">
                        {lang === 'fr' ? d.orgFr : d.orgEn}
                      </span>
                      <span className="font-bold text-[#083c6b] shrink-0">
                        {d.avgAge} {t(lang, 'yrs', 'ans')}
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#eaf3fb] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${barPct}%`,
                          backgroundColor: ageSort === 'youngest' ? '#2D6099' : '#083c6b',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. HIRING BARRIERS BY COMMUNITY (2025 STAFFING SURVEY) */}
      {topic === 'communities' && (
        <div className="gc-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Hiring Bias & Fairness Across Communities (2025 Federal Staffing Survey)',
                  'Préjugés et équité en dotation par communauté (Sondage sur la dotation 2025)'
                )}
              </h3>
              <p className="text-xs text-[#486174] mt-0.5">
                {t(
                  lang,
                  'Look beyond broad headlines to see how specific racialized communities, Indigenous groups, disability types, sexual orientations, and gender identities experience federal hiring.',
                  'Allez au-delà des grandes moyennes pour voir l’expérience de dotation de chaque communauté précise.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'racializedSubgroups', en: 'Racialized communities (11)', fr: 'Communautés racisées (11)' },
                { id: 'indigenousSubgroups', en: 'Indigenous groups (5)', fr: 'Groupes autochtones (5)' },
                { id: 'disabilityTypes', en: 'Disability types (17)', fr: 'Types de handicaps (17)' },
                { id: 'sexualOrientation', en: 'Sexual orientation (8)', fr: 'Orientation sexuelle (8)' },
                { id: 'genderIdentity', en: 'Gender identity (8)', fr: 'Identité de genre (8)' },
              ] as Array<{ id: CommunityKey; en: string; fr: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCommunityTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                  communityTab === tab.id
                    ? 'bg-[#083c6b] text-white border-[#083c6b]'
                    : 'bg-white text-[#173044] border-[#b9cad8] hover:border-[#2D6099]'
                }`}
              >
                {lang === 'fr' ? tab.fr : tab.en}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 tabular-nums" data-testid="community-barriers-visual">
            {communityRows.map((row) => {
              const bias = row.experiencedBiasPct;
              const biasW = bias !== null ? Math.min(100, Math.max(3, (bias / 45) * 100)) : 0;
              return (
                <div
                  key={row.groupEn}
                  className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3 grid grid-cols-1 lg:grid-cols-[minmax(190px,1.2fr)_1.4fr_1fr] items-center gap-3"
                >
                  <div className="font-semibold text-xs sm:text-sm text-[#173044]">
                    {lang === 'fr' ? row.groupFr : row.groupEn}
                  </div>

                  {/* Primary visual bar: Experienced Hiring Bias */}
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-[#486174]">
                        {t(lang, 'Experienced hiring bias', 'A vécu des préjugés')}
                      </span>
                      <strong className="text-[#9c3442]">
                        {bias !== null ? `${bias}%` : t(lang, 'Not published', 'Non publié')}
                      </strong>
                    </div>
                    <div className="h-3 bg-white border border-[#d3e1ed] rounded-full overflow-hidden">
                      {bias !== null && (
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${biasW}%`,
                            backgroundColor: bias >= 20 ? '#B23844' : '#2D6099',
                          }}
                        />
                      )}
                    </div>
                  </div>

                  {/* Three compact fairness readouts */}
                  <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="bg-white border border-[#d3e1ed] rounded px-1.5 py-1">
                      <div className="text-[10px] text-[#486174] truncate">
                        {t(lang, 'Reduces bias', 'Réduit biais')}
                      </div>
                      <div className="font-bold text-[#173044]">
                        {row.processesReduceBiasPct !== null ? `${row.processesReduceBiasPct}%` : '—'}
                      </div>
                    </div>
                    <div className="bg-white border border-[#d3e1ed] rounded px-1.5 py-1">
                      <div className="text-[10px] text-[#486174] truncate">
                        {t(lang, 'Fair merit', 'Mérite')}
                      </div>
                      <div className="font-bold text-[#083c6b]">
                        {row.fairMeritPct !== null ? `${row.fairMeritPct}%` : '—'}
                      </div>
                    </div>
                    <div className="bg-white border border-[#d3e1ed] rounded px-1.5 py-1">
                      <div className="text-[10px] text-[#486174] truncate">
                        {t(lang, 'Transparent', 'Transparent')}
                      </div>
                      <div className="font-bold text-[#2d4d65]">
                        {row.transparentPct !== null ? `${row.transparentPct}%` : '—'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. EXECUTIVE POPULATION TIMELINE (2010–2026) & EX-01..EX-05 DIVERSITY LADDER */}
      {topic === 'executives' && (
        <div className="gc-card p-5 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#173044]">
              {t(
                lang,
                'Federal Executive Ranks Over Time (EX-01 to EX-05, 2010–2026)',
                'Évolution des postes de cadres supérieurs (EX-01 à EX-05, 2010–2026)'
              )}
            </h3>
            <p className="text-xs text-[#486174] mt-0.5">
              {t(
                lang,
                'Tracks how senior executive positions grew across every tier and how representation compares from EX-01 to EX-05.',
                'Suit la croissance des postes de haute direction à chaque échelon et la représentation de EX-01 à EX-05.'
              )}
            </p>
          </div>

          {firstExec && latestExec && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3">
                <div className="text-xs text-[#486174]">{t(lang, `Total Executives (${latestExec.year})`, `Total cadres (${latestExec.year})`)}</div>
                <div className="text-xl font-bold text-[#083c6b] mt-0.5">{latestExec.total.toLocaleString()}</div>
              </div>
              <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3">
                <div className="text-xs text-[#486174]">{t(lang, `Growth Since ${firstExec.year}`, `Croissance depuis ${firstExec.year}`)}</div>
                <div className="text-xl font-bold text-[#173044] mt-0.5">
                  +{(latestExec.total - firstExec.total).toLocaleString()}
                </div>
              </div>
              <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3">
                <div className="text-xs text-[#486174]">EX-01 ({latestExec.year})</div>
                <div className="text-xl font-bold text-[#2D6099] mt-0.5">{latestExec.ex01.toLocaleString()}</div>
              </div>
              <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3">
                <div className="text-xs text-[#486174]">EX-04 &amp; EX-05 ({latestExec.year})</div>
                <div className="text-xl font-bold text-[#9c3442] mt-0.5">
                  {(latestExec.ex04 + latestExec.ex05).toLocaleString()}
                </div>
              </div>
            </div>
          )}

          {/* Visual Stacked Horizontal Timeline Bars (2010–2026) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-4 space-y-2.5 tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#173044]">
                  {t(lang, 'Executive Count by Tier (2010–2026)', 'Nombre de cadres par niveau (2010–2026)')}
                </div>
                <div className="flex items-center gap-2 text-[10px] text-[#486174]">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2 rounded-xs bg-[#2D6099] inline-block" /> EX-01
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2 rounded-xs bg-[#5584b5] inline-block" /> EX-02/03
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2 rounded-xs bg-[#B23844] inline-block" /> EX-04/05
                  </span>
                </div>
              </div>
              {(() => {
                const maxTotal = Math.max(1, ...data.executivePopulationTimeline.map((r) => r.total));
                return [...data.executivePopulationTimeline].reverse().map((r) => {
                  const totalW = (r.total / maxTotal) * 100;
                  const ex1Pct = (r.ex01 / r.total) * 100;
                  const ex23Pct = ((r.ex02 + r.ex03) / r.total) * 100;
                  const ex45Pct = ((r.ex04 + r.ex05) / r.total) * 100;
                  return (
                    <div key={r.year} className="grid grid-cols-[44px_1fr_54px] items-center gap-2 text-xs">
                      <span className="font-bold text-[#173044]">{r.year}</span>
                      <div className="h-3 bg-white border border-[#d3e1ed] rounded-sm overflow-hidden">
                        <div className="h-full flex" style={{ width: `${totalW}%` }}>
                          <div style={{ width: `${ex1Pct}%`, backgroundColor: '#2D6099' }} />
                          <div style={{ width: `${ex23Pct}%`, backgroundColor: '#5584b5' }} />
                          <div style={{ width: `${ex45Pct}%`, backgroundColor: '#B23844' }} />
                        </div>
                      </div>
                      <span className="text-right font-bold text-[#083c6b]">{r.total.toLocaleString()}</span>
                    </div>
                  );
                });
              })()}
            </div>

            {/* 2025 EX-01..EX-05 Diversity Ladder Visual */}
            {data.executiveLevels2025 && (
              <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-4 space-y-3 tabular-nums">
                <div>
                  <div className="text-xs font-bold text-[#173044]">
                    {t(lang, 'Diversity by Executive Rank (March 2025)', 'Diversité selon le niveau de cadre (mars 2025)')}
                  </div>
                  <p className="text-[11px] text-[#486174]">
                    {t(
                      lang,
                      'Published share of Women, Racialized, Persons with disabilities, and Indigenous executives from EX-01 to EX-05.',
                      'Part publiée des femmes, personnes racisées, personnes en situation de handicap et Autochtones de EX-01 à EX-05.'
                    )}
                  </p>
                </div>
                <div className="space-y-3">
                  {data.executiveLevels2025.levels
                    .filter((l) => /^EX-0[1-5]$/i.test(l.level))
                    .map((lvl) => (
                      <div key={lvl.level} className="bg-white border border-[#d3e1ed] rounded-md p-2.5 space-y-1.5">
                        <div className="flex items-baseline justify-between text-xs">
                          <strong className="text-[#173044]">{lvl.level}</strong>
                          <span className="text-[11px] text-[#486174]">
                            {lvl.total?.toLocaleString()} {t(lang, 'executives', 'cadres')}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          {[
                            { lbl: t(lang, 'Women', 'Femmes'), pct: lvl.womenPct, col: '#2D6099' },
                            { lbl: t(lang, 'Racialized', 'Racisés'), pct: lvl.racializedPct, col: '#083c6b' },
                            { lbl: t(lang, 'Disabilities', 'Handicap'), pct: lvl.disabilityPct, col: '#5584b5' },
                            { lbl: t(lang, 'Indigenous', 'Autochtones'), pct: lvl.indigenousPct, col: '#B23844' },
                          ].map((g) => (
                            <div key={g.lbl} className="space-y-0.5">
                              <div className="flex justify-between">
                                <span className="text-[#486174]">{g.lbl}</span>
                                <strong className="text-[#173044]">{g.pct ?? '—'}%</strong>
                              </div>
                              <div className="h-1.5 bg-[#f1f6f9] rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, Math.max(4, (g.pct ?? 0) * 1.4))}%`,
                                    backgroundColor: g.col,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
