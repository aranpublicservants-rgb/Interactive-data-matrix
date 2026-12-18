import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Download, Info } from 'lucide-react';
import { Language } from '../types/equity';
import { t } from '../utils/i18n';
import {
  AdditionalEvidencePartition,
  buildCsvFromRows,
  formatCellValue,
  triggerCsvDownload,
} from '../utils/partitionLoader';

interface AdditionalEvidencePanelProps {
  data: AdditionalEvidencePartition;
  lang: Language;
}

type DeepLensId =
  | 'origins'
  | 'disability'
  | 'occupations'
  | 'youth_age'
  | 'languages'
  | 'nrc'
  | 'converging';

/** Responsive ARAN-branded D3 horizontal bar chart */
function DeepBarSvg({
  items,
  unit,
  lang,
  ariaLabel,
  crimsonThreshold,
}: {
  items: Array<{ label: string; value: number; benchmark?: number | null }>;
  unit: '%' | 'count';
  lang: Language;
  ariaLabel: string;
  crimsonThreshold?: number;
}) {
  const ref = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();
    if (!items.length) return;

    const rowH = 30;
    const margin = { top: 14, right: 72, bottom: 26, left: 210 };
    const width = 680;
    const height = margin.top + items.length * rowH + margin.bottom;
    const innerW = width - margin.left - margin.right;

    svg.attr('viewBox', `0 0 ${width} ${height}`).style('width', '100%').style('height', 'auto');
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const maxVal =
      Math.max(
        10,
        ...items.map((d) => d.value),
        ...items.map((d) => d.benchmark ?? 0)
      ) * 1.14;

    const x = d3.scaleLinear().domain([0, maxVal]).range([0, innerW]).nice();
    const y = d3
      .scaleBand()
      .domain(items.map((d) => d.label))
      .range([0, items.length * rowH])
      .padding(0.26);

    g.append('g')
      .selectAll('line')
      .data(x.ticks(5))
      .join('line')
      .attr('x1', (d) => x(d))
      .attr('x2', (d) => x(d))
      .attr('y1', 0)
      .attr('y2', items.length * rowH)
      .attr('stroke', '#d3e1ed')
      .attr('stroke-dasharray', '2,2');

    g.selectAll('rect.bar')
      .data(items)
      .join('rect')
      .attr('class', 'bar')
      .attr('x', 0)
      .attr('y', (d) => y(d.label) ?? 0)
      .attr('width', (d) => Math.max(2, x(d.value)))
      .attr('height', y.bandwidth())
      .attr('rx', 3)
      .attr('fill', (d) => {
        if (d.benchmark !== null && d.benchmark !== undefined && d.value < d.benchmark) {
          return '#B23844';
        }
        if (crimsonThreshold !== undefined && d.value >= crimsonThreshold) {
          return '#B23844';
        }
        return '#2D6099';
      });

    g.selectAll('line.bench')
      .data(items.filter((d) => d.benchmark !== null && d.benchmark !== undefined))
      .join('line')
      .attr('class', 'bench')
      .attr('x1', (d) => x(d.benchmark!))
      .attr('x2', (d) => x(d.benchmark!))
      .attr('y1', (d) => (y(d.label) ?? 0) - 2)
      .attr('y2', (d) => (y(d.label) ?? 0) + y.bandwidth() + 2)
      .attr('stroke', '#173044')
      .attr('stroke-width', 2.4);

    g.selectAll('text.lbl')
      .data(items)
      .join('text')
      .attr('class', 'lbl')
      .attr('x', -10)
      .attr('y', (d) => (y(d.label) ?? 0) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'end')
      .attr('fill', '#173044')
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .text((d) => (d.label.length > 34 ? `${d.label.slice(0, 33)}…` : d.label));

    g.selectAll('text.val')
      .data(items)
      .join('text')
      .attr('class', 'val')
      .attr('x', (d) => x(d.value) + 6)
      .attr('y', (d) => (y(d.label) ?? 0) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'start')
      .attr('fill', '#173044')
      .attr('font-size', '11px')
      .attr('font-weight', '700')
      .text((d) => formatCellValue(d.value, unit, lang));

    g.append('g')
      .attr('transform', `translate(0,${items.length * rowH})`)
      .call(
        d3
          .axisBottom(x)
          .ticks(5)
          .tickFormat((d) => {
            const n = Number(d);
            if (unit === '%') return `${n}%`;
            return n >= 1000 ? `${(n / 1000).toFixed(0)}k` : `${n}`;
          })
      )
      .selectAll('text')
      .attr('fill', '#486174')
      .attr('font-size', '10px');
  }, [items, unit, lang, crimsonThreshold]);

  return (
    <div className="w-full overflow-hidden">
      <svg ref={ref} role="img" aria-label={ariaLabel} className="w-full h-auto block" />
    </div>
  );
}

export function AdditionalEvidencePanel({ data, lang }: AdditionalEvidencePanelProps) {
  const [lens, setLens] = useState<DeepLensId>('origins');
  const [disabilityMeasure, setDisabilityMeasure] = useState<
    'discriminationQ65Pct' | 'harassmentQ58Pct' | 'safeComplainQ42Pct' | 'speakRacismQ24Pct'
  >('discriminationQ65Pct');
  const [occSearch, setOccSearch] = useState('');
  const [ageYear, setAgeYear] = useState<number>(data.ageTenureHistory.snapshots[0]?.year || 2022);
  const [nrcYear, setNrcYear] = useState<number>(2025);
  const [agreeGroup, setAgreeGroup] = useState<string>('rac');

  const activeAgeSnap = useMemo(
    () =>
      data.ageTenureHistory.snapshots.find((s) => s.year === ageYear) ||
      data.ageTenureHistory.snapshots[0],
    [data.ageTenureHistory.snapshots, ageYear]
  );

  const filteredOccRows = useMemo(() => {
    const q = occSearch.trim().toLowerCase();
    return data.occupationDiscrim2022.rows.filter(
      (r) => !q || `${r.occupationEn} ${r.occupationFr} ${r.status}`.toLowerCase().includes(q)
    );
  }, [data.occupationDiscrim2022.rows, occSearch]);

  const activeAgreeGroup = useMemo(
    () =>
      data.convergingEvidence.groupAgreements.find((g) => g.groupKey === agreeGroup) ||
      data.convergingEvidence.groupAgreements[0],
    [data.convergingEvidence.groupAgreements, agreeGroup]
  );

  const handleDownloadCurrentCsv = () => {
    if (lens === 'origins') {
      triggerCsvDownload(
        'gc-equity-racialized-origin-subgroups-2024.csv',
        buildCsvFromRows(
          ['Code', 'Origin_EN', 'Origin_FR', 'Discrimination_Q65_Pct', 'Responses', 'Rate_Status', 'Source_ID'],
          data.racializedOriginSubgroups.map((r) => [
            r.code,
            r.groupEn,
            r.groupFr,
            r.discriminationQ65Pct,
            r.responses,
            r.rateStatus,
            r.sourceId,
          ])
        )
      );
    } else if (lens === 'disability') {
      triggerCsvDownload(
        'gc-equity-disability-types-4-measures-2024.csv',
        buildCsvFromRows(
          ['Code', 'Disability_Type_EN', 'Disability_Type_FR', 'Discrimination_Q65_%', 'Harassment_Q58_%', 'Safe_Complain_Q42_%', 'Speak_Racism_Q24_%', 'Responses'],
          data.disabilityMultiMeasure.map((r) => [
            r.code,
            r.groupEn,
            r.groupFr,
            r.discriminationQ65Pct,
            r.harassmentQ58Pct,
            r.safeComplainQ42Pct,
            r.speakRacismQ24Pct,
            r.responses,
          ])
        )
      );
    } else if (lens === 'occupations') {
      triggerCsvDownload(
        'gc-equity-pses-2022-23-occupations-113.csv',
        buildCsvFromRows(
          ['Occupation', 'Discrimination_Q64_%', 'Responses', 'Publication_Status', 'Source_ID'],
          filteredOccRows.map((r) => [r.occupationEn, r.discriminationPct, r.responses, r.status, r.sourceId])
        )
      );
    } else if (lens === 'youth_age') {
      triggerCsvDownload(
        'gc-equity-youth-hiring-2025-26.csv',
        buildCsvFromRows(
          ['Fiscal_Year', 'Appointment_Type', 'Age_Group', 'Count', 'Source_ID'],
          data.youthHiring2025.map((r) => [r.fiscalYear, r.hireTypeEn, r.ageGroupEn, r.count, r.sourceId])
        )
      );
    } else if (lens === 'languages') {
      triggerCsvDownload(
        'gc-equity-official-language-position-2024.csv',
        buildCsvFromRows(
          ['Position_Requirement_EN', 'Position_Requirement_FR', 'Free_In_Meetings_Q02_%', 'Safe_Complain_Q42_%', 'Responses'],
          data.officialLanguageByPosition.map((r) => [
            r.positionEn,
            r.positionFr,
            r.freeInMeetingsQ02Pct,
            r.safeComplainQ42Pct,
            r.responses,
          ])
        )
      );
    } else if (lens === 'nrc') {
      triggerCsvDownload(
        'gc-equity-nrc-separate-agency-2022-2025.csv',
        buildCsvFromRows(
          ['Year', 'Workforce_Total', 'Group', 'Representation_%', 'LMA_Benchmark_%', 'Difference_People', 'Benchmark'],
          data.nrcSeparateAgency.representation.map((r) => [
            r.year,
            r.workforceTotal,
            r.groupEn,
            r.representationPct,
            r.lmaPct,
            r.diffPeople,
            r.benchmark,
          ])
        )
      );
    } else {
      triggerCsvDownload(
        'gc-equity-converging-cross-dataset-links.csv',
        buildCsvFromRows(
          ['Metric_A', 'Source_A', 'Metric_B', 'Source_B', 'Orgs_N', 'Correlation_r', 'p_value', 'FDR_q_value'],
          data.convergingEvidence.topClearPairs.map((p) => [
            p.metricAEn,
            p.sourceA,
            p.metricBEn,
            p.sourceB,
            p.orgCount,
            p.r,
            p.pValue,
            p.qValue,
          ])
        )
      );
    }
  };

  return (
    <section className="gc-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#173044]">
            {t(
              lang,
              'Communities, Disability Measures, Occupations, Languages & Where Surveys Agree',
              'Communautés, handicaps, professions, langues officielles et preuves convergentes'
            )}
          </h2>
          <p className="text-xs text-[#486174] mt-0.5 max-w-3xl">
            {t(
              lang,
              'Look past broad public-service averages to see specific racialized communities, disability types, job groups, youth hiring, official languages, and organizations flagged by two separate federal surveys.',
              'Allez au-delà des grandes moyennes pour voir les résultats par communauté racisée, type de handicap, profession, embauche jeunesse, langues officielles et convergence entre sondages.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCurrentCsv}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0a5795] bg-white hover:bg-[#eaf3fb] border border-[#2D6099] rounded-md cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t(lang, 'Download CSV', 'Télécharger CSV')}</span>
        </button>
      </div>

      {/* Sub-Lens Switcher */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'origins', en: 'Racialized Communities (36)', fr: 'Communautés racisées (36)' },
            { id: 'disability', en: 'Disability Types × 4 Measures', fr: 'Types de handicaps × 4 mesures' },
            { id: 'occupations', en: 'Job Groups (113)', fr: 'Groupes professionnels (113)' },
            { id: 'youth_age', en: 'Youth Hiring & Age History', fr: 'Embauche jeunesse et âge' },
            { id: 'languages', en: 'Official Languages at Work', fr: 'Langues officielles au travail' },
            { id: 'nrc', en: 'National Research Council', fr: 'Conseil national de recherches' },
            { id: 'converging', en: 'Where Surveys Agree', fr: 'Où les sondages concordent' },
          ] as Array<{ id: DeepLensId; en: string; fr: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setLens(item.id)}
            aria-pressed={lens === item.id}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
              lens === item.id
                ? 'bg-[#083c6b] text-white border-[#083c6b]'
                : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
            }`}
          >
            {lang === 'fr' ? item.fr : item.en}
          </button>
        ))}
      </div>

      {/* 1. RACIALIZED ORIGIN SUBGROUPS (36) */}
      {lens === 'origins' && (
        <div className="space-y-3">
          <div className="bg-[#eaf3fb] border-l-4 border-l-[#2D6099] rounded-r-md p-3 text-xs text-[#173044]">
            <strong>{t(lang, 'Bottom line: ', 'À retenir : ')}</strong>
            {t(
              lang,
              'Broad "Racialized" averages hide wide differences across specific communities. Across 35 published communities in the 2024 Employee Survey, discrimination rates vary sharply — and 1 smaller group is withheld for privacy rather than shown as zero.',
              'La moyenne globale « personnes racisées » masque de forts écarts selon la communauté. Parmi 35 communautés publiées au Sondage des employés 2024, les taux varient fortement — et 1 petit groupe n’est pas publié par confidentialité.'
            )}
          </div>
          <DeepBarSvg
            items={data.racializedOriginSubgroups
              .filter((r) => r.discriminationQ65Pct !== null)
              .slice(0, 18)
              .map((r) => ({
                label: lang === 'fr' ? r.groupFr : r.groupEn,
                value: r.discriminationQ65Pct!,
              }))}
            unit="%"
            lang={lang}
            crimsonThreshold={14}
            ariaLabel={t(
              lang,
              '2024 discrimination rate by racialized community',
              'Taux de discrimination 2024 par communauté racisée'
            )}
          />
          <div className="overflow-x-auto max-h-72 border border-[#d3e1ed] rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                <tr>
                  <th className="py-2 px-2.5">{t(lang, 'Community', 'Communauté')}</th>
                  <th className="py-2 px-2.5 text-right">{t(lang, 'Experienced Discrimination', 'Discrimination vécue')}</th>
                  <th className="py-2 px-2.5 text-right">{t(lang, 'Respondents', 'Répondants')}</th>
                  <th className="py-2 px-2.5 text-right">{t(lang, 'Note', 'Note')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                {data.racializedOriginSubgroups.map((r) => (
                  <tr key={r.code} className="hover:bg-[#f7fafd]">
                    <td className="py-1.5 px-2.5 font-medium text-[#173044]">
                      {lang === 'fr' ? r.groupFr : r.groupEn}
                    </td>
                    <td
                      className={`py-1.5 px-2.5 text-right font-bold ${
                        (r.discriminationQ65Pct ?? 0) >= 14 ? 'text-[#9c3442]' : 'text-[#083c6b]'
                      }`}
                    >
                      {formatCellValue(r.discriminationQ65Pct, '%', lang)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-[#486174]">
                      {formatCellValue(r.responses, 'count', lang)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-[#486174]">{r.rateStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. DISABILITY TYPES ACROSS 4 WORKPLACE MEASURES */}
      {lens === 'disability' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'discriminationQ65Pct', en: 'Experienced Discrimination', fr: 'Discrimination vécue' },
                { id: 'harassmentQ58Pct', en: 'Experienced Harassment', fr: 'Harcèlement vécu' },
                { id: 'safeComplainQ42Pct', en: 'Feel Safe Filing a Complaint', fr: 'En sécurité pour se plaindre' },
                { id: 'speakRacismQ24Pct', en: 'Safe Speaking About Racism', fr: 'À l’aise de parler de racisme' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setDisabilityMeasure(m.id)}
                aria-pressed={disabilityMeasure === m.id}
                className={`px-2.5 py-1 text-xs font-semibold rounded border cursor-pointer ${
                  disabilityMeasure === m.id
                    ? 'bg-[#2D6099] text-white border-[#2D6099]'
                    : 'bg-white text-[#2d4d65] border-[#b9cad8]'
                }`}
              >
                {lang === 'fr' ? m.fr : m.en}
              </button>
            ))}
          </div>

          <DeepBarSvg
            items={[...data.disabilityMultiMeasure]
              .filter((r) => r[disabilityMeasure] !== null)
              .sort((a, b) => (b[disabilityMeasure] ?? 0) - (a[disabilityMeasure] ?? 0))
              .map((r) => ({
                label: lang === 'fr' ? r.groupFr : r.groupEn,
                value: r[disabilityMeasure]!,
              }))}
            unit="%"
            lang={lang}
            crimsonThreshold={
              disabilityMeasure === 'discriminationQ65Pct' || disabilityMeasure === 'harassmentQ58Pct'
                ? 22
                : undefined
            }
            ariaLabel="2024 disability type workplace measures"
          />

          <div className="overflow-x-auto border border-[#d3e1ed] rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-[#f7fafd] text-[#2d4d65] border-b border-[#b9cad8]">
                <tr>
                  <th className="py-2 px-2.5">{t(lang, 'Disability Type', 'Type de handicap')}</th>
                  <th className="py-2 px-2 text-right">{t(lang, 'Discrimination', 'Discrimination')}</th>
                  <th className="py-2 px-2 text-right">{t(lang, 'Harassment', 'Harcèlement')}</th>
                  <th className="py-2 px-2 text-right">{t(lang, 'Safe to Complain', 'Recours sûr')}</th>
                  <th className="py-2 px-2 text-right">{t(lang, 'Speak on Racism', 'Parler racisme')}</th>
                  <th className="py-2 px-2 text-right">{t(lang, 'Respondents', 'Répondants')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                {data.disabilityMultiMeasure.map((r) => (
                  <tr key={r.code} className="hover:bg-[#f7fafd]">
                    <td className="py-1.5 px-2.5 font-medium text-[#173044]">
                      {lang === 'fr' ? r.groupFr : r.groupEn}
                    </td>
                    <td className="py-1.5 px-2 text-right font-bold text-[#9c3442]">
                      {formatCellValue(r.discriminationQ65Pct, '%', lang)}
                    </td>
                    <td className="py-1.5 px-2 text-right font-semibold text-[#9c3442]">
                      {formatCellValue(r.harassmentQ58Pct, '%', lang)}
                    </td>
                    <td className="py-1.5 px-2 text-right font-semibold text-[#083c6b]">
                      {formatCellValue(r.safeComplainQ42Pct, '%', lang)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-[#2d4d65]">
                      {formatCellValue(r.speakRacismQ24Pct, '%', lang)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-[#486174]">
                      {formatCellValue(r.responses, 'count', lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. 2022-23 PSES OCCUPATIONS (113, 84 PUBLISHED + 29 SUPPRESSED) */}
      {lens === 'occupations' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#f7fafd] border border-[#b9cad8] rounded-md p-3 text-xs">
            <div className="text-[#173044]">
              <strong>{t(lang, 'Privacy note: ', 'Note de confidentialité : ')}</strong>
              {t(
                lang,
                `${data.occupationDiscrim2022.publishedCount} of ${data.occupationDiscrim2022.totalGroups} federal job groups have published 2022–23 discrimination rates; ${data.occupationDiscrim2022.suppressedCount} smaller groups are withheld for privacy rather than shown as 0%.`,
                `${data.occupationDiscrim2022.publishedCount} des ${data.occupationDiscrim2022.totalGroups} groupes professionnels ont un taux publié en 2022–2023; ${data.occupationDiscrim2022.suppressedCount} petits groupes ne sont pas publiés par confidentialité.`
              )}
            </div>
            <input
              type="search"
              value={occSearch}
              onChange={(e) => setOccSearch(e.target.value)}
              placeholder={t(lang, 'Filter job group (e.g. AS, EC, CX)…', 'Filtrer groupe (ex. AS, EC, CX)…')}
              className="px-2.5 py-1 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044] w-48 shrink-0"
            />
          </div>

          <DeepBarSvg
            items={[...data.occupationDiscrim2022.rows]
              .filter((r) => r.discriminationPct !== null)
              .sort((a, b) => (b.discriminationPct ?? 0) - (a.discriminationPct ?? 0))
              .slice(0, 15)
              .map((r) => ({
                label: r.occupationEn,
                value: r.discriminationPct!,
              }))}
            unit="%"
            lang={lang}
            crimsonThreshold={14}
            ariaLabel="Top 15 federal occupational groups by 2022-23 discrimination"
          />

          <div className="overflow-x-auto max-h-72 border border-[#d3e1ed] rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                <tr>
                  <th className="py-2 px-2.5">{t(lang, 'Job Group', 'Groupe professionnel')}</th>
                  <th className="py-2 px-2.5 text-right">{t(lang, '2022–23 Discrimination', 'Discrimination 2022–23')}</th>
                  <th className="py-2 px-2.5 text-right">{t(lang, 'Respondents', 'Répondants')}</th>
                  <th className="py-2 px-2.5 text-right">{t(lang, 'Note', 'Note')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                {filteredOccRows.map((r) => (
                  <tr key={r.code} className="hover:bg-[#f7fafd]">
                    <td className="py-1.5 px-2.5 font-bold text-[#173044]">{r.occupationEn}</td>
                    <td
                      className={`py-1.5 px-2.5 text-right font-semibold ${
                        r.discriminationPct === null
                          ? 'text-[#7a91a3]'
                          : r.discriminationPct >= 14
                          ? 'text-[#9c3442]'
                          : 'text-[#083c6b]'
                      }`}
                    >
                      {formatCellValue(r.discriminationPct, '%', lang)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-[#486174]">
                      {formatCellValue(r.responses, 'count', lang)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-[#486174]">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. AGE, TENURE (2017-2022) & 2025-26 YOUTH HIRING */}
      {lens === 'youth_age' && activeAgeSnap && (
        <div className="space-y-4">
          {/* Youth Hiring 2025-26 (GC-0230) */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 space-y-3 bg-[#f7fafd]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#173044]">
                  {t(
                    lang,
                    '2025–2026 Federal Youth Hiring (Under 35) by Job Type',
                    'Embauche jeunesse fédérale 2025–2026 (moins de 35 ans) par type d’emploi'
                  )}
                </h3>
                <p className="text-[11px] text-[#486174]">
                  {t(
                    lang,
                    'Most under-35 hiring happens in temporary Student, Casual, and Term roles rather than permanent jobs.',
                    'La plupart des embauches chez les moins de 35 ans concernent des postes temporaires (étudiants, occasionnels, durée déterminée) plutôt que permanents.'
                  )}
                </p>
              </div>
            </div>
            <DeepBarSvg
              items={data.youthHiring2025
                .filter((r) => r.ageGroupEn.toLowerCase().includes('less than 35'))
                .sort((a, b) => b.count - a.count)
                .map((r) => ({
                  label: `${lang === 'fr' ? r.hireTypeFr : r.hireTypeEn} (<35)`,
                  value: r.count,
                }))}
              unit="count"
              lang={lang}
              ariaLabel="2025-26 federal hires under age 35 by appointment type"
            />
          </div>

          {/* Historical Age & Tenure Breakdown */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 space-y-3 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#173044]">
                  {t(
                    lang,
                    'Permanent vs. Temporary Share by Age Band (2017–2022)',
                    'Emplois permanents et temporaires par âge (2017–2022)'
                  )}
                </h3>
                <p className="text-[11px] text-[#486174]">
                  {t(
                    lang,
                    'Compare how representation differs between permanent and temporary staff across age groups.',
                    'Comparez la représentation entre le personnel permanent et temporaire selon les tranches d’âge.'
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {data.ageTenureHistory.snapshots.map((s) => (
                  <button
                    key={s.year}
                    type="button"
                    onClick={() => setAgeYear(s.year)}
                    className={`px-2 py-1 text-xs font-semibold rounded border cursor-pointer tabular-nums ${
                      ageYear === s.year
                        ? 'bg-[#2D6099] text-white border-[#2D6099]'
                        : 'bg-white text-[#2d4d65] border-[#b9cad8]'
                    }`}
                  >
                    {s.year}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto max-h-72 border border-[#d3e1ed] rounded-md">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                  <tr>
                    <th className="py-2 px-2.5">{t(lang, 'Tenure', 'Durée')}</th>
                    <th className="py-2 px-2.5">{t(lang, 'Age Band', 'Tranche d’âge')}</th>
                    <th className="py-2 px-2 text-right">{t(lang, 'Employees', 'Employés')}</th>
                    <th className="py-2 px-2 text-right">{t(lang, 'Women %', 'Femmes %')}</th>
                    <th className="py-2 px-2 text-right">{t(lang, 'Indigenous %', 'Autoch. %')}</th>
                    <th className="py-2 px-2 text-right">{t(lang, 'Disabilities %', 'Handicap %')}</th>
                    <th className="py-2 px-2 text-right">{t(lang, 'Racialized %', 'Racisés %')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                  {activeAgeSnap.rows
                    .filter((r) => (r.allCount ?? 0) >= 100)
                    .map((r, idx) => (
                      <tr key={idx} className="hover:bg-[#f7fafd]">
                        <td className="py-1.5 px-2.5 font-semibold text-[#083c6b]">
                          {lang === 'fr' ? r.tenureFr : r.tenureEn}
                        </td>
                        <td className="py-1.5 px-2.5 text-[#173044]">
                          {lang === 'fr' ? r.ageBandFr : r.ageBandEn}
                        </td>
                        <td className="py-1.5 px-2 text-right text-[#486174]">
                          {formatCellValue(r.allCount, 'count', lang)}
                        </td>
                        <td className="py-1.5 px-2 text-right text-[#173044]">
                          {formatCellValue(r.womenSharePct, '%', lang)}
                        </td>
                        <td className="py-1.5 px-2 text-right text-[#173044]">
                          {formatCellValue(r.indigenousSharePct, '%', lang)}
                        </td>
                        <td className="py-1.5 px-2 text-right text-[#173044]">
                          {formatCellValue(r.disabilitySharePct, '%', lang)}
                        </td>
                        <td className="py-1.5 px-2 text-right font-bold text-[#9c3442]">
                          {formatCellValue(r.racializedSharePct, '%', lang)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. OFFICIAL LANGUAGES BY POSITION REQUIREMENT (GC-0072) */}
      {lens === 'languages' && (
        <div className="space-y-3">
          <div className="bg-[#eaf3fb] border-l-4 border-l-[#2D6099] rounded-r-md p-3 text-xs text-[#173044]">
            <strong>{t(lang, 'Bottom line: ', 'À retenir : ')}</strong>
            {t(
              lang,
              'Freedom to use your preferred official language in meetings is 11 points lower in Bilingual positions (82%) than in Unilingual English positions (93%), while feeling safe filing a complaint hovers near 49%–51%.',
              'La liberté d’utiliser la langue officielle de son choix en réunion est inférieure de 11 points dans les postes bilingues (82 %) par rapport aux postes unilingues anglais (93 %).'
            )}
          </div>
          <DeepBarSvg
            items={data.officialLanguageByPosition
              .filter((r) => r.freeInMeetingsQ02Pct !== null)
              .map((r) => ({
                label: lang === 'fr' ? r.positionFr : r.positionEn,
                value: r.freeInMeetingsQ02Pct!,
              }))}
            unit="%"
            lang={lang}
            ariaLabel="Freedom to use preferred official language in meetings by position requirement"
          />
          <div className="overflow-x-auto border border-[#d3e1ed] rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-[#f7fafd] text-[#2d4d65] border-b border-[#b9cad8]">
                <tr>
                  <th className="py-2 px-2.5">{t(lang, 'Position Language Requirement', 'Exigence linguistique du poste')}</th>
                  <th className="py-2 px-2.5 text-right">{t(lang, 'Free to Use Language in Meetings', 'Libre en réunion')}</th>
                  <th className="py-2 px-2.5 text-right">{t(lang, 'Safe to File a Complaint', 'Recours sûr')}</th>
                  <th className="py-2 px-2.5 text-right">{t(lang, 'Respondents', 'Répondants')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                {data.officialLanguageByPosition.map((r) => (
                  <tr key={r.code} className="hover:bg-[#f7fafd]">
                    <td className="py-1.5 px-2.5 font-medium text-[#173044]">
                      {lang === 'fr' ? r.positionFr : r.positionEn}
                    </td>
                    <td className="py-1.5 px-2.5 text-right font-bold text-[#083c6b]">
                      {formatCellValue(r.freeInMeetingsQ02Pct, '%', lang)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right font-semibold text-[#9c3442]">
                      {formatCellValue(r.safeComplainQ42Pct, '%', lang)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-[#486174]">
                      {formatCellValue(r.responses, 'count', lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. NATIONAL RESEARCH COUNCIL (SEPARATE AGENCY) */}
      {lens === 'nrc' && (
        <div className="space-y-3">
          <div className="bg-[#f7fafd] border border-[#b9cad8] rounded-md p-3 flex items-start gap-2 text-xs text-[#173044]">
            <Info className="w-4 h-4 text-[#0a5795] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <strong>{t(lang, 'Employer Regime Notice: ', 'Avis sur le régime d’employeur : ')}</strong>
              {lang === 'fr'
                ? data.nrcSeparateAgency.employerRegimeFr
                : data.nrcSeparateAgency.employerRegimeEn}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[2022, 2023, 2024, 2025].map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setNrcYear(yr)}
                className={`px-2.5 py-1 text-xs font-semibold rounded border cursor-pointer tabular-nums ${
                  nrcYear === yr
                    ? 'bg-[#2D6099] text-white border-[#2D6099]'
                    : 'bg-white text-[#2d4d65] border-[#b9cad8]'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <DeepBarSvg
            items={data.nrcSeparateAgency.representation
              .filter((r) => r.year === nrcYear && r.representationPct !== null)
              .map((r) => ({
                label: lang === 'fr' ? r.groupFr : r.groupEn,
                value: r.representationPct!,
                benchmark: r.lmaPct,
              }))}
            unit="%"
            lang={lang}
            ariaLabel={`NRC ${nrcYear} representation vs labour market availability`}
          />

          <div className="overflow-x-auto border border-[#d3e1ed] rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-[#f7fafd] text-[#2d4d65] border-b border-[#b9cad8]">
                <tr>
                  <th className="py-2 px-2.5">{t(lang, 'Fiscal Year', 'Exercice')}</th>
                  <th className="py-2 px-2.5">{t(lang, 'Equity Group', 'Groupe d’équité')}</th>
                  <th className="py-2 px-2.5">{t(lang, 'Staffing Action', 'Mesure de dotation')}</th>
                  <th className="py-2 px-2 text-right">{t(lang, 'Share %', 'Part %')}</th>
                  <th className="py-2 px-2 text-right">{t(lang, 'Benchmark %', 'Repère %')}</th>
                  <th className="py-2 px-2 text-right">{t(lang, 'Diff (People)', 'Écart (pers.)')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                {data.nrcSeparateAgency.staffing.map((r, i) => (
                  <tr key={i} className="hover:bg-[#f7fafd]">
                    <td className="py-1.5 px-2.5 text-[#486174]">{r.fiscalYear}</td>
                    <td className="py-1.5 px-2.5 font-medium text-[#173044]">
                      {lang === 'fr' ? r.groupFr : r.groupEn}
                    </td>
                    <td className="py-1.5 px-2.5 text-[#2d4d65]">
                      {lang === 'fr' ? r.actionFr : r.actionEn}
                    </td>
                    <td className="py-1.5 px-2 text-right font-bold text-[#083c6b]">
                      {formatCellValue(r.groupSharePct, '%', lang)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-[#486174]">
                      {formatCellValue(r.lmaPct, '%', lang)}
                    </td>
                    <td
                      className={`py-1.5 px-2 text-right font-semibold ${
                        (r.diffPeople ?? 0) < 0 ? 'text-[#9c3442]' : 'text-[#083c6b]'
                      }`}
                    >
                      {r.diffPeople !== null ? `${r.diffPeople > 0 ? '+' : ''}${r.diffPeople}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. WHERE SEPARATE DATASETS AGREE (CONVERGING EVIDENCE) */}
      {lens === 'converging' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="bg-[#f7fafd] border border-[#b9cad8] rounded-md p-3">
              <div className="text-[#486174]">{t(lang, 'Cross-Survey Comparisons Checked', 'Comparaisons entre sondages')}</div>
              <div className="text-lg font-bold text-[#083c6b] tabular-nums">
                {data.convergingEvidence.totalTests.toLocaleString()}
              </div>
            </div>
            <div className="bg-[#f7fafd] border border-[#b9cad8] rounded-md p-3">
              <div className="text-[#486174]">
                {t(lang, 'Consistent Cross-Survey Patterns', 'Tendances concordantes solides')}
              </div>
              <div className="text-lg font-bold text-[#083c6b] tabular-nums">
                {data.convergingEvidence.statisticallyClearCount}
              </div>
            </div>
            <div className="bg-[#fbf2f3] border border-[#d89aa1] rounded-md p-3">
              <div className="text-[#7f232e]">
                {t(lang, 'Minimum Departments Per Pattern', 'Minimum d’organismes requis')}
              </div>
              <div className="text-lg font-bold text-[#9c3442] tabular-nums">
                {data.convergingEvidence.minOrgsRule}+
              </div>
            </div>
          </div>

          {/* Double-Confirmed Organizations by Group */}
          <div className="border border-[#d3e1ed] rounded-lg p-3.5 space-y-2.5 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-[#173044]">
                {t(
                  lang,
                  'Organizations Flagged Simultaneously by BOTH the Employee Survey & Staffing Survey',
                  'Organisations signalées simultanément par le Sondage des employés ET le Sondage sur la dotation'
                )}
              </h3>
              <div className="flex flex-wrap items-center gap-1">
                {data.convergingEvidence.groupAgreements.map((g) => (
                  <button
                    key={g.groupKey}
                    type="button"
                    onClick={() => setAgreeGroup(g.groupKey)}
                    className={`px-2 py-1 text-xs font-semibold rounded border cursor-pointer uppercase ${
                      agreeGroup === g.groupKey
                        ? 'bg-[#B23844] text-white border-[#B23844]'
                        : 'bg-white text-[#2d4d65] border-[#b9cad8]'
                    }`}
                  >
                    {g.groupKey} ({g.highAgreementOrgs.length})
                  </button>
                ))}
              </div>
            </div>

            {activeAgreeGroup && (
              <div className="overflow-x-auto border border-[#d3e1ed] rounded-md">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#f7fafd] text-[#2d4d65] border-b border-[#b9cad8]">
                    <tr>
                      <th className="py-2 px-2.5">{t(lang, 'Federal Organization', 'Organisation fédérale')}</th>
                      <th className="py-2 px-2.5 text-right">
                        {t(lang, `Employee Survey (≥${activeAgreeGroup.psesThresholdPct}%)`, `Sondage employés (≥${activeAgreeGroup.psesThresholdPct} %)`)}
                      </th>
                      <th className="py-2 px-2.5 text-right">
                        {t(lang, `Staffing Survey (≥${activeAgreeGroup.snpsThresholdPct}%)`, `Sondage dotation (≥${activeAgreeGroup.snpsThresholdPct} %)`)}
                      </th>
                      <th className="py-2 px-2.5 text-right">{t(lang, '2021–25 Workforce Shift', 'Var. effectifs 2021–25')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                    {activeAgreeGroup.highAgreementOrgs.map((org) => (
                      <tr key={org.id} className="hover:bg-[#f7fafd]">
                        <td className="py-1.5 px-2.5 font-medium text-[#173044]">
                          {lang === 'fr' ? org.nameFr : org.nameEn}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-bold text-[#9c3442]">
                          {formatCellValue(org.psesPct, '%', lang)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-bold text-[#9c3442]">
                          {formatCellValue(org.snpsPct, '%', lang)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right text-[#486174]">
                          {formatCellValue(org.repChangePP, 'pp', lang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Strongest Cross-Source Links */}
          <div className="overflow-x-auto max-h-72 border border-[#d3e1ed] rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-[#f7fafd] text-[#2d4d65] sticky top-0 border-b border-[#b9cad8]">
                <tr>
                  <th className="py-2 px-2.5">{t(lang, 'First Measure', 'Première mesure')}</th>
                  <th className="py-2 px-2.5">{t(lang, 'Second Measure', 'Deuxième mesure')}</th>
                  <th className="py-2 px-2 text-right">{t(lang, 'Link Strength', 'Force du lien')}</th>
                  <th className="py-2 px-2 text-right">{t(lang, 'Departments', 'Ministères')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d3e1ed] tabular-nums">
                {data.convergingEvidence.topClearPairs.map((p, idx) => (
                  <tr key={idx} className="hover:bg-[#f7fafd]">
                    <td className="py-1.5 px-2.5 text-[#173044]">
                      {lang === 'fr' ? p.metricAFr : p.metricAEn}
                    </td>
                    <td className="py-1.5 px-2.5 text-[#2d4d65]">
                      {lang === 'fr' ? p.metricBFr : p.metricBEn}
                    </td>
                    <td
                      className={`py-1.5 px-2 text-right font-bold ${
                        p.r < 0 ? 'text-[#9c3442]' : 'text-[#083c6b]'
                      }`}
                    >
                      {p.r > 0 ? `+${p.r.toFixed(2)}` : p.r.toFixed(2)}
                    </td>
                    <td className="py-1.5 px-2 text-right text-[#486174]">{p.orgCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
