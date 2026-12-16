import { useMemo, useRef, useState, useEffect } from 'react';
import * as d3 from 'd3';
import { ArrowRightLeft, BarChart3, Building2, Compass, MapPin, PlusSquare } from 'lucide-react';
import { DashboardFilters, DepartmentRecord, GcEquitySnapshot, Language, ViewTab } from '../types/equity';
import { t } from '../utils/i18n';
import { buildSilenceAndHarm, SilenceAndHarmData, SilenceGroupKey } from '../utils/bigPicture';
import { PublicServiceQuadrantMap } from './PublicServiceQuadrantMap';

interface BigPictureViewProps {
  snapshot: GcEquitySnapshot;
  allDepartments: DepartmentRecord[];
  filters: DashboardFilters;
  lang: Language;
  onChangeFilters: (next: Partial<DashboardFilters>) => void;
  onSelectView: (view: ViewTab) => void;
  onOpenDepartment: (deptId: string) => void;
  onOpenCompare: () => void;
}

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';

function D3SilenceReasonsChart({
  data,
  lang,
}: {
  data: SilenceAndHarmData;
  lang: Language;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const width = 490;
    const rowH = 38;
    const margin = { top: 8, right: 44, bottom: 20, left: 225 };
    const innerH = Math.max(120, data.topReasons.length * rowH);
    const height = margin.top + innerH + margin.bottom;
    const innerW = width - margin.left - margin.right;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);
    const y = d3
      .scaleBand<string>()
      .domain(data.topReasons.map((r) => r.code))
      .range([0, innerH])
      .padding(0.28);

    data.topReasons.forEach((reason, idx) => {
      const ry = y(reason.code) ?? 0;
      const label = lang === 'fr' ? reason.labelFr : reason.labelEn;
      const truncated = label.length > 38 ? `${label.slice(0, 37)}…` : label;

      g.append('text')
        .attr('x', -8)
        .attr('y', ry + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11px')
        .attr('font-weight', idx < 2 ? '700' : '500')
        .text(truncated)
        .append('title')
        .text(label);

      g.append('rect')
        .attr('x', 0)
        .attr('y', ry)
        .attr('width', innerW)
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', '#f1f6f9');

      g.append('rect')
        .attr('x', 0)
        .attr('y', ry)
        .attr('width', x(reason.pct))
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', idx < 2 ? '#B23844' : '#2D6099');

      g.append('text')
        .attr('x', x(reason.pct) + 6)
        .attr('y', ry + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('fill', idx < 2 ? '#9c3442' : '#173044')
        .attr('font-size', '11.5px')
        .attr('font-weight', '700')
        .style('font-variant-numeric', 'tabular-nums')
        .text(`${reason.pct}%`);
    });
  }, [data, lang]);

  return (
    <svg
      ref={svgRef}
      data-testid="d3-silence-reasons-svg"
      role="img"
      aria-label={t(
        lang,
        'Top reasons employees did not file a formal complaint',
        'Principales raisons pour lesquelles les employés n’ont pas porté plainte'
      )}
    />
  );
}

function D3ComplaintSafetyChart({
  data,
  lang,
}: {
  data: SilenceAndHarmData;
  lang: Language;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const svg = d3.select(el);
    svg.selectAll('*').remove();

    const rows = data.complaintSafetyByGroup;
    const width = 460;
    const rowH = 38;
    const margin = { top: 28, right: 48, bottom: 20, left: 190 };
    const innerH = Math.max(140, rows.length * rowH);
    const height = margin.top + innerH + margin.bottom;
    const innerW = width - margin.left - margin.right;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('display', 'block')
      .style('font-family', FONT_STACK);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);
    const y = d3
      .scaleBand<string>()
      .domain(rows.map((r) => r.id))
      .range([0, innerH])
      .padding(0.28);

    const overall = data.overallSafeComplainPct;
    if (overall !== null) {
      const avgX = x(overall);
      g.append('line').attr('x1', avgX).attr('x2', avgX).attr('y1', -6).attr('y2', innerH).attr('stroke', '#083c6b').attr('stroke-width', 1.5).attr('stroke-dasharray', '4,3');
      g.append('text').attr('x', avgX).attr('y', -11).attr('text-anchor', 'middle').attr('fill', '#083c6b').attr('font-size', '10px').attr('font-weight', '700').text(`${t(lang, 'Overall', 'Ensemble')}: ${overall}%`);
    }

    rows.forEach((row) => {
      const ry = y(row.id) ?? 0;
      const label = lang === 'fr' ? row.labelFr : row.labelEn;
      const belowAvg = data.overallSafeComplainPct !== null && row.safeComplainPct < data.overallSafeComplainPct;

      g.append('text')
        .attr('x', -8)
        .attr('y', ry + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11px')
        .attr('font-weight', belowAvg ? '700' : '500')
        .text(label.length > 28 ? `${label.slice(0, 27)}…` : label);

      g.append('rect')
        .attr('x', 0)
        .attr('y', ry)
        .attr('width', innerW)
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', '#f1f6f9');

      g.append('rect')
        .attr('x', 0)
        .attr('y', ry)
        .attr('width', x(row.safeComplainPct))
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', belowAvg ? '#B23844' : '#2D6099');

      g.append('text')
        .attr('x', x(row.safeComplainPct) + 6)
        .attr('y', ry + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('fill', belowAvg ? '#9c3442' : '#083c6b')
        .attr('font-size', '11.5px')
        .attr('font-weight', '700')
        .style('font-variant-numeric', 'tabular-nums')
        .text(`${row.safeComplainPct}%`);
    });
  }, [data, lang]);

  return (
    <svg
      ref={svgRef}
      data-testid="d3-complaint-safety-svg"
      role="img"
      aria-label={t(
        lang,
        'Share of employees by identity group who feel safe initiating a formal complaint (2024)',
        'Part des employés par groupe qui se sentent en sécurité pour déposer une plainte officielle (2024)'
      )}
    />
  );
}

export function BigPictureView({ snapshot, allDepartments, filters, lang, onChangeFilters, onSelectView, onOpenDepartment, onOpenCompare }: BigPictureViewProps) {
  const [reasonGroup, setReasonGroup] = useState<SilenceGroupKey>('rac');
  const evidence = useMemo(() => buildSilenceAndHarm(snapshot, reasonGroup, lang), [snapshot, reasonGroup, lang]);
  const fmt = (number: number) => new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { style: 'percent', maximumFractionDigits: 1 }).format(number / 100);
  const cards = [
    { icon: ArrowRightLeft, title: t(lang, 'Compare two organizations', 'Comparer deux organisations'), text: t(lang, 'See published results side by side.', 'Voir les résultats publiés côte à côte.'), action: onOpenCompare },
    { icon: PlusSquare, title: t(lang, 'Build your own chart', 'Créer votre graphique'), text: t(lang, 'Select a measure, organizations and an employee group.', 'Choisir un indicateur, des organisations et un groupe.'), action: () => onSelectView('builder') },
    { icon: BarChart3, title: t(lang, 'Explore relationships', 'Explorer les relations'), text: t(lang, 'Look at how published organizational results vary together.', 'Examiner comment les résultats publiés des organisations varient ensemble.'), action: () => onSelectView('matrix') },
    { icon: Building2, title: t(lang, 'Published branch results', 'Résultats publiés par direction'), text: t(lang, 'Explore branch results where published.', 'Explorer les résultats par direction lorsqu’ils sont publiés.'), action: () => onSelectView('branches') },
    { icon: Compass, title: t(lang, 'Published results over time', 'Résultats publiés au fil du temps'), text: t(lang, 'Compare reporting years where measures line up.', 'Comparer les années lorsque les indicateurs le permettent.'), action: () => onSelectView('timelines') },
    { icon: MapPin, title: t(lang, 'Data sources', 'Sources de données'), text: t(lang, 'Find the original sources used in this release.', 'Consulter les sources d’origine utilisées dans cette version.'), action: () => onSelectView('datasets') },
  ];
  return (
    <div className="space-y-6">
      <PublicServiceQuadrantMap
        departments={allDepartments}
        identityGroup={filters.identityGroup}
        year={filters.year}
        lang={lang}
        onChangeIdentityGroup={(identityGroup) => onChangeFilters({ identityGroup })}
        onOpenDepartment={onOpenDepartment}
      />
      <section className="gc-card p-5 space-y-4" aria-labelledby="hub-published-tools">
        <div>
          <h2 id="hub-published-tools" className="text-lg font-bold">{t(lang, 'Explore the published evidence', 'Explorer les données publiées')}</h2>
          <p className="text-sm">{t(lang, 'Each tool below uses the verified data available in this release.', 'Chaque outil ci-dessous utilise les données vérifiées disponibles dans cette version.')}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ icon: Icon, title, text, action }) => (
            <button key={title} type="button" onClick={action} className="text-left p-4 rounded-lg border border-[#b9cad8] bg-[#f7fafd] hover:bg-[#eaf3fb] hover:border-[#2D6099] cursor-pointer space-y-1.5">
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm">{text}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="gc-card p-5 space-y-4" aria-labelledby="survey-reporting">
        <h2 id="survey-reporting" className="text-lg font-bold">{t(lang, 'Reporting workplace discrimination', 'Signalement de la discrimination au travail')}</h2>
        <p className="text-sm">{t(lang, '2024 Public Service Employee Survey. These two questions were asked of different populations. Neither chart shows how many complaints were filed.', 'Sondage auprès des fonctionnaires fédéraux de 2024. Ces deux questions visaient des populations différentes. Aucun graphique ne montre le nombre de plaintes déposées.')}</p>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="min-w-0 rounded-lg border border-[#b9cad8] p-3">
            <h3 className="font-semibold">{t(lang, 'Reasons respondents did not file a formal complaint', 'Raisons pour lesquelles des répondants n’ont pas déposé de plainte officielle')}</h3>
            <label className="block font-semibold" htmlFor="reasons-group">{t(lang, 'Employee group', 'Groupe d’employés')}</label>
            <select id="reasons-group" value={reasonGroup} onChange={event => setReasonGroup(event.target.value as SilenceGroupKey)} className="max-w-full border rounded p-2">
              <option value="rac">{t(lang, 'Racialized employees', 'Employés racisés')}</option>
              <option value="black">{t(lang, 'Black employees', 'Employés noirs')}</option>
              <option value="lgbt">{t(lang, '2SLGBTQIA+ employees', 'Employés 2ELGBTQIA+')}</option>
              <option value="trans">{t(lang, 'Trans and non-binary employees', 'Employés trans et non binaires')}</option>
              <option value="nonRac">{t(lang, 'Non-racialized employees', 'Employés non racisés')}</option>
            </select>
            {evidence.topReasons.length ? <>
              <D3SilenceReasonsChart data={evidence} lang={lang} />
              <details><summary>{t(lang, 'Show chart values', 'Afficher les valeurs du graphique')}</summary><ul>
                {evidence.topReasons.map(row => <li key={row.code}>{lang === 'fr' ? row.labelFr : row.labelEn}: {fmt(row.pct)}</li>)}
              </ul></details>
            </> : <p>{t(lang, 'Not published for this group.', 'Non publié pour ce groupe.')}</p>}
          </div>
          <div className="min-w-0 rounded-lg border border-[#b9cad8] p-3">
            <h3 className="font-semibold">{t(lang, 'Respondents who felt safe starting a formal complaint', 'Répondants qui se sentaient en sécurité pour déposer une plainte officielle')}</h3>
            {evidence.complaintSafetyByGroup.length ? <>
              <D3ComplaintSafetyChart data={evidence} lang={lang} />
              <details><summary>{t(lang, 'Show chart values', 'Afficher les valeurs du graphique')}</summary><ul>
                <li>{t(lang, 'Overall', 'Ensemble')}: {evidence.overallSafeComplainPct === null ? t(lang, 'Not published', 'Non publié') : fmt(evidence.overallSafeComplainPct)}</li>
                {evidence.complaintSafetyByGroup.map(row => <li key={row.id}>{lang === 'fr' ? row.labelFr : row.labelEn}: {fmt(row.safeComplainPct)}</li>)}
              </ul></details>
            </> : <p>{t(lang, 'Not published.', 'Non publié.')}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
