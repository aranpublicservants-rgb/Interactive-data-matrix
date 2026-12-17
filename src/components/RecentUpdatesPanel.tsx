import { useMemo, useState } from 'react';
import { Download, ShieldAlert } from 'lucide-react';
import { Language } from '../types/equity';
import { t } from '../utils/i18n';
import {
  buildCsvFromRows,
  RecentUpdates2026Partition,
  triggerCsvDownload,
} from '../utils/partitionLoader';

interface RecentUpdatesPanelProps {
  data: RecentUpdates2026Partition;
  mode: 'civilian' | 'military';
  lang: Language;
}

export function RecentUpdatesPanel({ data, mode, lang }: RecentUpdatesPanelProps) {
  const [selectedOrg, setSelectedOrg] = useState<string>('Public Service');
  const [cafComponent, setCafComponent] = useState<'regular' | 'reserve'>('regular');

  const careerRowsForOrg = useMemo(() => {
    const { questions, serviceBands, rows } = data.careerByService2024;
    return serviceBands.map((band) => {
      const q0 = rows.find(
        (r) =>
          r.orgEn === selectedOrg &&
          r.serviceBandEn === band.en &&
          r.questionEn === questions[0]?.en
      );
      const q1 = rows.find(
        (r) =>
          r.orgEn === selectedOrg &&
          r.serviceBandEn === band.en &&
          r.questionEn === questions[1]?.en
      );
      return {
        bandEn: band.en
          .replace(' in the federal public service', '')
          .replace('Less than 3 years', 'Under 3 years')
          .replace('More than 20 years', '20+ years'),
        bandFr: band.fr
          .replace(' à la fonction publique fédérale', '')
          .replace(' dans la fonction publique fédérale', '')
          .replace('Moins de trois ans', 'Moins de 3 ans')
          .replace('Plus de 20 ans', '20 ans et plus'),
        careerSupportPct: q0?.agreedPct ?? null,
        promotionPct: q1?.agreedPct ?? null,
        responses: q0?.responses ?? q1?.responses ?? null,
      };
    });
  }, [data.careerByService2024, selectedOrg]);

  if (mode === 'civilian') {
    const workRows = data.workArrangementDiscrimination2024.rows;
    const ageRows = data.ageExperiences2024.rows;

    return (
      <div className="space-y-5">
        {/* 1. Career Support & Promotion Fairness by Years of Service (71 organizations) */}
        <section className="gc-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#9c3442]">
                {t(lang, 'Newly integrated 2024 GC Equity dataset', 'Nouveau jeu de données Équité-GC 2024')}
              </div>
              <h2 className="text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Career Development Support & Perceived Promotion Fairness by Years of Service',
                  'Soutien au développement de carrière et promotions perçues selon les années de service'
                )}
              </h2>
              <p className="text-xs text-[#486174] max-w-3xl">
                {lang === 'fr' ? data.careerByService2024.noteFr : data.careerByService2024.noteEn}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                triggerCsvDownload(
                  'gc-equity-2024-career-by-service.csv',
                  buildCsvFromRows(
                    ['Question_EN', 'Organization_EN', 'Years_Of_Service', 'Agreed_Pct', 'Rounded_Responses'],
                    data.careerByService2024.rows.map((r) => [
                      r.questionEn,
                      r.orgEn,
                      r.serviceBandEn,
                      r.agreedPct,
                      r.responses,
                    ])
                  )
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Download CSV', 'Télécharger CSV')}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-[#f7fafd] border border-[#d3e1ed] rounded-lg px-3.5 py-2.5">
            <label htmlFor="ev-career-org" className="text-xs font-semibold text-[#173044]">
              {t(
                lang,
                `Select organization (${data.careerByService2024.organizations.length} published):`,
                `Choisir une organisation (${data.careerByService2024.organizations.length} publiées) :`
              )}
            </label>
            <select
              id="ev-career-org"
              value={selectedOrg}
              onChange={(e) => setSelectedOrg(e.target.value)}
              className="text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md px-2.5 py-1.5 max-w-full sm:max-w-[340px]"
            >
              {data.careerByService2024.organizations.map((org) => (
                <option key={org.en} value={org.en}>
                  {lang === 'fr' ? org.fr : org.en}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {careerRowsForOrg.map((row) => (
              <div
                key={row.bandEn}
                className="rounded-lg border border-[#d3e1ed] bg-[#fbfdff] p-3.5 space-y-2.5"
              >
                <div className="text-xs font-bold text-[#083c6b]">
                  {lang === 'fr' ? row.bandFr : row.bandEn}
                </div>

                <div className="space-y-2">
                  <div>
                    <div className="flex items-baseline justify-between text-[11px] mb-1">
                      <span className="text-[#486174]">
                        {t(lang, 'Career support', 'Soutien carrière')}
                      </span>
                      <strong className="text-[#083c6b] tabular-nums">
                        {row.careerSupportPct !== null
                          ? `${row.careerSupportPct}%`
                          : t(lang, 'Not published', 'Non publié')}
                      </strong>
                    </div>
                    <div className="h-2 rounded bg-[#e8f0f7] overflow-hidden">
                      <div
                        className="h-full bg-[#2D6099] rounded"
                        style={{ width: `${row.careerSupportPct ?? 0}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between text-[11px] mb-1">
                      <span className="text-[#486174]">
                        {t(lang, 'Promotion fairness', 'Promotions perçues')}
                      </span>
                      <strong className="text-[#9c3442] tabular-nums">
                        {row.promotionPct !== null
                          ? `${row.promotionPct}%`
                          : t(lang, 'Not published', 'Non publié')}
                      </strong>
                    </div>
                    <div className="h-2 rounded bg-[#e8f0f7] overflow-hidden">
                      <div
                        className="h-full bg-[#B23844] rounded"
                        style={{ width: `${row.promotionPct ?? 0}%` }}
                      />
                    </div>
                  </div>
                </div>

                {row.responses !== null && (
                  <div className="text-[10.5px] text-[#486174] tabular-nums pt-1 border-t border-[#e7eff6]">
                    {row.responses.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')}{' '}
                    {t(lang, 'responses', 'réponses')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 2. Work Arrangement & Age Discrimination Breakdowns */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="gc-card p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#173044]">
                  {t(
                    lang,
                    'Discrimination by Work Location & Shift Schedule (2024)',
                    'Discrimination selon le lieu de travail et les quarts (2024)'
                  )}
                </h3>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Shift workers (15%) and fully on-site staff (13%) report the highest rates.',
                    'Les travailleurs par quarts (15 %) et sur place (13 %) signalent les taux les plus élevés.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  triggerCsvDownload(
                    'gc-equity-2024-work-arrangement-discrimination.csv',
                    buildCsvFromRows(
                      ['Category_EN', 'Category_FR', 'Discrimination_Pct', 'Responses'],
                      workRows.map((r) => [r.categoryEn, r.categoryFr, r.discriminationPct, r.responses])
                    )
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {workRows.map((r) => {
                const pct = r.discriminationPct ?? 0;
                return (
                  <div key={r.categoryEn} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-[#173044]">
                        {lang === 'fr' ? r.categoryFr : r.categoryEn}
                      </span>
                      <span
                        className={`font-bold tabular-nums shrink-0 ${
                          pct >= 13 ? 'text-[#9c3442]' : 'text-[#083c6b]'
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded bg-[#edf3f8] overflow-hidden">
                      <div
                        className={`h-full rounded ${pct >= 13 ? 'bg-[#B23844]' : 'bg-[#2D6099]'}`}
                        style={{ width: `${Math.min(100, (pct / 20) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="gc-card p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#173044]">
                  {t(
                    lang,
                    'Harassment & Discrimination Across Age Groups (2024)',
                    'Harcèlement et discrimination selon le groupe d’âge (2024)'
                  )}
                </h3>
                <p className="text-xs text-[#486174]">
                  {t(
                    lang,
                    'Both measures double from ages 24 & under to ages 35–59.',
                    'Les deux taux doublent entre 24 ans et moins et 35 à 59 ans.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  triggerCsvDownload(
                    'gc-equity-2024-age-experiences.csv',
                    buildCsvFromRows(
                      ['Age_Group_EN', 'Age_Group_FR', 'Harassment_Pct', 'Discrimination_Pct', 'Responses'],
                      ageRows.map((r) => [
                        r.ageGroupEn,
                        r.ageGroupFr,
                        r.harassmentPct,
                        r.discriminationPct,
                        r.responses,
                      ])
                    )
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-[#d3e1ed] rounded-md">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#f7fafd] text-[#2d4d65] border-b border-[#b9cad8]">
                  <tr>
                    <th className="py-2 px-2.5 font-semibold">{t(lang, 'Age group', 'Groupe d’âge')}</th>
                    <th className="py-2 px-2.5 font-semibold text-right">
                      {t(lang, 'Harassment', 'Harcèlement')}
                    </th>
                    <th className="py-2 px-2.5 font-semibold text-right">
                      {t(lang, 'Discrimination', 'Discrimination')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e3edf5] tabular-nums">
                  {ageRows.map((r) => (
                    <tr key={r.order} className="hover:bg-[#f7fafd]">
                      <td className="py-1.5 px-2.5 font-medium text-[#173044]">
                        {lang === 'fr' ? r.ageGroupFr : r.ageGroupEn}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-bold text-[#9c3442]">
                        {r.harassmentPct !== null ? `${r.harassmentPct}%` : '—'}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-bold text-[#083c6b]">
                        {r.discriminationPct !== null ? `${r.discriminationPct}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // MILITARY MODE (Canadian Armed Forces — strictly separated from DND civilian!)
  const caf = data.cafMilitaryMetrics;
  const departureRows =
    cafComponent === 'regular'
      ? caf.regularForceDepartureByService
      : caf.primaryReserveDepartureByService;
  const milestoneYears = new Set(['0', '1', '3', '5', '10', '15', '20', '25', '30']);
  const milestoneRows = departureRows.filter((r) => milestoneYears.has(r.yearsOfServiceEn));

  return (
    <section className="gc-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#9c3442]">
            {t(lang, 'Newly integrated CAF Military datasets', 'Nouveaux jeux de données militaires FAC')}
          </div>
          <h2 className="text-base font-bold text-[#173044]">
            {t(
              lang,
              'Canadian Armed Forces: Departure Rates by Years of Service & Women’s Representation (Dec 2024)',
              'Forces armées canadiennes : taux de départ par années de service et représentation des femmes (déc. 2024)'
            )}
          </h2>
        </div>

        <button
          type="button"
          onClick={() =>
            triggerCsvDownload(
              `gc-equity-caf-${cafComponent}-departures-by-service.csv`,
              buildCsvFromRows(
                ['Years_Of_Service', 'Women_2019_20', 'Women_Avg_Departure_Pct', 'Men_2019_20', 'Men_Avg_Departure_Pct'],
                departureRows.map((r) => [
                  r.yearsOfServiceEn,
                  r.womenCount2019_20,
                  r.womenDeparturePct,
                  r.menCount2019_20,
                  r.menDeparturePct,
                ])
              )
            )
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t(lang, 'Download CSV', 'Télécharger CSV')}</span>
        </button>
      </div>

      <div className="rounded-lg border border-[#d9b8be] bg-[#fdf5f6] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#6f1e29]">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#9c3442]" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>{lang === 'fr' ? caf.employerRegimeFr : caf.employerRegimeEn}.</strong>{' '}
          {t(
            lang,
            'Departure rates are 5-year averages (2015/16 to 2019/20); member counts reflect 2019/20 strength only.',
            'Les taux de départ sont des moyennes sur 5 ans (2015-2016 à 2019-2020); les effectifs reflètent 2019-2020 uniquement.'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Departure Rates Table */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#173044]">
              {t(lang, 'Average Departure Rate at Key Service Milestones', 'Taux moyen de départ aux jalons clés')}
            </h3>
            <div className="inline-flex rounded-md border border-[#b9cad8] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setCafComponent('regular')}
                className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
                  cafComponent === 'regular'
                    ? 'bg-[#083c6b] text-white'
                    : 'text-[#2d4d65] hover:text-[#083c6b]'
                }`}
              >
                {t(lang, 'Regular Force', 'Force régulière')}
              </button>
              <button
                type="button"
                onClick={() => setCafComponent('reserve')}
                className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${
                  cafComponent === 'reserve'
                    ? 'bg-[#083c6b] text-white'
                    : 'text-[#2d4d65] hover:text-[#083c6b]'
                }`}
              >
                {t(lang, 'Primary Reserve', 'Première réserve')}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#d3e1ed] rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-[#f7fafd] text-[#2d4d65] border-b border-[#b9cad8]">
                <tr>
                  <th className="py-2 px-2.5 font-semibold">{t(lang, 'Years of service', 'Années de service')}</th>
                  <th className="py-2 px-2.5 font-semibold text-right">{t(lang, 'Women rate', 'Taux femmes')}</th>
                  <th className="py-2 px-2.5 font-semibold text-right">{t(lang, 'Men rate', 'Taux hommes')}</th>
                  <th className="py-2 px-2.5 font-semibold text-right">{t(lang, 'Gap (W − M)', 'Écart (F − H)')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e3edf5] tabular-nums">
                {milestoneRows.map((r) => {
                  const gap =
                    r.womenDeparturePct !== null && r.menDeparturePct !== null
                      ? +(r.womenDeparturePct - r.menDeparturePct).toFixed(1)
                      : null;
                  return (
                    <tr key={r.yearsOfServiceEn} className="hover:bg-[#f7fafd]">
                      <td className="py-1.5 px-2.5 font-semibold text-[#173044]">
                        {r.yearsOfServiceEn} {t(lang, 'yrs', 'ans')}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-bold text-[#9c3442]">
                        {r.womenDeparturePct !== null ? `${r.womenDeparturePct}%` : '—'}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-semibold text-[#2D6099]">
                        {r.menDeparturePct !== null ? `${r.menDeparturePct}%` : '—'}
                      </td>
                      <td
                        className={`py-1.5 px-2.5 text-right font-bold ${
                          gap !== null && gap >= 2 ? 'text-[#9c3442]' : 'text-[#486174]'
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
        </div>

        {/* Right: Women in the Forces (Dec 2024) */}
        <div className="lg:col-span-5 space-y-3">
          <h3 className="text-sm font-bold text-[#173044]">
            {t(
              lang,
              'Women in the CAF by Component & Rank (Dec 2024)',
              'Les femmes dans les FAC par composante et grade (déc. 2024)'
            )}
          </h3>
          <div className="space-y-2.5">
            {caf.womenByComponent.map((row) => {
              const pct = row.womenPct ?? 0;
              return (
                <div key={row.groupEn} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#173044]">
                      {lang === 'fr' ? row.groupFr : row.groupEn}
                    </span>
                    <strong className="tabular-nums text-[#083c6b]">{pct}%</strong>
                  </div>
                  <div className="h-2.5 rounded bg-[#edf3f8] overflow-hidden">
                    <div
                      className={`h-full rounded ${pct < 16 ? 'bg-[#B23844]' : 'bg-[#2D6099]'}`}
                      style={{ width: `${Math.min(100, (pct / 30) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
