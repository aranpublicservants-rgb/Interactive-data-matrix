import { useMemo, useState } from 'react';
import {
  DashboardFilters,
  DepartmentRecord,
  Language,
} from '../types/equity';
import { extractDepartmentMetric } from '../utils/analytics';
import { getShortDeptName } from '../utils/predictive';
import { getGroupLabel, t } from '../utils/i18n';

interface DepartmentComparatorProps {
  departments: DepartmentRecord[];
  filters: DashboardFilters;
  lang: Language;
  onOpenDepartment: (deptId: string) => void;
}

const COMPARE_COLORS = ['#2D6099', '#B23844', '#173044'];

const RADAR_AXES = [
  { id: 'pses_q65', en: 'Discrimination', fr: 'Discrimination', max: 28, invert: false, unit: '%' },
  { id: 'snps_sta14a', en: 'Hiring Bias', fr: 'Préjugés embauche', max: 32, invert: false, unit: '%' },
  { id: 'pses_q42', en: 'Recourse Gap', fr: 'Écart recours', max: 65, invert: true, unit: '%' },
  { id: 'branch_max_gap', en: 'Branch Peak', fr: 'Pic direction', max: 52, invert: false, unit: ' pts' },
  { id: 'dta_sat_gap', en: 'Accommodation Gap', fr: 'Écart adaptation', max: 32, invert: true, unit: ' pts' },
  { id: 'pses_q58', en: 'Harassment', fr: 'Harcèlement', max: 26, invert: false, unit: '%' },
] as const;

export function DepartmentComparator({
  departments,
  filters,
  lang,
  onOpenDepartment,
}: DepartmentComparatorProps) {
  const sortedDepts = useMemo(
    () => [...departments].sort((a, b) => (b.employees ?? 0) - (a.employees ?? 0)),
    [departments]
  );

  // Pick smart default trio (e.g. CSC, ESDC, StatCan if present)
  const defaultIds = useMemo(() => {
    const preferred = [
      'correctional-service-canada',
      'employment-and-social-development-canada',
      'statistics-canada',
    ];
    const picked = preferred.filter((id) => sortedDepts.some((d) => d.id === id));
    for (const d of sortedDepts) {
      if (picked.length >= 3) break;
      if (!picked.includes(d.id)) picked.push(d.id);
    }
    return picked;
  }, [sortedDepts]);

  const [selectedIds, setSelectedIds] = useState<[string, string, string]>([
    defaultIds[0] || '',
    defaultIds[1] || '',
    defaultIds[2] || '',
  ]);

  const activeDepts = useMemo(
    () =>
      selectedIds
        .map((id, idx) => {
          const found =
            sortedDepts.find((d) => d.id === id) || sortedDepts[idx] || null;
          return found;
        })
        .filter((d): d is DepartmentRecord => d !== null),
    [selectedIds, sortedDepts]
  );

  const setSlot = (slotIdx: 0 | 1 | 2, deptId: string) => {
    setSelectedIds((prev) => {
      const next: [string, string, string] = [...prev] as [string, string, string];
      next[slotIdx] = deptId;
      return next;
    });
  };

  // Compute normalized radar radii (0..1 where outward = higher barrier exposure)
  const radarData = useMemo(() => {
    return activeDepts.map((dept, dIdx) => {
      const rawVals = RADAR_AXES.map((ax) =>
        extractDepartmentMetric(dept, ax.id, filters.identityGroup, filters.year)
      );
      const normVals = RADAR_AXES.map((ax, aIdx) => {
        const raw = rawVals[aIdx];
        if (raw === null) return 0.15;
        if (ax.id === 'pses_q42') {
          return Math.max(0.08, Math.min(1, (100 - raw) / ax.max));
        }
        if (ax.id === 'dta_sat_gap') {
          return Math.max(0.08, Math.min(1, Math.max(0, -raw) / ax.max));
        }
        return Math.max(0.08, Math.min(1, Math.max(0, raw) / ax.max));
      });
      const avgExposure = normVals.reduce((a, b) => a + b, 0) / normVals.length;
      return {
        dept,
        color: COMPARE_COLORS[dIdx % COMPARE_COLORS.length],
        rawVals,
        normVals,
        avgExposure,
      };
    });
  }, [activeDepts, filters.identityGroup, filters.year]);

  const cx = 230;
  const cy = 170;
  const R = 102;

  const polar = (axisIdx: number, frac: number) => {
    const angle = (axisIdx / RADAR_AXES.length) * Math.PI * 2 - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * R * frac,
      y: cy + Math.sin(angle) * R * frac,
    };
  };

  // Plain-language comparative verdict
  const highest = [...radarData].sort((a, b) => b.avgExposure - a.avgExposure)[0];
  const lowest = [...radarData].sort((a, b) => a.avgExposure - b.avgExposure)[0];

  return (
    <div className="p-4 sm:p-5 space-y-5">
      {/* 3 Organization Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[0, 1, 2].map((slotIdx) => {
          const dept = activeDepts[slotIdx];
          return (
            <div key={slotIdx} className="space-y-1">
              <label
                htmlFor={`compare-slot-${slotIdx}`}
                className="flex items-center gap-1.5 text-[11px] font-semibold text-[#486174]"
              >
                <span
                  className="w-2.5 h-2.5 rounded-xs inline-block"
                  style={{ backgroundColor: COMPARE_COLORS[slotIdx] }}
                />
                <span>
                  {t(lang, `Organization ${slotIdx + 1}`, `Organisation ${slotIdx + 1}`)}
                </span>
              </label>
              <select
                id={`compare-slot-${slotIdx}`}
                value={dept?.id || ''}
                onChange={(e) => setSlot(slotIdx as 0 | 1 | 2, e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-medium text-[#173044] bg-[#f7fafd] border border-[#b9cad8] rounded-md focus:border-[#245E94] focus:outline-none"
              >
                {sortedDepts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'fr' ? d.nameFr : d.name}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>

      {/* Radar Polygon + Side-by-Side 8-Layer Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-5 flex flex-col items-center">
          <svg
            viewBox="0 0 460 340"
            className="w-full max-w-[420px] h-auto select-none"
            role="img"
            aria-label={t(lang, '6-layer department comparison radar', 'Radar comparatif à 6 couches')}
          >
            {/* Concentric hexagon rings */}
            {[0.25, 0.5, 0.75, 1].map((ring) => {
              const pts = RADAR_AXES.map((_, idx) => {
                const p = polar(idx, ring);
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
              }).join(' ');
              return (
                <polygon
                  key={ring}
                  points={pts}
                  fill="none"
                  stroke="#d8e6f1"
                  strokeWidth="1"
                />
              );
            })}

            {/* Spokes & Labels */}
            {RADAR_AXES.map((ax, idx) => {
              const end = polar(idx, 1);
              const lbl = polar(idx, 1.24);
              const anchor =
                Math.abs(lbl.x - cx) < 15 ? 'middle' : lbl.x > cx ? 'start' : 'end';
              return (
                <g key={ax.id}>
                  <line x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="#b9cad8" strokeWidth="1" />
                  <text
                    x={lbl.x}
                    y={lbl.y + 3}
                    textAnchor={anchor}
                    className="fill-[#153b59] text-[9.5px] font-semibold"
                  >
                    {lang === 'fr' ? ax.fr : ax.en}
                  </text>
                </g>
              );
            })}

            {/* Department Polygons */}
            {radarData.map((entry) => {
              const pts = entry.normVals
                .map((v, idx) => {
                  const p = polar(idx, v);
                  return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                })
                .join(' ');
              return (
                <g key={entry.dept.id}>
                  <polygon
                    points={pts}
                    fill={entry.color}
                    fillOpacity="0.14"
                    stroke={entry.color}
                    strokeWidth="2.2"
                  />
                  {entry.normVals.map((v, idx) => {
                    const p = polar(idx, v);
                    return (
                      <circle
                        key={idx}
                        cx={p.x}
                        cy={p.y}
                        r={3.2}
                        fill={entry.color}
                        stroke="#FFFFFF"
                        strokeWidth="1"
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>
          <p className="text-[11px] text-[#486174] text-center">
            {t(
              lang,
              'Further outward = higher barrier exposure across each dataset layer.',
              'Plus loin du centre = exposition plus forte aux obstacles.'
            )}
          </p>
        </div>

        <div className="lg:col-span-7 overflow-x-auto">
          <table className="w-full text-xs border border-[#c6deee] rounded-md overflow-hidden">
            <thead className="bg-[#eaf3fb] border-b border-[#c6deee] text-[#153b59]">
              <tr>
                <th className="text-left py-2.5 px-3 font-semibold">
                  {t(lang, 'Equity Layer', 'Couche d’équité')}
                </th>
                {radarData.map((entry) => (
                  <th key={entry.dept.id} className="text-right py-2.5 px-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => onOpenDepartment(entry.dept.id)}
                      className="hover:underline cursor-pointer inline-flex items-center gap-1.5"
                      style={{ color: entry.color }}
                    >
                      <span>{getShortDeptName(entry.dept)}</span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3edf6] font-mono tabular-nums">
              <tr>
                <td className="py-2 px-3 font-sans font-medium text-[#173044]">
                  {t(lang, `Workforce Share % (${filters.year})`, `Part de l’effectif % (${filters.year})`)}
                </td>
                {radarData.map((entry) => {
                  const val = extractDepartmentMetric(
                    entry.dept,
                    'rep',
                    filters.identityGroup,
                    filters.year
                  );
                  return (
                    <td key={entry.dept.id} className="py-2 px-3 text-right text-[#153b59]">
                      {val !== null ? `${val}%` : '—'}
                    </td>
                  );
                })}
              </tr>
              {RADAR_AXES.map((ax, aIdx) => (
                <tr key={ax.id}>
                  <td className="py-2 px-3 font-sans font-medium text-[#173044]">
                    {lang === 'fr' ? ax.fr : ax.en}
                  </td>
                  {radarData.map((entry) => {
                    const raw = entry.rawVals[aIdx];
                    return (
                      <td key={entry.dept.id} className="py-2 px-3 text-right text-[#153b59]">
                        {raw !== null
                          ? `${ax.id === 'branch_max_gap' && raw > 0 ? '+' : ''}${raw}${ax.unit}`
                          : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <td className="py-2 px-3 font-sans font-medium text-[#173044]">
                  {t(lang, 'Call to Action Pledges (of 19)', 'Mesures Appel à l’action (sur 19)')}
                </td>
                {radarData.map((entry) => (
                  <td key={entry.dept.id} className="py-2 px-3 text-right text-[#153b59]">
                    {entry.dept.cta?.totalActions ?? '—'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Plain-Language Comparative Verdict */}
      {highest && lowest && highest.dept.id !== lowest.dept.id && (
        <div className="px-3.5 py-2.5 bg-[#f2f7fc] border border-[#c6deee] rounded-md text-xs text-[#173044] leading-relaxed">
          <strong className="text-[#153b59]">
            {t(lang, 'Plain-language comparison: ', 'Comparaison simple : ')}
          </strong>
          {lang === 'fr'
            ? `Pour ${getGroupLabel(filters.identityGroup, 'fr')} (${filters.year}), ${highest.dept.nameFr} cumule le profil d’obstacles le plus étendu parmi ces organisations (discrimination : ${highest.rawVals[0] ?? '—'} %, préjugés d’embauche : ${highest.rawVals[1] ?? '—'} %), tandis que ${lowest.dept.nameFr} affiche les écarts les plus faibles (discrimination : ${lowest.rawVals[0] ?? '—'} %, préjugés d’embauche : ${lowest.rawVals[1] ?? '—'} %).`
            : `For ${getGroupLabel(filters.identityGroup, 'en')} (${filters.year}), ${highest.dept.name} shows the widest multi-layer barrier footprint of this trio (discrimination: ${highest.rawVals[0] ?? '—'}%, hiring bias: ${highest.rawVals[1] ?? '—'}%), whereas ${lowest.dept.name} posts the lowest overall exposure (discrimination: ${lowest.rawVals[0] ?? '—'}%, hiring bias: ${lowest.rawVals[1] ?? '—'}%). Click any organization name above to open its complete dossier.`}
        </div>
      )}
    </div>
  );
}
