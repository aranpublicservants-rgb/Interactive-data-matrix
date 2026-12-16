import { useEffect, useMemo, useState } from 'react';
import { Building2, ExternalLink } from 'lucide-react';
import { DepartmentRecord, Language } from '../types/equity';
import {
  BranchQuadrantPoint,
  buildBranchQuadrantData,
  formatBranchGroupName,
  getDepartmentsWithBranches,
  QuadrantKey,
} from '../utils/quadrantMap';
import { t } from '../utils/i18n';

interface DepartmentBranchQuadrantMapProps {
  departments: DepartmentRecord[];
  selectedDeptId: string;
  lang: Language;
  onChangeDeptId: (deptId: string) => void;
  onOpenDepartment: (deptId: string) => void;
}

export function DepartmentBranchQuadrantMap({
  departments,
  selectedDeptId,
  lang,
  onChangeDeptId,
  onOpenDepartment,
}: DepartmentBranchQuadrantMapProps) {
  const deptsWithBranches = useMemo(
    () =>
      getDepartmentsWithBranches(departments).sort((a, b) =>
        (lang === 'fr' ? a.nameFr : a.name).localeCompare(lang === 'fr' ? b.nameFr : b.name)
      ),
    [departments, lang]
  );

  const activeDept = useMemo(() => {
    const found = deptsWithBranches.find((d) => d.id === selectedDeptId);
    if (found) return found;
    return (
      deptsWithBranches.find((d) => d.name.includes('Global Affairs')) ||
      deptsWithBranches.find((d) => d.name.includes('Public Services and Procurement')) ||
      deptsWithBranches[0]
    );
  }, [deptsWithBranches, selectedDeptId]);

  const [groupFilter, setGroupFilter] = useState<string>('widest');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [hoveredBranchId, setHoveredBranchId] = useState<string | null>(null);

  const data = useMemo(
    () => buildBranchQuadrantData(activeDept, groupFilter, lang),
    [activeDept, groupFilter, lang]
  );

  // Reset group filter if selected group is not published for the newly chosen department
  useEffect(() => {
    if (!data) return;
    if (groupFilter !== 'widest' && !data.availableGroups.includes(groupFilter)) {
      setGroupFilter('widest');
    }
  }, [data, groupFilter]);

  // Select top standout branch by default whenever department or group changes
  useEffect(() => {
    if (!data || data.points.length === 0) return;
    if (!data.points.some((p) => p.branchId === selectedBranchId)) {
      const top = [...data.points].sort((a, b) => b.gapPP - a.gapPP || b.groupPct - a.groupPct)[0];
      if (top) setSelectedBranchId(top.branchId);
    }
  }, [data, selectedBranchId]);

  const activeBranch: BranchQuadrantPoint | null = useMemo(() => {
    if (!data || data.points.length === 0) return null;
    const id = hoveredBranchId || selectedBranchId;
    return data.points.find((p) => p.branchId === id) || data.points[0];
  }, [data, hoveredBranchId, selectedBranchId]);

  const rankedBranches = useMemo(() => {
    if (!data) return [];
    return [...data.points].sort((a, b) => b.gapPP - a.gapPP || b.groupPct - a.groupPct);
  }, [data]);

  if (!data || !activeDept) return null;

  // SVG geometry
  const width = 660;
  const height = 410;
  const pad = { top: 28, right: 24, bottom: 52, left: 58 };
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

  const midX = xScale(data.xMid);
  const midY = yScale(data.yMid);

  const dotRadius = (sample: number) => {
    if (!sample || sample <= 0) return 6;
    return Math.min(12, Math.max(5.5, 4 + Math.log10(sample) * 2.1));
  };

  const quadrantColor = (q: QuadrantKey) => {
    if (q === 'topRight') return '#B23844';
    if (q === 'bottomLeft') return '#2D6099';
    return '#6d8ca6';
  };

  const xTicks = [data.xMin, Math.round((data.xMin + data.xMax) / 2), data.xMax];
  const yTicks = [data.yMin, Math.round((data.yMin + data.yMax) / 2), data.yMax];

  return (
    <section
      id="inside-department-branches"
      aria-label={t(lang, 'Inside a Department: Branches', 'Au sein d’un ministère : les directions')}
      className="gc-card p-5 sm:p-7 space-y-5"
      data-testid="department-branch-quadrant-map"
    >
      {/* Calm Plain-Language Opening */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#0a5795]">
          {t(lang, 'Step 2 · Inside One Organization', 'Étape 2 · Au sein d’une organisation')}
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#173044] tracking-tight text-balance">
          {t(
            lang,
            'Look inside a department to see where branches differ',
            'Regarder à l’intérieur d’un ministère pour comparer ses directions'
          )}
        </h2>
        <p className="text-sm text-[#2d4d65] max-w-3xl leading-relaxed">
          {t(
            lang,
            'A department’s overall average can look calm even when specific branches inside it have much wider gaps. Each circle below is one branch inside the chosen organization — branches toward the top-right report both a higher discrimination rate and a wider gap compared with coworkers in the exact same branch.',
            'La moyenne générale d’un ministère peut sembler stable alors que certaines directions présentent des écarts beaucoup plus marqués. Chaque cercle ci-dessous représente une direction — celles situées en haut à droite affichent à la fois un taux plus élevé et un écart plus grand par rapport aux collègues de la même direction.'
          )}
        </p>
      </div>

      {/* Just 2 Simple Controls: Department + Group */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#173044]">
            {t(lang, 'Choose an organization (51 with branch data)', 'Choisir une organisation (51 avec données par direction)')}
          </span>
          <select
            value={activeDept.id}
            onChange={(e) => onChangeDeptId(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#b9cad8] rounded-md text-[#173044] cursor-pointer"
          >
            {deptsWithBranches.map((d) => {
              const count = d.branchSummary?.rows
                ? new Set(d.branchSummary.rows.map((r) => r.branchId)).size
                : 0;
              return (
                <option key={d.id} value={d.id}>
                  {lang === 'fr' ? d.nameFr : d.name} ({count} {t(lang, 'branches', 'dir.')})
                </option>
              );
            })}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-bold text-[#173044]">
            {t(lang, 'Which employee group inside these branches?', 'Quel groupe d’employés dans ces directions ?')}
          </span>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#b9cad8] rounded-md text-[#173044] cursor-pointer"
          >
            <option value="widest">
              {t(lang, 'Widest gap in each branch (all published groups)', 'Plus grand écart dans chaque direction (tous les groupes)')}
            </option>
            {data.availableGroups.map((g) => (
              <option key={g} value={g}>
                {formatBranchGroupName(g, lang)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Main Split: 4-Quadrant Branch Box (Left) + Branch Detail Card (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-[#f7fafd] border border-[#d3e1ed] rounded-xl p-3 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#486174]">
            <span className="font-semibold text-[#173044]">
              {lang === 'fr' ? data.deptNameFr : data.deptNameEn} · {data.points.length}{' '}
              {t(lang, 'branches shown', 'directions affichées')}
            </span>
            <span className="text-[11px]">
              {t(lang, 'Circle size = survey respondents · Click any branch', 'Taille = répondants · Cliquez une direction')}
            </span>
          </div>

          <div className="bg-white border border-[#d3e1ed] rounded-lg p-1.5 sm:p-2">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={t(
                lang,
                `Four-quadrant branch map for ${data.deptNameEn}`,
                `Carte à quatre quadrants des directions pour ${data.deptNameFr}`
              )}
              className="w-full h-auto block select-none"
            >
              {/* Subtle Quadrant Background Boxes */}
              {/* Top-Right: Higher rate + Wider gap */}
              <rect
                x={midX}
                y={pad.top}
                width={Math.max(0, pad.left + plotW - midX)}
                height={Math.max(0, midY - pad.top)}
                fill="#fdf2f3"
              />
              {/* Bottom-Left: Lower rate + Smaller gap */}
              <rect
                x={pad.left}
                y={midY}
                width={Math.max(0, midX - pad.left)}
                height={Math.max(0, pad.top + plotH - midY)}
                fill="#eef6fc"
              />
              {/* Top-Left & Bottom-Right */}
              <rect
                x={pad.left}
                y={pad.top}
                width={Math.max(0, midX - pad.left)}
                height={Math.max(0, midY - pad.top)}
                fill="#ffffff"
              />
              <rect
                x={midX}
                y={midY}
                width={Math.max(0, pad.left + plotW - midX)}
                height={Math.max(0, pad.top + plotH - midY)}
                fill="#ffffff"
              />

              <rect
                x={pad.left}
                y={pad.top}
                width={plotW}
                height={plotH}
                fill="none"
                stroke="#b9cad8"
                strokeWidth={1.2}
              />

              {/* Neutral Quadrant Labels */}
              <text
                x={pad.left + plotW - 8}
                y={pad.top + 15}
                textAnchor="end"
                fill="#9c3442"
                fontSize="10"
                fontWeight="700"
              >
                {t(
                  lang,
                  'Higher rate · Wider gap vs. coworkers',
                  'Taux plus élevé · Écart plus grand'
                )}
              </text>
              <text
                x={pad.left + 8}
                y={pad.top + plotH - 9}
                fill="#0a5795"
                fontSize="10"
                fontWeight="700"
              >
                {t(
                  lang,
                  'Lower rate · Smaller gap vs. coworkers',
                  'Taux plus bas · Écart plus faible'
                )}
              </text>

              {/* Dashed Department Branch Midlines */}
              <line
                x1={midX}
                x2={midX}
                y1={pad.top}
                y2={pad.top + plotH}
                stroke="#083c6b"
                strokeWidth={1.5}
                strokeDasharray="4,4"
              />
              <line
                x1={pad.left}
                x2={pad.left + plotW}
                y1={midY}
                y2={midY}
                stroke="#083c6b"
                strokeWidth={1.5}
                strokeDasharray="4,4"
              />

              <text
                x={Math.min(pad.left + plotW - 50, Math.max(pad.left + 50, midX))}
                y={pad.top - 9}
                textAnchor="middle"
                fill="#083c6b"
                fontSize="10.5"
                fontWeight="700"
              >
                {`${t(lang, 'Branch avg gap', 'Écart moy.')}: +${data.xMid} pts`}
              </text>
              <text
                x={pad.left + plotW - 6}
                y={midY - 6}
                textAnchor="end"
                fill="#083c6b"
                fontSize="10"
                fontWeight="700"
              >
                {`${t(lang, 'Avg', 'Moy.')} ${data.yMid}%`}
              </text>

              {/* Branch Circles */}
              {data.points.map((pt) => {
                const cx = xScale(pt.gapPP);
                const cy = yScale(pt.groupPct);
                const isSelected = pt.branchId === selectedBranchId;
                const isHovered = pt.branchId === hoveredBranchId;
                const r = dotRadius(pt.totalSample);
                const fill = quadrantColor(pt.quadrant);

                return (
                  <g
                    key={pt.branchId}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredBranchId(pt.branchId)}
                    onMouseLeave={() => setHoveredBranchId(null)}
                    onClick={() => setSelectedBranchId(pt.branchId)}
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
                      fillOpacity={isSelected || isHovered ? 0.98 : 0.8}
                      stroke={isSelected || isHovered ? '#083c6b' : '#ffffff'}
                      strokeWidth={isSelected ? 2 : 1.2}
                    >
                      <title>
                        {`${lang === 'fr' ? pt.branchFr : pt.branchEn}: ${pt.groupPct}% (+${pt.gapPP} pts)`}
                      </title>
                    </circle>
                  </g>
                );
              })}

              {/* Direct Labels for Standout Branches + Selected Branch */}
              {data.points
                .filter((pt) => pt.autoLabeled || pt.branchId === selectedBranchId)
                .map((pt) => {
                  const cx = xScale(pt.gapPP);
                  const cy = yScale(pt.groupPct);
                  const isSelected = pt.branchId === selectedBranchId;
                  const r = dotRadius(pt.totalSample);
                  const placeLeft = cx > pad.left + plotW * 0.68;
                  const labelX = placeLeft ? cx - r - 6 : cx + r + 6;
                  const labelY = Math.max(pad.top + 26, Math.min(pad.top + plotH - 18, cy + 3));

                  return (
                    <text
                      key={`blbl-${pt.branchId}`}
                      x={labelX}
                      y={labelY}
                      textAnchor={placeLeft ? 'end' : 'start'}
                      fill={isSelected ? '#083c6b' : '#173044'}
                      fontSize={isSelected ? '11' : '9.5'}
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

              {/* X-Axis */}
              {xTicks.map((tv, i) => (
                <text
                  key={`bxt-${i}`}
                  x={xScale(tv)}
                  y={pad.top + plotH + 17}
                  textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}
                  fill="#486174"
                  fontSize="11"
                  fontWeight="600"
                >
                  {tv > 0 ? `+${tv} pts` : `${tv} pts`}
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
                {t(
                  lang,
                  'Gap compared with other coworkers in the same branch (pts) →',
                  'Écart par rapport aux collègues de la même direction (pts) →'
                )}
              </text>

              {/* Y-Axis */}
              {yTicks.map((tv, i) => (
                <text
                  key={`byt-${i}`}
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
                {t(
                  lang,
                  'Reported discrimination in branch (%) ↑',
                  'Discrimination déclarée dans la direction (%) ↑'
                )}
              </text>
            </svg>
          </div>

          {/* Clickable Branch Selector Strip (So novices never have to hunt for a circle) */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[#486174]">
              {t(lang, 'All published branches in this department (click to spotlight):', 'Toutes les directions publiées (cliquez pour sélectionner) :')}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-[112px] overflow-y-auto pr-1">
              {rankedBranches.map((br) => {
                const isSel = br.branchId === selectedBranchId;
                return (
                  <button
                    key={br.branchId}
                    type="button"
                    onClick={() => setSelectedBranchId(br.branchId)}
                    className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                      isSel
                        ? 'bg-[#083c6b] text-white border-[#083c6b] font-semibold'
                        : br.quadrant === 'topRight'
                        ? 'bg-[#fdf2f3] text-[#9c3442] border-[#e6bfc4] hover:border-[#B23844]'
                        : 'bg-white text-[#173044] border-[#d3e1ed] hover:border-[#2D6099]'
                    }`}
                  >
                    {br.shortLabel}{' '}
                    <span className="opacity-80 tabular-nums">(+{br.gapPP} pts)</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Calm Branch Comparison Card */}
        <div className="lg:col-span-5 bg-white border border-[#b9cad8] rounded-xl p-4 sm:p-5 space-y-4">
          {activeBranch && (
            <>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#486174]">
                  <Building2 className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
                  <span>{t(lang, 'Selected branch', 'Direction sélectionnée')}</span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-[#173044] leading-snug">
                  {lang === 'fr' ? activeBranch.branchFr : activeBranch.branchEn}
                </h3>
                <div className="text-xs text-[#486174]">
                  {formatBranchGroupName(activeBranch.focusGroup, lang)} ·{' '}
                  {t(lang, '2024 Employee Survey (Branch Results)', 'Sondage des employés 2024 (directions)')}
                </div>
              </div>

              {/* Simple 2-Bar Same-Branch Comparison */}
              <div className="space-y-3 pt-2 border-t border-[#eaf3fb]">
                <div className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#173044]">
                      {formatBranchGroupName(activeBranch.focusGroup, lang)}
                    </span>
                    <span className="font-bold text-[#9c3442] tabular-nums shrink-0">
                      {activeBranch.groupPct}%{' '}
                      <span className="font-normal text-[#486174]">(n={activeBranch.groupN.toLocaleString()})</span>
                    </span>
                  </div>
                  <div className="h-3.5 bg-[#f1f6f9] border border-[#d3e1ed] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#B23844] rounded-full"
                      style={{ width: `${Math.min(100, Math.max(4, activeBranch.groupPct * 1.6))}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#486174]">
                      {t(lang, 'Other employees in the same branch', 'Autres employés de la même direction')}
                    </span>
                    <span className="font-bold text-[#083c6b] tabular-nums shrink-0">
                      {activeBranch.otherPct}%{' '}
                      <span className="font-normal text-[#486174]">(n={activeBranch.otherN.toLocaleString()})</span>
                    </span>
                  </div>
                  <div className="h-3.5 bg-[#f1f6f9] border border-[#d3e1ed] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2D6099] rounded-full"
                      style={{ width: `${Math.min(100, Math.max(4, activeBranch.otherPct * 1.6))}%` }}
                    />
                  </div>
                </div>

                <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg px-3 py-2.5 text-xs text-[#173044] leading-relaxed">
                  {lang === 'fr' ? (
                    <>
                      Dans cette direction, le taux déclaré par{' '}
                      <strong>{formatBranchGroupName(activeBranch.focusGroup, 'fr').toLowerCase()}</strong>{' '}
                      est supérieur de <strong className="text-[#9c3442]">+{activeBranch.gapPP} points</strong>{' '}
                      à celui des autres collègues de la même direction.
                    </>
                  ) : (
                    <>
                      Inside this branch,{' '}
                      <strong>{formatBranchGroupName(activeBranch.focusGroup, 'en')}</strong> report
                      discrimination at a rate{' '}
                      <strong className="text-[#9c3442]">+{activeBranch.gapPP} percentage points higher</strong>{' '}
                      than coworkers in the exact same branch.
                    </>
                  )}
                </div>
              </div>

              {/* Other Published Groups Inside This Exact Same Branch */}
              {activeBranch.allRows.length > 1 && (
                <div className="space-y-2 pt-2 border-t border-[#eaf3fb]">
                  <div className="text-xs font-bold text-[#173044]">
                    {t(lang, 'Other published groups in this branch', 'Autres groupes publiés dans cette direction')}
                  </div>
                  <div className="space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
                    {activeBranch.allRows.map((row) => (
                      <div
                        key={`${row.branchId}-${row.group}`}
                        className="flex items-center justify-between gap-2 text-xs py-1 border-b border-[#f1f6f9] last:border-0"
                      >
                        <span className="text-[#2d4d65] truncate">
                          {formatBranchGroupName(row.group, lang)}
                        </span>
                        <span className="tabular-nums shrink-0">
                          <strong className={row.gapPP >= 15 ? 'text-[#9c3442]' : 'text-[#173044]'}>
                            {row.groupPct}%
                          </strong>{' '}
                          <span className="text-[#486174]">
                            vs {row.otherPct}% ({row.gapPP > 0 ? '+' : ''}{row.gapPP} pts)
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onOpenDepartment(activeDept.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0a5795] bg-[#eaf3fb] hover:bg-[#d8e9f8] border border-[#b9cad8] rounded-md transition-colors cursor-pointer"
                >
                  <span>
                    {t(lang, 'Open full department profile', 'Ouvrir le profil complet du ministère')}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
