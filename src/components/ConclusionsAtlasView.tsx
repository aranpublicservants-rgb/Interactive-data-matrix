import { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp, ExternalLink, Search } from 'lucide-react';
import {
  DepartmentRecord,
  GcEquitySnapshot,
  IdentityGroupKey,
  Language,
  PlainConclusion,
  SmartInsight,
} from '../types/equity';
import { t } from '../utils/i18n';

interface ConclusionsAtlasViewProps {
  snapshot: GcEquitySnapshot;
  departments: DepartmentRecord[];
  conclusions: PlainConclusion[];
  identityGroup: IdentityGroupKey;
  lang: Language;
  onAction: (action: NonNullable<SmartInsight['action']>) => void;
  onOpenDepartment: (deptId: string) => void;
}

type WordsAxisX = 'cta_actions' | 'plan_targets';
type WordsAxisY = 'cta_rep_chg' | 'pses_q65' | 'yoy_q52';

const SHORT_LABEL_MAP: Record<string, string> = {
  'Correctional Service Canada': 'CSC',
  'Canada Border Services Agency': 'CBSA',
  'Employment and Social Development Canada': 'ESDC',
  'Public Services and Procurement Canada': 'PSPC',
  'Immigration, Refugees and Citizenship Canada': 'IRCC',
  'Immigration and Refugee Board of Canada': 'IRB',
  'Shared Services Canada': 'SSC',
  'Environment and Climate Change Canada': 'ECCC',
  'Fisheries and Oceans Canada': 'DFO',
  'Innovation, Science and Economic Development Canada': 'ISED',
  'Global Affairs Canada': 'GAC',
  'National Defence': 'DND',
  'Health Canada': 'HC',
  'Public Health Agency of Canada': 'PHAC',
  'Canada Revenue Agency': 'CRA',
  'Department of Justice Canada': 'Justice',
  'Treasury Board of Canada Secretariat': 'TBS',
  'Canadian Heritage': 'PCH',
  'Statistics Canada': 'StatCan',
  'Royal Canadian Mounted Police (public service employees)': 'RCMP (PS)',
  'Indigenous Services Canada': 'ISC',
  'Crown-Indigenous Relations and Northern Affairs Canada': 'CIRNAC',
  'Transport Canada': 'TC',
  'Natural Resources Canada': 'NRCan',
  'Agriculture and Agri-Food Canada': 'AAFC',
  'Veterans Affairs Canada': 'VAC',
  'Public Safety Canada': 'PS',
  'Public Prosecution Service of Canada': 'PPSC',
  'Privy Council Office': 'PCO',
  'Library and Archives Canada': 'LAC',
  'Department of Finance Canada': 'Finance',
  'Canadian Space Agency': 'CSA',
  'Courts Administration Service': 'CAS',
  'Public Service Commission of Canada': 'PSC',
  'Canadian Radio-television and Telecommunications Commission': 'CRTC',
  'Administrative Tribunals Support Service of Canada': 'ATSSC',
  'Canada School of Public Service': 'CSPS',
  'Atlantic Canada Opportunities Agency': 'ACOA',
  'Impact Assessment Agency of Canada': 'IAAC',
  'Canadian Grain Commission': 'CGC',
  'Parole Board of Canada': 'PBC',
  'Women and Gender Equality Canada': 'WAGE',
  'Canada Economic Development for Quebec Regions': 'CED',
  'Canadian Transportation Agency': 'CTA',
  'Canadian Human Rights Commission': 'CHRC',
  'Federal Economic Development Agency for Southern Ontario': 'FedDev ON',
  'Federal Economic Development Agency for Northern Ontario': 'FedNor',
  'Transportation Safety Board of Canada': 'TSB',
  'Office of the Commissioner of Official Languages': 'OCOL',
  'Office of the Secretary to the Governor General': 'OSGG',
  'Veterans Review and Appeal Board': 'VRAB',
  'Canadian Northern Economic Development Agency': 'CanNor',
  'Canadian Dairy Commission': 'CDC',
  'Patented Medicine Prices Review Board Canada': 'PMPRB',
  'Office of the Commissioner for Federal Judicial Affairs Canada': 'FJA',
  'Accessibility Standards Canada': 'ASC',
  'Military Grievances External Review Committee': 'MGERC',
  'Canadian Intergovernmental Conference Secretariat': 'CICS',
  'Office of the Public Sector Integrity Commissioner of Canada': 'PSIC',
  'Office of the Commissioner of Lobbying of Canada': 'OCL',
  'International Joint Commission': 'IJC',
  'Military Police Complaints Commission of Canada': 'MPCC',
  'Copyright Board Canada': 'Copyright Bd',
  'Secretariat of the National Security and Intelligence Committee of Parliamentarians': 'NSICOP',
  'Canadian Food Inspection Agency': 'CFIA',
  'National Research Council Canada': 'NRC',
  'Parks Canada': 'Parks',
  'Elections Canada': 'Elections',
};

function shortName(d: DepartmentRecord): string {
  if (d.acronym) return d.acronym;
  if (SHORT_LABEL_MAP[d.name]) return SHORT_LABEL_MAP[d.name];
  const cleaned = d.name.replace(/^Office of the\s+/i, '').replace(/\s+of Canada$/i, '');
  const words = cleaned.split(/\s+/);
  return words.length <= 2 ? cleaned : words.map((w) => w[0]).join('').toUpperCase();
}

export function ConclusionsAtlasView({
  snapshot,
  departments,
  conclusions,
  identityGroup,
  lang,
  onAction,
  onOpenDepartment,
}: ConclusionsAtlasViewProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical'>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    'conc-1-linked-barriers': true,
  });
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [xMode, setXMode] = useState<WordsAxisX>('cta_actions');
  const [yMode, setYMode] = useState<WordsAxisY>('cta_rep_chg');
  const [hoveredDeptId, setHoveredDeptId] = useState<string | null>(null);
  const [catalogueDomain, setCatalogueDomain] = useState<string>('All');
  const [catalogueQuery, setCatalogueQuery] = useState<string>('');

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const visibleConclusions = useMemo(
    () =>
      severityFilter === 'critical'
        ? conclusions.filter((c) => c.severity === 'critical')
        : conclusions,
    [conclusions, severityFilter]
  );

  // Words vs. Results Quadrant Data
  const quadrantPoints = useMemo(() => {
    return departments
      .map((d) => {
        const xVal =
          xMode === 'cta_actions'
            ? d.cta?.totalActions ?? null
            : d.plan2026?.indicatorTargets ?? null;
        let yVal: number | null = null;
        if (yMode === 'cta_rep_chg') {
          if (identityGroup === 'ind') yVal = d.cta?.chgIndigenous2125 ?? null;
          else if (identityGroup === 'pwd') yVal = d.cta?.chgDisability2125 ?? null;
          else if (identityGroup === 'black') yVal = d.cta?.chgBlack2125 ?? null;
          else yVal = d.cta?.chgVisibleMin2125 ?? null;
        } else if (yMode === 'pses_q65') {
          yVal = d.psesAll?.Q65 ?? null;
        } else {
          yVal = d.cta?.yoyQ52 ?? null;
        }
        if (xVal === null || yVal === null) return null;
        return { dept: d, x: xVal, y: yVal };
      })
      .filter((p): p is { dept: DepartmentRecord; x: number; y: number } => p !== null);
  }, [departments, xMode, yMode, identityGroup]);

  const catalogue = snapshot.datasetCatalogue || [];
  const domains = useMemo(
    () => ['All', ...new Set(catalogue.map((c) => c.domain))],
    [catalogue]
  );
  const filteredCatalogue = useMemo(() => {
    const q = catalogueQuery.trim().toLowerCase();
    return catalogue.filter((c) => {
      if (catalogueDomain !== 'All' && c.domain !== catalogueDomain) return false;
      if (q && !`${c.titleEn} ${c.titleFr} ${c.domain} ${c.period}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [catalogue, catalogueDomain, catalogueQuery]);

  // Quadrant SVG geometry
  const svgW = 680;
  const svgH = 320;
  const pad = { top: 24, right: 24, bottom: 44, left: 54 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;

  const xs = quadrantPoints.map((p) => p.x);
  const ys = quadrantPoints.map((p) => p.y);
  const minX = xs.length ? Math.min(...xs) - 1 : 0;
  const maxX = xs.length ? Math.max(...xs) + 1 : 20;
  const minY = ys.length ? Math.min(...ys) - 1.5 : -10;
  const maxY = ys.length ? Math.max(...ys) + 1.5 : 15;
  const midX = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 10;
  const midY = ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : 0;

  const sx = (v: number) => pad.left + ((v - minX) / Math.max(1, maxX - minX)) * plotW;
  const sy = (v: number) => pad.top + plotH - ((v - minY) / Math.max(1, maxY - minY)) * plotH;

  const hoveredPoint = quadrantPoints.find((p) => p.dept.id === (hoveredDeptId ?? selectedDeptId)) || null;

  const yAxisTitle =
    yMode === 'cta_rep_chg'
      ? t(lang, 'Actual 2021–2025 Workforce Share Change (pts)', 'Variation réelle de représentation 2021–2025 (pts)')
      : yMode === 'pses_q65'
      ? t(lang, '2024 Workplace Discrimination Rate (%)', 'Taux de discrimination au travail 2024 (%)')
      : t(lang, 'Change in positive responses on the Call to Action, 2022 to 2024 (pts)', 'Variation des réponses positives sur l’Appel à l’action, de 2022 à 2024 (pts)');

  const xAxisTitle =
    xMode === 'cta_actions'
      ? t(lang, 'Call to Action Equity Action Areas Reported (of 19)', 'Domaines d’action déclarés dans l’Appel à l’action (sur 19)')
      : t(lang, 'Measurable Equity Targets in 2026–27 Departmental Plan', 'Indicateurs d’équité dans le plan ministériel 2026–2027');

  const higherYIsGood = yMode !== 'pses_q65';

  const representationGroup = identityGroup === 'ind'
    ? t(lang, 'Indigenous employees', 'personnel autochtone')
    : identityGroup === 'pwd'
    ? t(lang, 'employees with disabilities', 'personnel en situation de handicap')
    : identityGroup === 'black'
    ? t(lang, 'Black employees', 'personnel noir')
    : t(lang, 'racialized employees', 'personnel racisé');
  const comparisonScope = yMode === 'cta_rep_chg'
    ? t(lang, `The representation figures shown are for ${representationGroup}. Only Indigenous, disability and Black selections change this chart to that group; other selections show racialized employees.`,
      `Les chiffres de représentation affichés portent sur le ${representationGroup}. Seules les sélections du personnel autochtone, en situation de handicap ou noir changent le groupe affiché. Les autres sélections affichent le personnel racisé.`)
    : yMode === 'pses_q65'
    ? t(lang, 'The discrimination result is for all survey respondents, regardless of the group filter.',
      'Le résultat sur la discrimination porte sur l’ensemble des répondants, quel que soit le groupe sélectionné.')
    : t(lang, 'The chart shows how positive responses to the question about the impact of the Call to Action changed from 2022 to 2024.',
      'Le graphique montre l’évolution, de 2022 à 2024, des réponses positives à la question sur l’incidence de l’Appel à l’action.');

  return (
    <div className="space-y-6">
      {/* Section 2: Words vs. Results Interactive Quadrant Bubble Map */}
      <section className="gc-card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#d3e1ed] space-y-3 bg-[#f1f6f9]/70">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#173044]">
                {t(
                  lang,
                  'Compare equity commitments and results',
                  'Comparer les engagements en matière d’équité et les résultats'
                )}
              </h2>
              <p className="mt-0.5 text-xs text-[#486174]">
                {t(
                  lang,
                  'Each dot is a federal organization. Dot size reflects workforce size. The chart puts reported commitments and results side by side. It cannot show whether the commitments caused the results.',
                  'Chaque point représente une organisation fédérale. Sa taille reflète celle de l’effectif. Le graphique présente les engagements déclarés et les résultats côte à côte, sans établir de lien de cause à effet.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5 text-[#2d4d65]">
              <span>{t(lang, 'Written pledges (horizontal):', 'Engagements (horizontal) :')}</span>
              <select
                value={xMode}
                onChange={(e) => setXMode(e.target.value as WordsAxisX)}
                className="bg-white border border-[#b9cad8] rounded px-2 py-1 text-xs font-medium text-[#173044] cursor-pointer"
              >
                <option value="cta_actions">
                  {t(lang, 'Call to Action Initiatives (2021–24)', 'Mesures Appel à l’action (2021–24)')}
                </option>
                <option value="plan_targets">
                  {t(lang, '2026–27 Plan Measurable Targets', 'Cibles du plan 2026–2027')}
                </option>
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-[#2d4d65]">
              <span>{t(lang, 'Measured result (vertical):', 'Résultat mesuré (vertical) :')}</span>
              <select
                value={yMode}
                onChange={(e) => setYMode(e.target.value as WordsAxisY)}
                className="bg-white border border-[#b9cad8] rounded px-2 py-1 text-xs font-medium text-[#173044] cursor-pointer"
              >
                <option value="cta_rep_chg">
                  {t(lang, '2021–2025 Workforce Share Growth (pts)', 'Croissance de représentation 2021–25 (pts)')}
                </option>
                <option value="pses_q65">
                  {t(lang, '2024 Workplace Discrimination (%)', 'Discrimination au travail 2024 (%)')}
                </option>
                <option value="yoy_q52">
                  {t(lang, 'Positive responses on the Call to Action, 2022 to 2024 (pts)', 'Réponses positives sur l’Appel à l’action (pts)')}
                </option>
              </select>
            </label>
          </div>
          <p className="text-xs text-[#486174]" aria-live="polite">{comparisonScope}</p>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {quadrantPoints.length < 4 ? (
            <p className="py-10 text-center text-xs text-[#486174]">
              {t(
                lang,
                'Broaden the sector or search filter to compare at least 4 departments in this quadrant map.',
                'Élargissez les filtres pour comparer au moins 4 ministères.'
              )}
            </p>
          ) : (
            <>
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto max-h-[340px] select-none"
                role="img"
                aria-label={t(lang, 'Equity commitments and results by organization', 'Engagements en matière d’équité et résultats par organisation')}
              >
                {/* Quadrant shading — ARAN soft blue for stronger outcomes, soft crimson for weaker */}
                <rect
                  x={sx(midX)}
                  y={pad.top}
                  width={Math.max(0, pad.left + plotW - sx(midX))}
                  height={Math.max(0, sy(midY) - pad.top)}
                  fill={higherYIsGood ? '#eaf3fb' : '#fbf2f3'}
                />
                <rect
                  x={pad.left}
                  y={sy(midY)}
                  width={Math.max(0, sx(midX) - pad.left)}
                  height={Math.max(0, pad.top + plotH - sy(midY))}
                  fill={higherYIsGood ? '#fbf2f3' : '#eaf3fb'}
                />

                {/* Plot border */}
                <rect
                  x={pad.left}
                  y={pad.top}
                  width={plotW}
                  height={plotH}
                  fill="none"
                  stroke="#b9cad8"
                  strokeWidth="1"
                />

                {/* Average quadrant dividers */}
                <line
                  x1={sx(midX)}
                  y1={pad.top}
                  x2={sx(midX)}
                  y2={pad.top + plotH}
                  stroke="#7a91a3"
                  strokeDasharray="4 3"
                  strokeWidth="1"
                />
                <line
                  x1={pad.left}
                  y1={sy(midY)}
                  x2={pad.left + plotW}
                  y2={sy(midY)}
                  stroke="#7a91a3"
                  strokeDasharray="4 3"
                  strokeWidth="1"
                />

                {/* Plain-language quadrant labels */}
                <text x={pad.left + 8} y={pad.top + 14} className="fill-[#486174] text-[10px] font-medium">
                  {higherYIsGood
                    ? t(lang, 'Fewer pledges, stronger gains', 'Moins de promesses, bons gains')
                    : t(lang, 'Fewer pledges, higher discrimination', 'Moins de promesses, forte discrimination')}
                </text>
                <text
                  x={pad.left + plotW - 8}
                  y={pad.top + 14}
                  textAnchor="end"
                  className={`text-[10px] font-semibold ${higherYIsGood ? 'fill-[#0a5795]' : 'fill-[#9c3442]'}`}
                >
                  {higherYIsGood
                    ? t(lang, 'High pledges & stronger gains', 'Forts engagements et bons gains')
                    : t(lang, 'High pledges, yet high discrimination', 'Forts engagements, mais forte discrimination')}
                </text>
                <text
                  x={pad.left + 8}
                  y={pad.top + plotH - 8}
                  className={`text-[10px] font-medium ${higherYIsGood ? 'fill-[#9c3442]' : 'fill-[#0a5795]'}`}
                >
                  {higherYIsGood
                    ? t(lang, 'Fewer pledges & slower gains', 'Moins de promesses, gains lents')
                    : t(lang, 'Fewer pledges & lower discrimination', 'Moins de promesses, faible discrimination')}
                </text>
                <text
                  x={pad.left + plotW - 8}
                  y={pad.top + plotH - 8}
                  textAnchor="end"
                  className="fill-[#486174] text-[10px] font-medium"
                >
                  {higherYIsGood
                    ? t(lang, 'High pledges, slower gains', 'Forts engagements, gains lents')
                    : t(lang, 'High pledges & lower discrimination', 'Forts engagements, faible discrimination')}
                </text>

                {/* Axis labels */}
                <text
                  x={pad.left + plotW / 2}
                  y={svgH - 8}
                  textAnchor="middle"
                  className="fill-[#173044] text-[11px] font-medium"
                >
                  {xAxisTitle}
                </text>
                <text
                  x={14}
                  y={pad.top + plotH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
                  className="fill-[#173044] text-[11px] font-medium"
                >
                  {yAxisTitle}
                </text>

                {/* Bubbles */}
                {quadrantPoints.map((pt) => {
                  const cx = sx(pt.x);
                  const cy = sy(pt.y);
                  const r = pt.dept.employees
                    ? Math.max(4.5, Math.min(11, 4 + Math.sqrt(pt.dept.employees) / 34))
                    : 5;
                  const isGoodQuadrant = higherYIsGood ? pt.y >= midY : pt.y <= midY;
                  const isHover = hoveredDeptId === pt.dept.id;
                  const isLargeOrExtreme =
                    (pt.dept.employees ?? 0) >= 16000 ||
                    Math.abs(pt.y - midY) > (maxY - minY) * 0.34;
                  const flipLeft = cx > pad.left + plotW * 0.78;
                  return (
                    <g
                      key={pt.dept.id}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredDeptId(pt.dept.id)}
                      onMouseLeave={() => setHoveredDeptId(null)}
                      onClick={() => onOpenDepartment(pt.dept.id)}
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHover ? r + 2 : r}
                        fill={isGoodQuadrant ? '#2D6099' : '#B23844'}
                        fillOpacity={isHover ? 0.95 : 0.72}
                        stroke="#FFFFFF"
                        strokeWidth="1.2"
                      />
                      {(isHover || isLargeOrExtreme) && (
                        <text
                          x={flipLeft ? cx - r - 4 : cx + r + 4}
                          y={cy + 3.5}
                          textAnchor={flipLeft ? 'end' : 'start'}
                          className="fill-[#173044] text-[10px] font-semibold pointer-events-none"
                        >
                          {shortName(pt.dept)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-0 flex-1 text-sm font-semibold">
                  {t(lang, 'Choose an organization', 'Choisir une organisation')}
                  <select value={quadrantPoints.some((p) => p.dept.id === selectedDeptId) ? selectedDeptId ?? '' : ''}
                    onChange={(e) => setSelectedDeptId(e.target.value || null)}
                    className="mt-1 block min-h-11 w-full rounded-md border border-[#829ab0] bg-white px-2 text-sm font-normal">
                    <option value="">{t(lang, 'Select an organization', 'Sélectionner une organisation')}</option>
                    {quadrantPoints.map(({ dept }) => <option key={dept.id} value={dept.id}>{lang === 'fr' ? dept.nameFr : dept.name}</option>)}
                  </select>
                </label>
                {hoveredPoint && <button type="button" onClick={() => onOpenDepartment(hoveredPoint.dept.id)}
                  className="min-h-11 rounded-md border border-[#829ab0] bg-white px-2 text-sm font-semibold text-[#0A5795]">
                  {t(lang, 'Open organization profile', 'Ouvrir le profil de l’organisation')}
                </button>}
              </div>
              <div aria-live="polite" className="px-3 py-2 bg-[#f1f6f9] border border-[#d3e1ed] rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
                {hoveredPoint ? (
                  <>
                    <span className="font-semibold text-[#173044]">
                      {lang === 'fr' ? hoveredPoint.dept.nameFr : hoveredPoint.dept.name}
                      {hoveredPoint.dept.employees
                        ? ` · ${hoveredPoint.dept.employees.toLocaleString()} ${t(lang, 'staff', 'empl.')}`
                        : ''}
                    </span>
                    <span className="font-mono text-[#173044] tabular-nums">
                      {t(lang, 'Written pledges:', 'Engagements :')} <strong>{hoveredPoint.x}</strong> ·{' '}
                      {t(lang, 'Measured outcome:', 'Résultat :')}{' '}
                      <strong>
                        {hoveredPoint.y > 0 && yMode !== 'pses_q65' ? '+' : ''}
                        {hoveredPoint.y}
                        {yMode === 'pses_q65' ? '%' : ` ${t(lang, 'pts', 'pts')}`}
                      </strong>
                    </span>
                  </>
                ) : (
                  <span className="text-[#486174]">
                    {t(
                      lang,
                      `Showing ${quadrantPoints.length} organizations. Choose an organization for its exact values. The dashed lines show the average of the displayed organizations.`,
                      `${quadrantPoints.length} organisations affichées. Choisissez une organisation pour voir ses valeurs. Les lignes pointillées indiquent les moyennes des organisations affichées.`
                    )}
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      <details className="gc-card overflow-hidden">
        <summary className="min-h-11 cursor-pointer px-4 py-3 font-semibold text-[#0A5795]">{t(lang, 'Read the findings', 'Lire les constats')}</summary>
      {/* Section 1: Plain-Language Conclusions */}
      <section className="gc-card-accent overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#d3e1ed] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 bg-[#f1f6f9]/70">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#173044]">
              {t(
                lang,
                'Findings from the selected data',
                'Constats tirés des données sélectionnées'
              )}
            </h2>
            <p className="mt-1 text-xs text-[#486174] max-w-2xl">
              {t(
                lang,
                'These findings update when you change the filters. Open a finding to see which source it uses.',
                'Les constats changent selon les filtres. Ouvrez un constat pour voir sa source.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#eaf3fb] border border-[#b9cad8] rounded-md self-start sm:shrink-0">
            <button
              type="button"
              onClick={() => setSeverityFilter('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${
                severityFilter === 'all'
                  ? 'bg-[#2D6099] text-white font-semibold'
                  : 'text-[#2d4d65] hover:text-[#173044]'
              }`}
            >
              {t(lang, `All (${conclusions.length})`, `Toutes (${conclusions.length})`)}
            </button>
            <button
              type="button"
              onClick={() => setSeverityFilter('critical')}
              className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${
                severityFilter === 'critical'
                  ? 'bg-[#B23844] text-white font-semibold'
                  : 'text-[#2d4d65] hover:text-[#173044]'
              }`}
            >
              {t(lang, 'Most Urgent', 'Plus urgentes')}
            </button>
          </div>
        </div>

        <ol className="divide-y divide-[#d3e1ed]">
          {visibleConclusions.map((c) => {
            const sevColor =
              c.severity === 'critical'
                ? 'text-[#9c3442] font-semibold'
                : c.severity === 'elevated'
                ? 'text-[#0a5795] font-semibold'
                : 'text-[#486174] font-semibold';
            return (
              <li key={c.id} className="p-4 sm:p-5 hover:bg-[#f1f6f9]/70 transition-colors">
                <div className="flex items-start gap-3.5">
                  <span className="font-mono text-sm font-bold text-[#2D6099] tabular-nums shrink-0 pt-0.5">
                    {String(c.number).padStart(2, '0')}
                  </span>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-[11px] font-medium text-[#486174]">
                        <span className={sevColor}>
                          {c.severity === 'critical'
                            ? t(lang, 'Key Barrier', 'Obstacle majeur')
                            : c.severity === 'elevated'
                            ? t(lang, 'Clear Pattern', 'Tendance nette')
                            : t(lang, 'Notable Finding', 'Constat notable')}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{lang === 'fr' ? c.domainFr : c.domain}</span>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#173044] tabular-nums">
                        {c.keyNumber}
                      </span>
                    </div>

                    <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#173044] leading-snug">
                      {lang === 'fr' ? c.titleFr : c.title}
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-0.5 text-xs leading-relaxed">
                      <div>
                        <span className="font-semibold text-[#173044]">
                          {t(lang, 'What the numbers show: ', 'Ce que disent les chiffres : ')}
                        </span>
                        <span className="text-[#2d4d65]">
                          {lang === 'fr' ? c.whatItShowsFr : c.whatItShows}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-[#173044]">
                          {t(lang, 'Plain-language takeaway: ', 'Conclusion pratique : ')}
                        </span>
                        <span className="text-[#2d4d65]">
                          {lang === 'fr' ? c.whyItMattersFr : c.whyItMatters}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 text-[11px] text-[#486174]">
                      <div className="flex flex-wrap items-center gap-3">
                        <span>
                          {t(lang, 'Evidence: ', 'Sources : ')}
                          {lang === 'fr' ? c.datasetSourceFr : c.datasetSource}
                        </span>
                        {(c.rootCause || c.forecast2030 || c.whatWorks) && (
                          <button
                            type="button"
                            onClick={() => toggleExpand(c.id)}
                            aria-expanded={Boolean(expandedIds[c.id])}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0a5795] hover:text-[#083c6b] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            <span>
                              {expandedIds[c.id]
                                ? t(lang, 'Hide deep dive', 'Masquer l’analyse')
                                : t(lang, 'Deep dive: root cause, 2030 outlook & what works', 'Analyse : causes, 2030 et solutions')}
                            </span>
                            {expandedIds[c.id] ? (
                              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>

                      {c.action && (
                        <button
                          type="button"
                          onClick={() => onAction(c.action!)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0a5795] hover:text-[#083c6b] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          <span>{lang === 'fr' ? c.action.labelFr : c.action.label}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {expandedIds[c.id] && (c.rootCause || c.forecast2030 || c.whatWorks) && (
                      <div className="mt-2.5 p-3.5 rounded-md bg-[#eaf3fb]/65 border border-[#d3e1ed] space-y-2.5 text-xs">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 leading-relaxed">
                          {c.rootCause && (
                            <div>
                              <div className="text-[11px] font-bold uppercase tracking-wide text-[#173044]">
                                {t(lang, 'Why this happens', 'Causes profondes')}
                              </div>
                              <p className="mt-0.5 text-[#2d4d65]">
                                {lang === 'fr' ? c.rootCauseFr : c.rootCause}
                              </p>
                            </div>
                          )}
                          {c.forecast2030 && (
                            <div>
                              <div className="text-[11px] font-bold uppercase tracking-wide text-[#9c3442]">
                                {t(lang, '2030 Predictive Outlook', 'Perspective 2030')}
                              </div>
                              <p className="mt-0.5 text-[#2d4d65]">
                                {lang === 'fr' ? c.forecast2030Fr : c.forecast2030}
                              </p>
                            </div>
                          )}
                          {c.whatWorks && (
                            <div>
                              <div className="text-[11px] font-bold uppercase tracking-wide text-[#0a5795]">
                                {t(lang, 'What actually works', 'Ce qui fonctionne')}
                              </div>
                              <p className="mt-0.5 text-[#2d4d65]">
                                {lang === 'fr' ? c.whatWorksFr : c.whatWorks}
                              </p>
                            </div>
                          )}
                        </div>

                        {c.affectedDepts && c.affectedDepts.length > 0 && (
                          <div className="pt-2 border-t border-[#d3e1ed] flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold text-[#173044]">
                              {t(lang, 'Most affected in current filter:', 'Plus touchés (filtre actif) :')}
                            </span>
                            {c.affectedDepts.map((ad) => (
                              <button
                                key={ad.id}
                                type="button"
                                onClick={() => onOpenDepartment(ad.id)}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium bg-white border border-[#b9cad8] hover:border-[#2D6099] rounded text-[#173044] cursor-pointer transition-colors"
                              >
                                <span>{ad.label}</span>
                                <span className="font-mono text-[10.5px] font-bold text-[#9c3442] tabular-nums">
                                  {ad.stat}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>


      </details>
      <details className="gc-card overflow-hidden">
        <summary className="min-h-11 cursor-pointer px-4 py-3 font-semibold text-[#0A5795]">{t(lang, 'Browse the data sources', 'Consulter les sources de données')}</summary>
      {/* Section 3: Complete 20-Dataset GC Equity Atlas Directory */}
      <section className="gc-card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#d3e1ed] space-y-3 bg-[#f1f6f9]/70">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#173044]">
                {t(
                  lang,
                  `Data sources used here (${catalogue.length} Integrated Datasets)`,
                  `Sources de données utilisées ici (${catalogue.length} intégrés)`
                )}
              </h2>
              <p className="mt-0.5 text-xs text-[#486174]">
                {t(
                  lang,
                  'Search the sources listed in this Matrix.',
                  'Recherchez une source dans ce Carrefour.'
                )}
              </p>
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#486174] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={catalogueQuery}
                onChange={(e) => setCatalogueQuery(e.target.value)}
                placeholder={t(lang, 'Filter datasets...', 'Filtrer les données...')}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#b9cad8] rounded-md text-[#173044]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {domains.map((dom) => (
              <button
                key={dom}
                type="button"
                onClick={() => setCatalogueDomain(dom)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                  catalogueDomain === dom
                    ? 'bg-[#2D6099] text-white border-[#2D6099]'
                    : 'bg-white text-[#2d4d65] border-[#b9cad8] hover:border-[#2D6099]'
                }`}
              >
                {dom}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#eaf3fb] border-b border-[#d3e1ed] text-[#173044]">
              <tr>
                <th className="text-left py-2.5 px-4 font-semibold">{t(lang, 'Dataset', 'Jeu de données')}</th>
                <th className="text-left py-2.5 px-3 font-semibold">{t(lang, 'Topic', 'Thème')}</th>
                <th className="text-left py-2.5 px-3 font-semibold">{t(lang, 'Coverage', 'Couverture')}</th>
                <th className="text-left py-2.5 px-3 font-semibold">{t(lang, 'Period', 'Période')}</th>
                <th className="text-right py-2.5 px-4 font-semibold">{t(lang, 'Source', 'Source')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eaf3fb]">
              {filteredCatalogue.map((item) => (
                <tr key={item.id} className="hover:bg-[#f1f6f9]">
                  <td className="py-2.5 px-4 font-medium text-[#173044]">
                    {(lang === 'fr' ? item.titleFr : item.titleEn)
                      .replace(/\bTBS\s+/g, 'Treasury Board ')
                      .replace(/\bPSC\s+/g, 'Public Service Commission ')
                      .replace(/\(PSES Q69\)/g, '(2024 Survey)')
                      .replace(/\(PSES 2024\)/g, '(2024)')
                      .replace(/\bPSES\s+2024\s+/g, '2024 Employee Survey: ')
                      .replace(/\bPSES\s+/g, 'Employee Survey ')
                      .replace(/\(Q65\)/g, '')
                      .replace(/\(DTA\)/g, '')
                      .replace(/\(SNPS 2025\)/g, '(2025)')
                      .replace(/\(EX-01–EX-05\)/g, '(Levels 1 to 5)')
                      .replace(/\bFSWEP\s+/g, 'Federal Student ')
                      .replace(/\(English vs\. French FOL\)/g, '(English vs. French First Official Language)')
                      .replace(/\(SAFF Q69\)/g, '(Sondage 2024)')
                      .replace(/\(SAFF 2024\)/g, '(2024)')
                      .replace(/\bSAFF\s+/g, 'Sondage fédéral ')
                      .replace(/\(OPMA\)/g, '')
                      .replace(/\(SDIP 2025\)/g, '(2025)')
                      .replace(/\s{2,}/g, ' ')
                      .trim()}
                  </td>
                  <td className="py-2.5 px-3 text-[#486174] whitespace-nowrap">{item.domain}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#173044] whitespace-nowrap">
                    {item.records.replace(/\bEX tiers\b/g, 'exec tiers')}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#486174] whitespace-nowrap">
                    {item.period}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#0a5795] hover:text-[#083c6b] hover:underline font-medium"
                    >
                      <span>{t(lang, 'GC Equity', 'Équité-GC')}</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      </details>
      <details className="gc-card overflow-hidden">
        <summary className="min-h-11 cursor-pointer px-4 py-3 font-semibold text-[#0A5795]">{t(lang, 'Explore related tools', 'Explorer les outils connexes')}</summary>
      {/* Spotlight Areas Jump Bar */}
      <section
        aria-label={t(lang, 'Key exploration areas', 'Zones d’exploration prioritaires')}
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <button
          type="button"
          onClick={() => onAction({ type: 'switch_view', label: '', labelFr: '', view: 'bias' })}
          className="gc-card-accent p-3.5 text-left hover:bg-[#f1f6f9] transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#0a5795]">
              {t(lang, '8 Risk Indexes · Driver Model', '8 indices · Modèle de facteurs')}
            </span>
            <ArrowUpRight className="w-4 h-4 text-[#0a5795] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
          </div>
          <div className="mt-1 font-display text-sm font-bold text-[#173044]">
            {t(lang, 'Patterns across measures', 'Tendances dans les données')}
          </div>
          <p className="mt-0.5 text-xs text-[#486174] leading-snug">
            {t(
              lang,
              'Spot representation illusions, size-adjusted gaps, silencing pressure, and 4-tier action triage.',
              'Repérez l’illusion de représentation, le silence forcé, les écarts ajustés et les 4 niveaux d’action.'
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onAction({ type: 'switch_view', label: '', labelFr: '', view: 'branches' })}
          className="gc-card-alert p-3.5 text-left hover:bg-[#fbf2f3]/60 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#9c3442]">
              {t(lang, '51 Organizations · 1,297 Rows', '51 organismes · 1 297 lignes')}
            </span>
            <ArrowUpRight className="w-4 h-4 text-[#9c3442] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
          </div>
          <div className="mt-1 font-display text-sm font-bold text-[#173044]">
            {t(lang, 'Compare branches', 'Comparer les directions')}
          </div>
          <p className="mt-0.5 text-xs text-[#486174] leading-snug">
            {t(
              lang,
              'Search all 1,297 branch alerts where discrimination spikes far above department averages.',
              'Explorez les 1 297 alertes par direction où la discrimination dépasse la moyenne.'
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onAction({ type: 'switch_view', label: '', labelFr: '', view: 'barriers' })}
          className="gc-card-accent p-3.5 text-left hover:bg-[#f1f6f9] transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#0a5795]">
              {t(lang, '68+ Intersectional Profiles', '68+ profils intersectionnels')}
            </span>
            <ArrowUpRight className="w-4 h-4 text-[#0a5795] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
          </div>
          <div className="mt-1 font-display text-sm font-bold text-[#173044]">
            {t(lang, 'Identity & Subgroup Deep Dives', 'Identités et sous-groupes')}
          </div>
          <p className="mt-0.5 text-xs text-[#486174] leading-snug">
            {t(
              lang,
              'Explore 68 intersectional groups, 15 disability types, 10 racialized and 12 2SLGBTQIA+ groups.',
              'Explorez 68 groupes intersectionnels, 15 types de handicap et sous-groupes.'
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onAction({ type: 'switch_view', label: '', labelFr: '', view: 'predictive' })}
          className="gc-card-accent p-3.5 text-left hover:bg-[#f1f6f9] transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#0a5795]">
              {t(lang, '6 Scenarios · 2017 to 2035', '6 scénarios · 2017 à 2035')}
            </span>
            <ArrowUpRight className="w-4 h-4 text-[#0a5795] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
          </div>
          <div className="mt-1 font-display text-sm font-bold text-[#173044]">
            {t(lang, 'Try scenarios', 'Essayer des scénarios')}
          </div>
          <p className="mt-0.5 text-xs text-[#486174] leading-snug">
            {t(
              lang,
              'Test budget cuts against barrier reforms across any identity group or federal department.',
              'Comparez coupes budgétaires et réformes pour tout groupe ou ministère.'
            )}
          </p>
        </button>
      </section>


      </details>

    </div>
  );
}
