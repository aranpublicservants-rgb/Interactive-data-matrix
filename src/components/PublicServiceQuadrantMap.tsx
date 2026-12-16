import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ExternalLink, Search } from 'lucide-react';
import { DepartmentRecord, IdentityGroupKey, Language } from '../types/equity';
import {
  buildOrganizationQuadrantData,
  ORG_QUADRANT_LENSES,
  OrgQuadrantLensId,
  OrgQuadrantPoint,
  QuadrantKey,
} from '../utils/quadrantMap';
import { getGroupLabel, t } from '../utils/i18n';

interface PublicServiceQuadrantMapProps {
  departments: DepartmentRecord[];
  identityGroup: IdentityGroupKey;
  year: number;
  lang: Language;
  onChangeIdentityGroup: (group: IdentityGroupKey) => void;
  onInspectBranches: (deptId: string) => void;
  onOpenDepartment: (deptId: string) => void;
}

const GROUP_OPTIONS: Array<{ id: IdentityGroupKey; en: string; fr: string }> = [
  { id: 'all', en: 'All employees', fr: 'Tous les employés' },
  { id: 'woman', en: 'Women', fr: 'Femmes' },
  { id: 'ind', en: 'Indigenous employees', fr: 'Employés autochtones' },
  { id: 'pwd', en: 'Employees with disabilities', fr: 'Employés en situation de handicap' },
  { id: 'rac', en: 'Racialized employees', fr: 'Employés racisés' },
  { id: 'black', en: 'Black employees', fr: 'Employés noirs' },
  { id: 'lgbt', en: '2SLGBTQIA+ employees', fr: 'Employés 2ELGBTQIA+' },
];

export function PublicServiceQuadrantMap({
  departments,
  identityGroup,
  year,
  lang,
  onChangeIdentityGroup,
  onInspectBranches,
  onOpenDepartment,
}: PublicServiceQuadrantMapProps) {
  const [lensId, setLensId] = useState<OrgQuadrantLensId>('safety');
  const [selectedDeptId, setSelectedDeptId] = useState<string>('');
  const [hoveredDeptId, setHoveredDeptId] = useState<string | null>(null);
  const [focusedQuadrant, setFocusedQuadrant] = useState<QuadrantKey | null>(null);

  const data = useMemo(
    () => buildOrganizationQuadrantData(departments, lensId, identityGroup, year, lang),
    [departments, lensId, identityGroup, year, lang]
  );

  // Pick a clear default department (prefer Global Affairs Canada or highest-signal bottom-right org with branches)
  useEffect(() => {
    if (data.points.length === 0) return;
    const stillExists = data.points.some((p) => p.deptId === selectedDeptId);
    if (!stillExists) {
      const preferred =
        data.points.find((p) => p.quadrant === 'bottomRight' && p.hasBranchData) ||
        data.points.find((p) => p.quadrant === 'bottomRight') ||
        data.points[0];
      if (preferred) setSelectedDeptId(preferred.deptId);
    }
  }, [data.points, selectedDeptId]);

  const sortedOptions = useMemo(
    () =>
      [...data.points].sort((a, b) =>
        (lang === 'fr' ? a.nameFr : a.nameEn).localeCompare(lang === 'fr' ? b.nameFr : b.nameEn)
      ),
    [data.points, lang]
  );

  const activePoint: OrgQuadrantPoint | null = useMemo(() => {
    const id = hoveredDeptId || selectedDeptId;
    return data.points.find((p) => p.deptId === id) || data.points[0] || null;
  }, [data.points, hoveredDeptId, selectedDeptId]);

  // SVG geometry (compact 16:9 ratio so full 4-quadrant box sits above the fold on desktop)
  const width = 660;
  const height = 360;
  const pad = { top: 24, right: 24, bottom: 48, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const xScale = (val: number) => {
    const span = Math.max(1, data.xMax - data.xMin);
    return pad.left + ((val - data.xMin) / span) * plotW;
  };
  const yScale = (val: number) => {
    const span = Math.max(1, data.yMax - data.yMin);
    return pad.top + plotH - ((val - data.yMin) / span) * plotH;
  };

  const avgX = data.xAvg !== null ? xScale(data.xAvg) : pad.left + plotW / 2;
  const avgY = data.yAvg !== null ? yScale(data.yAvg) : pad.top + plotH / 2;

  const dotRadius = (employees: number | null) => {
    if (!employees || employees <= 0) return 5.5;
    return Math.min(11.5, Math.max(5, 3.8 + Math.log10(employees) * 1.45));
  };

  const quadrantColor = (q: QuadrantKey) => {
    if (q === 'bottomRight') return '#B23844';
    if (q === 'topLeft') return '#2D6099';
    return '#6d8ca6';
  };

  const quadrantOrgs = useMemo(() => {
    if (!focusedQuadrant) return [];
    return data.points
      .filter((p) => p.quadrant === focusedQuadrant)
      .sort((a, b) => b.x - a.x || a.y - b.y);
  }, [data.points, focusedQuadrant]);

  const xTicks = useMemo(() => {
    const mid = Math.round((data.xMin + data.xMax) / 2);
    return [data.xMin, mid, data.xMax];
  }, [data.xMin, data.xMax]);

  const yTicks = useMemo(() => {
    const mid = Math.round((data.yMin + data.yMax) / 2);
    return [data.yMin, mid, data.yMax];
  }, [data.yMin, data.yMax]);

  const groupLabel = getGroupLabel(identityGroup, lang);
  const { lens } = data;

  return (
    <section
      aria-label={t(lang, 'Across the Federal Public Service', 'Dans l’ensemble de la fonction publique fédérale')}
      className="gc-card p-4 sm:p-5 space-y-3.5"
      data-testid="public-service-quadrant-map"
    >
      {/* Clear, Calm Plain-Language Opening */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#0a5795]">
            {t(lang, 'Step 1 · Across the Federal Public Service', 'Étape 1 · Dans l’ensemble de la fonction publique')}
          </span>
          <span className="text-[11px] text-[#486174]">
            {t(
              lang,
              'Independent resource using published Government of Canada data.',
              'Ressource indépendante utilisant des données publiées du gouvernement du Canada.'
            )}
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#173044] tracking-tight text-balance">
          {t(
            lang,
            'Where federal organizations stand at a glance',
            'Portrait global des organisations fédérales'
          )}
        </h1>
        <p className="text-xs sm:text-sm text-[#2d4d65] max-w-4xl leading-relaxed">
          {t(
            lang,
            'Each circle is one federal organization, and the dashed lines mark the federal average. Circles toward the bottom-right show higher rates of negative experiences alongside lower comfort or support, while those toward the top-left show stronger everyday results.',
            'Chaque cercle représente une organisation fédérale et les lignes pointillées indiquent la moyenne fédérale. Les cercles en bas à droite affichent des taux plus élevés d’expériences négatives et un soutien moindre, tandis que ceux en haut à gauche présentent des résultats plus favorables.'
          )}
        </p>
      </div>

      {/* Just 2 Simple Controls + 3 Plain-Language Lenses (NO Sector clutter!) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#173044]">
            {t(lang, 'Who are you checking for?', 'Quel groupe souhaitez-vous consulter ?')}
          </span>
          <select
            value={identityGroup}
            onChange={(e) => onChangeIdentityGroup(e.target.value as IdentityGroupKey)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#b9cad8] rounded-md text-[#173044] cursor-pointer"
          >
            {GROUP_OPTIONS.map((g) => (
              <option key={g.id} value={g.id}>
                {lang === 'fr' ? g.fr : g.en}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#173044]">
            {t(lang, 'Find your organization on the map', 'Repérer votre organisation sur la carte')}
          </span>
          <div className="relative">
            <Search className="w-4 h-4 text-[#486174] absolute left-2.5 top-2.5 pointer-events-none" aria-hidden="true" />
            <select
              value={selectedDeptId}
              onChange={(e) => {
                setSelectedDeptId(e.target.value);
                setFocusedQuadrant(null);
              }}
              aria-label={t(lang, 'Find your organization on the map', 'Repérer votre organisation sur la carte')}
              className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-[#b9cad8] rounded-md text-[#173044] cursor-pointer"
            >
              {sortedOptions.map((o) => (
                <option key={o.deptId} value={o.deptId}>
                  {lang === 'fr' ? o.nameFr : o.nameEn}
                </option>
              ))}
            </select>
          </div>
        </label>
      </div>

      {/* 3 Everyday Comparison Lenses */}
      <div
        role="group"
        aria-label={t(lang, 'Choose what to compare', 'Choisir les mesures à comparer')}
        className="grid grid-cols-1 sm:grid-cols-3 gap-2"
      >
        {ORG_QUADRANT_LENSES.map((item) => {
          const active = item.id === lensId;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setLensId(item.id);
                setFocusedQuadrant(null);
              }}
              className={`px-3 py-2 text-left rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#083c6b] text-white border-[#083c6b]'
                  : 'bg-[#f7fafd] text-[#173044] border-[#b9cad8] hover:border-[#2D6099] hover:bg-[#eaf3fb]'
              }`}
            >
              <div className="text-xs font-bold leading-snug">
                {lang === 'fr' ? item.titleFr : item.titleEn}
              </div>
              <div
                className={`text-[11px] mt-0.5 truncate ${
                  active ? 'text-[#d7e8f8]' : 'text-[#486174]'
                }`}
                title={lang === 'fr' ? item.subtitleFr : item.subtitleEn}
              >
                {lang === 'fr'
                  ? `${item.xLabelFr.replace(' (%)', '')} c. ${item.yLabelFr.replace(' (%)', '').toLowerCase()}`
                  : `${item.xLabelEn.replace(' (%)', '')} vs. ${item.yLabelEn.replace(' (%)', '').toLowerCase()}`}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Visual Split: 4-Quadrant Box (Left) + Calm Selected Organization Card (Right) */}
      {data.points.length === 0 ? (
        <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-xl p-6 text-center text-sm text-[#486174]">
          {t(
            lang,
            'Published organization-level data are not available for both measures under this employee group. Try choosing another group or comparison view above.',
            'Les données publiées par organisation ne sont pas disponibles pour ces deux mesures avec ce groupe. Essayez un autre groupe ou une autre vue ci-dessus.'
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Clean 4-Quadrant SVG Map */}
          <div className="lg:col-span-7 bg-[#f7fafd] border border-[#d3e1ed] rounded-xl p-3 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#486174]">
              <span className="font-semibold text-[#173044]">
                {data.points.length} {t(lang, 'organizations published', 'organisations publiées')} · {groupLabel}
              </span>
              <span className="text-[11px]">
                {t(lang, 'Circle size = workforce size · Click any circle', 'Taille du cercle = effectif · Cliquez un cercle')}
              </span>
            </div>

            <div className="bg-white border border-[#d3e1ed] rounded-lg p-1.5 sm:p-2">
              <svg
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label={t(
                  lang,
                  `Four-quadrant map comparing ${data.points.length} federal organizations on ${lens.xLabelEn} and ${lens.yLabelEn}`,
                  `Carte à quatre quadrants comparant ${data.points.length} organisations fédérales`
                )}
                className="w-full h-auto block select-none"
              >
                {/* 4 Subtle Quadrant Background Boxes */}
                {/* Top-Left: Stronger climate */}
                <rect
                  x={pad.left}
                  y={pad.top}
                  width={Math.max(0, avgX - pad.left)}
                  height={Math.max(0, avgY - pad.top)}
                  fill="#eef6fc"
                  opacity={focusedQuadrant && focusedQuadrant !== 'topLeft' ? 0.35 : 0.85}
                />
                {/* Top-Right: Neutral */}
                <rect
                  x={avgX}
                  y={pad.top}
                  width={Math.max(0, pad.left + plotW - avgX)}
                  height={Math.max(0, avgY - pad.top)}
                  fill="#ffffff"
                />
                {/* Bottom-Left: Neutral */}
                <rect
                  x={pad.left}
                  y={avgY}
                  width={Math.max(0, avgX - pad.left)}
                  height={Math.max(0, pad.top + plotH - avgY)}
                  fill="#ffffff"
                />
                {/* Bottom-Right: Areas needing closer attention */}
                <rect
                  x={avgX}
                  y={avgY}
                  width={Math.max(0, pad.left + plotW - avgX)}
                  height={Math.max(0, pad.top + plotH - avgY)}
                  fill="#fdf2f3"
                  opacity={focusedQuadrant && focusedQuadrant !== 'bottomRight' ? 0.35 : 0.9}
                />

                {/* Outer frame */}
                <rect
                  x={pad.left}
                  y={pad.top}
                  width={plotW}
                  height={plotH}
                  fill="none"
                  stroke="#b9cad8"
                  strokeWidth={1.2}
                />

                {/* Quadrant Corner Captions (Quiet, Non-Judgmental, Factual) */}
                <text
                  x={pad.left + 8}
                  y={pad.top + 15}
                  fill="#0a5795"
                  fontSize="10"
                  fontWeight="700"
                >
                  {lang === 'fr' ? lens.quadrants.topLeft.titleFr : lens.quadrants.topLeft.titleEn}
                </text>
                <text
                  x={pad.left + plotW - 8}
                  y={pad.top + plotH - 9}
                  textAnchor="end"
                  fill="#9c3442"
                  fontSize="10"
                  fontWeight="700"
                >
                  {lang === 'fr' ? lens.quadrants.bottomRight.titleFr : lens.quadrants.bottomRight.titleEn}
                </text>

                {/* Dashed Crosshairs at Exact Federal Average */}
                <line
                  x1={avgX}
                  x2={avgX}
                  y1={pad.top}
                  y2={pad.top + plotH}
                  stroke="#083c6b"
                  strokeWidth={1.5}
                  strokeDasharray="4,4"
                />
                <line
                  x1={pad.left}
                  x2={pad.left + plotW}
                  y1={avgY}
                  y2={avgY}
                  stroke="#083c6b"
                  strokeWidth={1.5}
                  strokeDasharray="4,4"
                />

                {/* Federal Average Axis Tags */}
                {data.xAvg !== null && (
                  <text
                    x={Math.min(pad.left + plotW - 44, Math.max(pad.left + 44, avgX))}
                    y={pad.top - 9}
                    textAnchor="middle"
                    fill="#083c6b"
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    {`${t(lang, 'Fed avg', 'Moy. féd.')}: ${data.xAvg}%`}
                  </text>
                )}
                {data.yAvg !== null && (
                  <text
                    x={pad.left + plotW - 6}
                    y={avgY - 6}
                    textAnchor="end"
                    fill="#083c6b"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {`${t(lang, 'Avg', 'Moy.')} ${data.yAvg}%`}
                  </text>
                )}

                {/* Organization Circles */}
                {data.points.map((pt) => {
                  const cx = xScale(pt.x);
                  const cy = yScale(pt.y);
                  const isSelected = pt.deptId === selectedDeptId;
                  const isHovered = pt.deptId === hoveredDeptId;
                  const isDimmed = focusedQuadrant !== null && pt.quadrant !== focusedQuadrant && !isSelected;
                  const r = dotRadius(pt.employees);
                  const fill = quadrantColor(pt.quadrant);

                  return (
                    <g
                      key={pt.deptId}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredDeptId(pt.deptId)}
                      onMouseLeave={() => setHoveredDeptId(null)}
                      onClick={() => setSelectedDeptId(pt.deptId)}
                    >
                      {isSelected && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={r + 5}
                          fill="none"
                          stroke="#083c6b"
                          strokeWidth={2.5}
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSelected || isHovered ? r + 1.5 : r}
                        fill={fill}
                        fillOpacity={isDimmed ? 0.2 : isSelected || isHovered ? 0.98 : 0.78}
                        stroke={isSelected || isHovered ? '#083c6b' : '#ffffff'}
                        strokeWidth={isSelected ? 2 : 1.2}
                      >
                        <title>
                          {`${lang === 'fr' ? pt.nameFr : pt.nameEn} — ${pt.x}% / ${pt.y}%`}
                        </title>
                      </circle>
                    </g>
                  );
                })}

                {/* Direct Labels for Standout Circles + Always Label Selected Circle */}
                {data.points
                  .filter((pt) => pt.autoLabeled || pt.deptId === selectedDeptId)
                  .map((pt) => {
                    const cx = xScale(pt.x);
                    const cy = yScale(pt.y);
                    const isSelected = pt.deptId === selectedDeptId;
                    const r = dotRadius(pt.employees);
                    const placeLeft = cx > pad.left + plotW * 0.78;
                    const labelX = placeLeft ? cx - r - 6 : cx + r + 6;
                    const labelY = Math.max(pad.top + 26, Math.min(pad.top + plotH - 18, cy + 3));

                    return (
                      <text
                        key={`lbl-${pt.deptId}`}
                        x={labelX}
                        y={labelY}
                        textAnchor={placeLeft ? 'end' : 'start'}
                        fill={isSelected ? '#083c6b' : '#173044'}
                        fontSize={isSelected ? '11.5' : '10'}
                        fontWeight={isSelected ? '800' : '700'}
                        stroke="#ffffff"
                        strokeWidth={3}
                        paintOrder="stroke"
                        className="pointer-events-none"
                      >
                        {pt.shortLabel}
                      </text>
                    );
                  })}

                {/* X-Axis Ticks & Plain Label */}
                {xTicks.map((tv, i) => (
                  <text
                    key={`xt-${i}`}
                    x={xScale(tv)}
                    y={pad.top + plotH + 17}
                    textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}
                    fill="#486174"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {tv}%
                  </text>
                ))}
                <text
                  x={pad.left + plotW / 2}
                  y={height - 10}
                  textAnchor="middle"
                  fill="#173044"
                  fontSize="11.5"
                  fontWeight="700"
                >
                  {lang === 'fr' ? `${lens.xLabelFr} →` : `${lens.xLabelEn} →`}
                </text>

                {/* Y-Axis Ticks & Plain Label */}
                {yTicks.map((tv, i) => (
                  <text
                    key={`yt-${i}`}
                    x={pad.left - 8}
                    y={yScale(tv) + 4}
                    textAnchor="end"
                    fill="#486174"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {tv}%
                  </text>
                ))}
                <text
                  transform={`translate(16, ${pad.top + plotH / 2}) rotate(-90)`}
                  textAnchor="middle"
                  fill="#173044"
                  fontSize="11.5"
                  fontWeight="700"
                >
                  {lang === 'fr' ? `${lens.yLabelFr} ↑` : `${lens.yLabelEn} ↑`}
                </text>
              </svg>
            </div>

            {/* Interactive 4-Quadrant Quick Filter Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
              {(
                [
                  {
                    key: 'bottomRight' as QuadrantKey,
                    dot: '#B23844',
                    shortEn: 'Higher rate · Lower support',
                    shortFr: 'Taux élevé · Soutien moindre',
                  },
                  {
                    key: 'topLeft' as QuadrantKey,
                    dot: '#2D6099',
                    shortEn: 'Lower rate · Higher support',
                    shortFr: 'Taux bas · Soutien élevé',
                  },
                  {
                    key: 'topRight' as QuadrantKey,
                    dot: '#6d8ca6',
                    shortEn: 'Higher rate · Higher support',
                    shortFr: 'Taux élevé · Soutien élevé',
                  },
                  {
                    key: 'bottomLeft' as QuadrantKey,
                    dot: '#6d8ca6',
                    shortEn: 'Lower rate · Lower support',
                    shortFr: 'Taux bas · Soutien moindre',
                  },
                ]
              ).map((q) => {
                const active = focusedQuadrant === q.key;
                const count = data.counts[q.key];
                return (
                  <button
                    key={q.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFocusedQuadrant(active ? null : q.key)}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#083c6b] text-white border-[#083c6b]'
                        : 'bg-white text-[#173044] border-[#d3e1ed] hover:border-[#2D6099]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold tabular-nums">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: active ? '#ffffff' : q.dot }}
                          aria-hidden="true"
                        />
                        {count} {t(lang, 'orgs', 'org.')}
                      </span>
                    </div>
                    <div
                      className={`text-[10.5px] mt-0.5 truncate ${
                        active ? 'text-[#d7e8f8]' : 'text-[#486174]'
                      }`}
                    >
                      {lang === 'fr' ? q.shortFr : q.shortEn}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* When a quadrant box is clicked, show the clickable list of orgs in that box */}
            {focusedQuadrant && quadrantOrgs.length > 0 && (
              <div className="bg-white border border-[#b9cad8] rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#173044]">
                    {lang === 'fr'
                      ? lens.quadrants[focusedQuadrant].titleFr
                      : lens.quadrants[focusedQuadrant].titleEn}{' '}
                    ({quadrantOrgs.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setFocusedQuadrant(null)}
                    className="text-[#0a5795] underline font-semibold cursor-pointer"
                  >
                    {t(lang, 'Show all', 'Tout afficher')}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quadrantOrgs.map((o) => {
                    const isSel = o.deptId === selectedDeptId;
                    return (
                      <button
                        key={o.deptId}
                        type="button"
                        onClick={() => setSelectedDeptId(o.deptId)}
                        className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[#083c6b] text-white border-[#083c6b] font-semibold'
                            : 'bg-[#f7fafd] text-[#173044] border-[#d3e1ed] hover:border-[#2D6099]'
                        }`}
                      >
                        {lang === 'fr' ? o.nameFr : o.nameEn}{' '}
                        <span className="opacity-75 tabular-nums">({o.x}% / {o.y}%)</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Calm Plain-Language Organization Snapshot Card */}
          <div className="lg:col-span-5 bg-white border border-[#b9cad8] rounded-xl p-4 sm:p-5 space-y-4">
            {activePoint && (
              <>
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#486174]">
                    {t(lang, 'Selected organization', 'Organisation sélectionnée')}
                    {activePoint.employees
                      ? ` · ${activePoint.employees.toLocaleString()} ${t(lang, 'employees', 'employés')}`
                      : ''}
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-[#173044] leading-snug">
                    {lang === 'fr' ? activePoint.nameFr : activePoint.nameEn}
                  </h2>
                  <p className="text-xs text-[#2d4d65] leading-relaxed">
                    {lang === 'fr'
                      ? lens.quadrants[activePoint.quadrant].descFr
                      : lens.quadrants[activePoint.quadrant].descEn}
                  </p>
                </div>

                {/* Two Simple Visual Comparison Bars (Value vs. Federal Average) */}
                <div className="space-y-3.5 pt-1 border-t border-[#eaf3fb]">
                  {/* X Measure Bar */}
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#173044]">
                        {lang === 'fr' ? lens.xLabelFr.replace(' (%)', '') : lens.xLabelEn.replace(' (%)', '')}
                      </span>
                      <span className="tabular-nums shrink-0">
                        <strong
                          className={
                            data.xAvg !== null && activePoint.x > data.xAvg
                              ? 'text-[#9c3442]'
                              : 'text-[#083c6b]'
                          }
                        >
                          {activePoint.x}%
                        </strong>{' '}
                        <span className="text-[#486174]">
                          ({t(lang, 'avg', 'moy.')} {data.xAvg}%)
                        </span>
                      </span>
                    </div>
                    <div className="relative h-3 bg-[#f1f6f9] border border-[#d3e1ed] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(3, (activePoint.x / Math.max(30, data.xMax)) * 100))}%`,
                          backgroundColor:
                            data.xAvg !== null && activePoint.x > data.xAvg ? '#B23844' : '#2D6099',
                        }}
                      />
                      {data.xAvg !== null && (
                        <div
                          className="absolute top-0 bottom-0 border-l-2 border-[#083c6b]"
                          style={{
                            left: `${Math.min(98, (data.xAvg / Math.max(30, data.xMax)) * 100)}%`,
                          }}
                        />
                      )}
                    </div>
                    <div className="text-[11px] text-[#486174]">
                      {lang === 'fr' ? lens.xSourceFr : lens.xSourceEn}
                    </div>
                  </div>

                  {/* Y Measure Bar */}
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#173044]">
                        {lang === 'fr' ? lens.yLabelFr.replace(' (%)', '') : lens.yLabelEn.replace(' (%)', '')}
                      </span>
                      <span className="tabular-nums shrink-0">
                        <strong
                          className={
                            data.yAvg !== null && activePoint.y < data.yAvg
                              ? 'text-[#9c3442]'
                              : 'text-[#083c6b]'
                          }
                        >
                          {activePoint.y}%
                        </strong>{' '}
                        <span className="text-[#486174]">
                          ({t(lang, 'avg', 'moy.')} {data.yAvg}%)
                        </span>
                      </span>
                    </div>
                    <div className="relative h-3 bg-[#f1f6f9] border border-[#d3e1ed] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(3, activePoint.y))}%`,
                          backgroundColor:
                            data.yAvg !== null && activePoint.y < data.yAvg ? '#B23844' : '#2D6099',
                        }}
                      />
                      {data.yAvg !== null && (
                        <div
                          className="absolute top-0 bottom-0 border-l-2 border-[#083c6b]"
                          style={{ left: `${Math.min(98, data.yAvg)}%` }}
                        />
                      )}
                    </div>
                    <div className="text-[11px] text-[#486174]">
                      {lang === 'fr' ? lens.ySourceFr : lens.ySourceEn}
                    </div>
                  </div>
                </div>

                {/* Clear Plain-Language Reading Tip */}
                <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg p-3 text-xs text-[#2d4d65] leading-relaxed">
                  {data.xAvg !== null && data.yAvg !== null ? (
                    lang === 'fr' ? (
                      <>
                        Par rapport à la moyenne fédérale, cette organisation se situe{' '}
                        <strong>
                          {activePoint.x >= data.xAvg
                            ? `${(activePoint.x - data.xAvg).toFixed(1)} pts au-dessus`
                            : `${(data.xAvg - activePoint.x).toFixed(1)} pts en dessous`}
                        </strong>{' '}
                        sur le premier indicateur et{' '}
                        <strong>
                          {activePoint.y >= data.yAvg
                            ? `${(activePoint.y - data.yAvg).toFixed(1)} pts au-dessus`
                            : `${(data.yAvg - activePoint.y).toFixed(1)} pts en dessous`}
                        </strong>{' '}
                        sur le second.
                      </>
                    ) : (
                      <>
                        Compared with the federal average, this organization is{' '}
                        <strong>
                          {activePoint.x >= data.xAvg
                            ? `${(activePoint.x - data.xAvg).toFixed(1)} pts above`
                            : `${(data.xAvg - activePoint.x).toFixed(1)} pts below`}
                        </strong>{' '}
                        on the horizontal measure and{' '}
                        <strong>
                          {activePoint.y >= data.yAvg
                            ? `${(activePoint.y - data.yAvg).toFixed(1)} pts above`
                            : `${(data.yAvg - activePoint.y).toFixed(1)} pts below`}
                        </strong>{' '}
                        on the vertical measure.
                      </>
                    )
                  ) : null}
                </div>

                {/* Primary Actions: Look Inside Branches + Full Profile */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {activePoint.hasBranchData && (
                    <button
                      type="button"
                      onClick={() => onInspectBranches(activePoint.deptId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#083c6b] hover:bg-[#0a5795] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {t(
                          lang,
                          `Look inside its ${activePoint.branchCount} branches`,
                          `Voir ses ${activePoint.branchCount} directions`
                        )}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenDepartment(activePoint.deptId)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0a5795] bg-[#eaf3fb] hover:bg-[#d8e9f8] border border-[#b9cad8] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{t(lang, 'Open full profile', 'Ouvrir le profil complet')}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
