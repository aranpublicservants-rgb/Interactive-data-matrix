import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Link2,
  Pause,
  Play,
  ShieldAlert,
} from 'lucide-react';
import { GcEquitySnapshot, Language } from '../types/equity';
import { t } from '../utils/i18n';
import { fetchPartition, RecentUpdates2026Partition } from '../utils/partitionLoader';
import {
  buildCafDepartureSeries,
  buildCareerServiceSeriesForOrg,
  buildGuidedStories,
  StoryBarItem,
  StoryChapter,
  StoryCurveSeries,
  StoryExploreLink,
  StoryScatterPoint,
} from '../utils/storytelling';

interface GuidedStorytellingViewProps {
  snapshot: GcEquitySnapshot;
  lang: Language;
  reducedMotion: boolean;
  initialStoryId?: string | null;
  initialStepIndex?: number;
  onStoryStateChange?: (storyId: string, stepIndex: number) => void;
  onExploreLink: (link: StoryExploreLink) => void;
  onOpenDepartment: (deptId: string) => void;
  onCopyShareLink: () => void;
  shareLinkCopied: boolean;
}

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';

function ScatterStoryChart({
  chapter,
  lang,
  onOpenDepartment,
}: {
  chapter: StoryChapter;
  lang: Language;
  onOpenDepartment: (deptId: string) => void;
}) {
  const sc = chapter.scatter;
  const [hovered, setHovered] = useState<StoryScatterPoint | null>(null);
  if (!sc) return null;

  const width = 640;
  const height = 380;
  const pad = { top: 28, right: 28, bottom: 52, left: 58 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const xs = sc.points.map((p) => p.x);
  const ys = sc.points.map((p) => p.y);
  const minX = Math.max(0, Math.floor((Math.min(...xs) - 3) / 5) * 5);
  const maxX = Math.ceil((Math.max(...xs) + 3) / 5) * 5;
  const minY = Math.max(0, Math.floor((Math.min(...ys) - 2) / 5) * 5);
  const maxY = Math.ceil((Math.max(...ys) + 3) / 5) * 5;

  const sx = (v: number) => pad.left + ((v - minX) / Math.max(1, maxX - minX)) * innerW;
  const sy = (v: number) => pad.top + innerH - ((v - minY) / Math.max(1, maxY - minY)) * innerH;

  const xTicks = Array.from({ length: 5 }, (_, i) => minX + ((maxX - minX) * i) / 4);
  const yTicks = Array.from({ length: 5 }, (_, i) => minY + ((maxY - minY) * i) / 4);

  // Regression line clipped inside [minX, maxX] and [minY, maxY]
  let regLine: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (sc.slope !== null && sc.intercept !== null && chapter.visualKind === 'correlation_scatter') {
    const rawY1 = sc.slope * minX + sc.intercept;
    const rawY2 = sc.slope * maxX + sc.intercept;
    const clampY = (val: number) => Math.max(minY, Math.min(maxY, val));
    regLine = {
      x1: sx(minX),
      y1: sy(clampY(rawY1)),
      x2: sx(maxX),
      y2: sy(clampY(rawY2)),
    };
  }

  const fmtVal = (v: number, unit: '%' | 'pp') =>
    unit === 'pp' ? `+${v.toFixed(0)} pts` : `${v.toFixed(0)}%`;

  return (
    <div className="space-y-3">
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={lang === 'fr' ? chapter.visualTitleFr : chapter.visualTitleEn}
          className="w-full h-auto block select-none"
          style={{ fontFamily: FONT_STACK }}
        >
          {/* Plot background */}
          <rect
            x={pad.left}
            y={pad.top}
            width={innerW}
            height={innerH}
            fill="#fafcfe"
            stroke="#d3e1ed"
            strokeWidth={1}
            rx={4}
          />

          {/* Subtle gridlines */}
          {xTicks.map((tick, i) => (
            <g key={`xt-${i}`}>
              <line
                x1={sx(tick)}
                x2={sx(tick)}
                y1={pad.top}
                y2={pad.top + innerH}
                stroke="#e7eff6"
                strokeDasharray="2,3"
              />
              <text
                x={sx(tick)}
                y={pad.top + innerH + 18}
                textAnchor="middle"
                fill="#486174"
                fontSize="11"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {fmtVal(tick, sc.xUnit)}
              </text>
            </g>
          ))}
          {yTicks.map((tick, i) => (
            <g key={`yt-${i}`}>
              <line
                x1={pad.left}
                x2={pad.left + innerW}
                y1={sy(tick)}
                y2={sy(tick)}
                stroke="#e7eff6"
                strokeDasharray="2,3"
              />
              <text
                x={pad.left - 10}
                y={sy(tick) + 4}
                textAnchor="end"
                fill="#486174"
                fontSize="11"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {fmtVal(tick, sc.yUnit)}
              </text>
            </g>
          ))}

          {/* Federal average dashed crosshair */}
          {sc.xMean !== null && (
            <line
              x1={sx(sc.xMean)}
              x2={sx(sc.xMean)}
              y1={pad.top}
              y2={pad.top + innerH}
              stroke="#8aa4ba"
              strokeWidth={1.2}
              strokeDasharray="4,4"
            />
          )}
          {sc.yMean !== null && (
            <line
              x1={pad.left}
              x2={pad.left + innerW}
              y1={sy(sc.yMean)}
              y2={sy(sc.yMean)}
              stroke="#8aa4ba"
              strokeWidth={1.2}
              strokeDasharray="4,4"
            />
          )}

          {/* Quadrant helper corner labels */}
          {sc.quadrantLabels && (
            <>
              <text x={pad.left + 8} y={pad.top + 16} fill="#9c3442" fontSize="10.5" fontWeight="700">
                {lang === 'fr' ? sc.quadrantLabels.topLeftFr : sc.quadrantLabels.topLeftEn}
              </text>
              <text
                x={pad.left + innerW - 8}
                y={pad.top + 16}
                textAnchor="end"
                fill="#9c3442"
                fontSize="10.5"
                fontWeight="700"
              >
                {lang === 'fr' ? sc.quadrantLabels.topRightFr : sc.quadrantLabels.topRightEn}
              </text>
              <text
                x={pad.left + 8}
                y={pad.top + innerH - 8}
                fill="#2d4d65"
                fontSize="10"
                fontWeight="600"
              >
                {lang === 'fr' ? sc.quadrantLabels.bottomLeftFr : sc.quadrantLabels.bottomLeftEn}
              </text>
              <text
                x={pad.left + innerW - 8}
                y={pad.top + innerH - 8}
                textAnchor="end"
                fill="#2d4d65"
                fontSize="10"
                fontWeight="600"
              >
                {lang === 'fr' ? sc.quadrantLabels.bottomRightFr : sc.quadrantLabels.bottomRightEn}
              </text>
            </>
          )}

          {/* OLS Trendline */}
          {regLine && (
            <line
              x1={regLine.x1}
              y1={regLine.y1}
              x2={regLine.x2}
              y2={regLine.y2}
              stroke="#B23844"
              strokeWidth={2.4}
              strokeOpacity={0.85}
            />
          )}

          {/* Organization Dots */}
          {sc.points.map((pt) => {
            const cx = sx(pt.x);
            const cy = sy(pt.y);
            const isActive = hovered?.id === pt.id;
            const radius = pt.employees
              ? Math.max(4.5, Math.min(10, 3.6 + Math.log10(Math.max(50, pt.employees)) * 1.15))
              : 5.5;
            const isAboveY = sc.yMean !== null && pt.y > sc.yMean;
            const fill = pt.highlight
              ? isAboveY
                ? '#B23844'
                : '#083c6b'
              : '#2D6099';

            return (
              <g
                key={pt.id}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(pt)}
                onMouseLeave={() => setHovered((curr) => (curr?.id === pt.id ? null : curr))}
                onClick={() => pt.deptId && onOpenDepartment(pt.deptId)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={isActive ? radius + 2.5 : radius}
                  fill={fill}
                  fillOpacity={isActive ? 0.98 : pt.highlight ? 0.88 : 0.56}
                  stroke={isActive ? '#083c6b' : '#ffffff'}
                  strokeWidth={isActive ? 2 : 1.2}
                />
                {pt.highlight && (
                  <text
                    x={cx + (cx > pad.left + innerW * 0.78 ? -radius - 5 : radius + 5)}
                    y={cy + 3.5}
                    textAnchor={cx > pad.left + innerW * 0.78 ? 'end' : 'start'}
                    fill="#173044"
                    fontSize="10"
                    fontWeight="700"
                    pointerEvents="none"
                  >
                    {pt.shortLabel}
                  </text>
                )}
              </g>
            );
          })}

          {/* Axis Labels */}
          <text
            x={pad.left + innerW / 2}
            y={height - 10}
            textAnchor="middle"
            fill="#173044"
            fontSize="11.5"
            fontWeight="600"
          >
            {lang === 'fr' ? sc.xLabelFr : sc.xLabelEn}
          </text>
          <text
            transform={`rotate(-90)`}
            x={-(pad.top + innerH / 2)}
            y={16}
            textAnchor="middle"
            fill="#173044"
            fontSize="11.5"
            fontWeight="600"
          >
            {lang === 'fr' ? sc.yLabelFr : sc.yLabelEn}
          </text>
        </svg>
      </div>

      {/* Live Inspection / Plain-Language Correlation Readout */}
      <div className="rounded-lg border border-[#d3e1ed] bg-[#f7fafd] px-3.5 py-2.5 text-xs text-[#173044] flex flex-wrap items-center justify-between gap-2">
        {hovered ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-[#083c6b]">
              {lang === 'fr' ? hovered.labelFr : hovered.labelEn}
            </span>
            <span className="tabular-nums text-[#2d4d65]">
              {lang === 'fr' ? sc.xLabelFr : sc.xLabelEn}:{' '}
              <strong className="text-[#173044]">{fmtVal(hovered.x, sc.xUnit)}</strong>
            </span>
            <span className="tabular-nums text-[#2d4d65]">
              {lang === 'fr' ? sc.yLabelFr : sc.yLabelEn}:{' '}
              <strong className="text-[#9c3442]">{fmtVal(hovered.y, sc.yUnit)}</strong>
            </span>
            {hovered.deptId && (
              <span className="text-[#0a5795] font-semibold">
                {t(lang, 'Click dot to open full profile →', 'Cliquez pour ouvrir le profil →')}
              </span>
            )}
          </div>
        ) : (
          <p className="leading-relaxed text-[#2d4d65]">
            {lang === 'fr' ? sc.plainCorrelationFr : sc.plainCorrelationEn}
          </p>
        )}
      </div>
    </div>
  );
}

function ComparisonBarsStoryChart({
  chapter,
  lang,
  onOpenDepartment,
}: {
  chapter: StoryChapter;
  lang: Language;
  onOpenDepartment: (deptId: string) => void;
}) {
  const cfg = chapter.bars;
  if (!cfg || !cfg.items.length) return null;

  const allVals = cfg.items.flatMap((it) =>
    [it.value, it.secondaryValue ?? 0, cfg.benchmarkValue ?? 0].filter((v) => Number.isFinite(v))
  );
  const maxVal = Math.max(15, ...allVals) * 1.12;

  const formatNum = (v: number) =>
    cfg.unit === 'pp' ? `+${v.toFixed(0)} pts` : `${Number.isInteger(v) ? v : v.toFixed(1)}%`;

  return (
    <div className="space-y-3.5">
      {(cfg.primaryLegendEn || cfg.secondaryLegendEn || cfg.benchmarkLabelEn) && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#2d4d65]">
          {cfg.primaryLegendEn && (
            <span className="inline-flex items-center gap-2 font-medium">
              <span className="w-3 h-2.5 rounded-sm bg-[#2D6099] inline-block" aria-hidden="true" />
              {lang === 'fr' ? cfg.primaryLegendFr : cfg.primaryLegendEn}
            </span>
          )}
          {cfg.secondaryLegendEn && (
            <span className="inline-flex items-center gap-2 font-medium">
              <span
                className="w-3 h-2.5 rounded-sm bg-[#d9e7f3] border border-[#2D6099] inline-block"
                aria-hidden="true"
              />
              {lang === 'fr' ? cfg.secondaryLegendFr : cfg.secondaryLegendEn}
            </span>
          )}
          {cfg.benchmarkLabelEn && cfg.benchmarkValue !== undefined && cfg.benchmarkValue !== null && (
            <span className="inline-flex items-center gap-2 font-semibold text-[#083c6b]">
              <span className="w-3 border-t-2 border-dashed border-[#083c6b] inline-block" aria-hidden="true" />
              {lang === 'fr' ? cfg.benchmarkLabelFr : cfg.benchmarkLabelEn}
            </span>
          )}
        </div>
      )}

      <div className="space-y-3">
        {cfg.items.map((item: StoryBarItem) => {
          const primaryPct = Math.min(100, (item.value / maxVal) * 100);
          const secondaryPct =
            item.secondaryValue !== null && item.secondaryValue !== undefined
              ? Math.min(100, (item.secondaryValue / maxVal) * 100)
              : null;
          const benchPct =
            cfg.benchmarkValue !== null && cfg.benchmarkValue !== undefined
              ? Math.min(100, (cfg.benchmarkValue / maxVal) * 100)
              : null;
          const barColor =
            item.tone === 'alert'
              ? 'bg-[#B23844]'
              : item.tone === 'muted'
              ? 'bg-[#6b8aa3]'
              : 'bg-[#2D6099]';

          const Wrapper = item.deptId ? 'button' : 'div';
          return (
            <Wrapper
              key={item.id}
              {...(item.deptId
                ? {
                    type: 'button' as const,
                    onClick: () => onOpenDepartment(item.deptId!),
                  }
                : {})}
              className={`w-full text-left block rounded-lg p-2.5 border border-[#e3edf5] bg-[#fbfdff] ${
                item.deptId ? 'hover:border-[#2D6099] hover:bg-[#f2f7fc] transition-colors cursor-pointer' : ''
              }`}
            >
              <div className="flex items-baseline justify-between gap-3 mb-1.5">
                <span className="text-xs sm:text-[13px] font-semibold text-[#173044] leading-snug">
                  {lang === 'fr' ? item.labelFr : item.labelEn}
                </span>
                <span className="text-xs sm:text-[13px] font-bold tabular-nums shrink-0 text-[#173044]">
                  <span className={item.tone === 'alert' ? 'text-[#9c3442]' : 'text-[#083c6b]'}>
                    {formatNum(item.value)}
                  </span>
                  {item.secondaryValue !== null && item.secondaryValue !== undefined && (
                    <span className="text-[#486174] font-medium ml-2">
                      / {formatNum(item.secondaryValue)}
                    </span>
                  )}
                </span>
              </div>

              <div className="relative space-y-1">
                <div className="h-3 w-full rounded bg-[#edf3f8] overflow-hidden relative">
                  <div
                    className={`h-full rounded ${barColor} transition-all duration-300`}
                    style={{ width: `${Math.max(2, primaryPct)}%` }}
                  />
                  {benchPct !== null && (
                    <div
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 border-l-2 border-dashed border-[#083c6b]"
                      style={{ left: `${benchPct}%` }}
                    />
                  )}
                </div>

                {secondaryPct !== null && (
                  <div className="h-2.5 w-full rounded bg-[#edf3f8] overflow-hidden relative">
                    <div
                      className="h-full rounded bg-[#cfe1f0] border border-[#2D6099]/60 transition-all duration-300"
                      style={{ width: `${Math.max(2, secondaryPct)}%` }}
                    />
                  </div>
                )}
              </div>

              {(item.noteEn || item.noteFr) && (
                <p className="mt-1.5 text-[11px] text-[#486174]">
                  {lang === 'fr' ? item.noteFr : item.noteEn}
                </p>
              )}
            </Wrapper>
          );
        })}
      </div>
    </div>
  );
}

function MultiSeriesCurveStoryChart({
  chapter,
  lang,
  recentUpdates,
}: {
  chapter: StoryChapter;
  lang: Language;
  recentUpdates: RecentUpdates2026Partition | null;
}) {
  const cfg = chapter.curve;
  const [selectedCareerOrg, setSelectedCareerOrg] = useState<string>('Public Service');
  const [cafComponent, setCafComponent] = useState<'regular' | 'reserve'>('regular');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const activeSeries: StoryCurveSeries[] = useMemo(() => {
    if (!cfg) return [];
    if (cfg.supportsCareerOrgSwitch && recentUpdates) {
      return buildCareerServiceSeriesForOrg(recentUpdates, selectedCareerOrg);
    }
    if (cfg.supportsCafComponentSwitch && recentUpdates) {
      return buildCafDepartureSeries(recentUpdates, cafComponent);
    }
    return cfg.series;
  }, [cfg, recentUpdates, selectedCareerOrg, cafComponent]);

  if (!cfg || !activeSeries.length) {
    return (
      <div className="p-6 text-center text-xs text-[#486174]">
        {t(lang, 'Loading newly integrated dataset…', 'Chargement du nouveau jeu de données…')}
      </div>
    );
  }

  const xCount = Math.max(...activeSeries.map((s) => s.points.length));
  const allYs = activeSeries.flatMap((s) =>
    s.points.map((p) => p.y).filter((v): v is number => v !== null && Number.isFinite(v))
  );
  const yMin = cfg.yMin !== undefined ? Math.min(cfg.yMin, ...allYs) : 0;
  const yMax = Math.max(cfg.yMax ?? 100, ...allYs, yMin + 10);

  const width = 640;
  const height = 340;
  const pad = { top: 24, right: 28, bottom: 52, left: 54 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const sx = (idx: number) =>
    pad.left + (xCount <= 1 ? innerW / 2 : (idx / (xCount - 1)) * innerW);
  const sy = (v: number) => pad.top + innerH - ((v - yMin) / Math.max(1, yMax - yMin)) * innerH;

  const yTicks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4);
  const xLabels = activeSeries[0]?.points || [];

  const careerOrgs = recentUpdates?.careerByService2024.organizations || [];

  return (
    <div className="space-y-3">
      {/* Interactive Dataset Controls */}
      {cfg.supportsCareerOrgSwitch && careerOrgs.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d3e1ed] bg-[#f7fafd] px-3 py-2">
          <label
            htmlFor="story-career-org-select"
            className="text-xs font-semibold text-[#173044]"
          >
            {t(lang, 'Compare organization (71 available):', 'Comparer une organisation (71 disponibles) :')}
          </label>
          <select
            id="story-career-org-select"
            value={selectedCareerOrg}
            onChange={(e) => setSelectedCareerOrg(e.target.value)}
            className="text-xs font-medium text-[#173044] bg-white border border-[#b9cad8] rounded-md px-2.5 py-1.5 max-w-full sm:max-w-[300px]"
          >
            {careerOrgs.map((org) => (
              <option key={org.en} value={org.en}>
                {lang === 'fr' ? org.fr : org.en}
              </option>
            ))}
          </select>
        </div>
      )}

      {cfg.supportsCafComponentSwitch && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d3e1ed] bg-[#f7fafd] px-3 py-2">
          <span className="text-xs font-semibold text-[#173044]">
            {t(lang, 'Military component:', 'Composante militaire :')}
          </span>
          <div className="inline-flex rounded-md border border-[#b9cad8] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setCafComponent('regular')}
              className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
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
              className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                cafComponent === 'reserve'
                  ? 'bg-[#083c6b] text-white'
                  : 'text-[#2d4d65] hover:text-[#083c6b]'
              }`}
            >
              {t(lang, 'Primary Reserve', 'Première réserve')}
            </button>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
        {activeSeries.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-2 font-semibold text-[#173044]">
            <svg width="20" height="8" aria-hidden="true">
              <line
                x1="0"
                y1="4"
                x2="20"
                y2="4"
                stroke={s.color}
                strokeWidth="2.5"
                strokeDasharray={s.dashed ? '4,3' : undefined}
              />
            </svg>
            {lang === 'fr' ? s.labelFr : s.labelEn}
          </span>
        ))}
      </div>

      {/* SVG Curve Chart */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={lang === 'fr' ? chapter.visualTitleFr : chapter.visualTitleEn}
        className="w-full h-auto block select-none"
        style={{ fontFamily: FONT_STACK }}
      >
        <rect
          x={pad.left}
          y={pad.top}
          width={innerW}
          height={innerH}
          fill="#fafcfe"
          stroke="#d3e1ed"
          rx={4}
        />

        {/* Horizontal gridlines */}
        {yTicks.map((tick, i) => (
          <g key={`cy-${i}`}>
            <line
              x1={pad.left}
              x2={pad.left + innerW}
              y1={sy(tick)}
              y2={sy(tick)}
              stroke="#e7eff6"
              strokeDasharray="2,3"
            />
            <text
              x={pad.left - 10}
              y={sy(tick) + 4}
              textAnchor="end"
              fill="#486174"
              fontSize="11"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {Math.round(tick)}%
            </text>
          </g>
        ))}

        {/* X labels & hover guides */}
        {xLabels.map((pt, idx) => (
          <g key={`cx-${idx}`}>
            {hoveredIdx === idx && (
              <line
                x1={sx(idx)}
                x2={sx(idx)}
                y1={pad.top}
                y2={pad.top + innerH}
                stroke="#0a5795"
                strokeWidth={1}
                strokeDasharray="3,3"
              />
            )}
            <text
              x={sx(idx)}
              y={pad.top + innerH + 20}
              textAnchor="middle"
              fill={hoveredIdx === idx ? '#083c6b' : '#486174'}
              fontSize={xCount > 8 ? '10' : '11.5'}
              fontWeight={hoveredIdx === idx ? '700' : '500'}
            >
              {lang === 'fr' ? pt.xLabelFr : pt.xLabelEn}
            </text>
          </g>
        ))}

        {/* Series paths & points */}
        {(() => {
          // Pre-compute collision-free label Y positions for each x-index across all visible series
          const labelYBySeriesIdx = new Map<string, number>();
          for (let idx = 0; idx < xCount; idx++) {
            const entries = activeSeries
              .map((s) => ({
                id: s.id,
                yVal: s.points[idx]?.y ?? null,
                dashed: Boolean(s.dashed),
              }))
              .filter((e): e is { id: string; yVal: number; dashed: boolean } => e.yVal !== null && Number.isFinite(e.yVal))
              .sort((a, b) => b.yVal - a.yVal); // top (highest value = smallest SVG y) to bottom

            const placed: Array<{ id: string; labelY: number }> = [];
            entries.forEach((entry, rank) => {
              const cy = sy(entry.yVal);
              const hasCloseUpper = entries
                .slice(0, rank)
                .some((o) => Math.abs(sy(o.yVal) - cy) < 18);
              let targetY = hasCloseUpper ? cy + 15 : cy - 9;
              for (const prev of placed) {
                if (Math.abs(targetY - prev.labelY) < 13) {
                  targetY = Math.max(targetY, prev.labelY + 13);
                }
              }
              placed.push({ id: entry.id, labelY: targetY });
              labelYBySeriesIdx.set(`${entry.id}-${idx}`, targetY);
            });
          }

          return activeSeries.map((s) => {
            const validSegments: string[] = [];
            let currentCmd = 'M';
            s.points.forEach((pt, idx) => {
              if (pt.y === null || !Number.isFinite(pt.y)) {
                currentCmd = 'M';
                return;
              }
              validSegments.push(`${currentCmd}${sx(idx).toFixed(1)},${sy(pt.y).toFixed(1)}`);
              currentCmd = 'L';
            });
            return (
              <g key={s.id}>
                {validSegments.length > 1 && (
                  <path
                    d={validSegments.join(' ')}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2.8}
                    strokeDasharray={s.dashed ? '6,4' : undefined}
                  />
                )}
                {s.points.map((pt, idx) => {
                  if (pt.y === null || !Number.isFinite(pt.y)) return null;
                  const cx = sx(idx);
                  const cy = sy(pt.y);
                  const showDirectLabel =
                    xCount <= 5 || pt.xLabelEn === '20y' || pt.xLabelEn === '0y' || pt.xLabelEn === '25y';
                  const labelY = labelYBySeriesIdx.get(`${s.id}-${idx}`) ?? cy - 9;
                  const isFirstX = idx === 0;
                  const isLastX = idx === xCount - 1;
                  return (
                    <g
                      key={`${s.id}-${idx}`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx((c) => (c === idx ? null : c))}
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={hoveredIdx === idx ? 6 : 4.5}
                        fill={s.color}
                        stroke="#ffffff"
                        strokeWidth={1.6}
                      />
                      {showDirectLabel && (
                        <text
                          x={isFirstX ? cx + 8 : isLastX ? cx - 6 : cx}
                          y={labelY}
                          textAnchor={isFirstX ? 'start' : isLastX ? 'end' : 'middle'}
                          fill={s.color}
                          fontSize="11"
                          fontWeight="700"
                          style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                          {pt.y.toFixed(pt.y % 1 === 0 ? 0 : 1)}%
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          });
        })()}

        {/* Y axis title */}
        <text
          transform="rotate(-90)"
          x={-(pad.top + innerH / 2)}
          y={15}
          textAnchor="middle"
          fill="#173044"
          fontSize="11.5"
          fontWeight="600"
        >
          {lang === 'fr' ? cfg.yLabelFr : cfg.yLabelEn}
        </text>
      </svg>

      {/* Hover Readout Strip */}
      <div className="rounded-lg border border-[#d3e1ed] bg-[#f7fafd] px-3.5 py-2.5 text-xs text-[#2d4d65] flex flex-wrap items-center gap-x-4 gap-y-1">
        {hoveredIdx !== null && xLabels[hoveredIdx] ? (
          <>
            <strong className="text-[#083c6b]">
              {lang === 'fr' ? xLabels[hoveredIdx].xLabelFr : xLabels[hoveredIdx].xLabelEn}:
            </strong>
            {activeSeries.map((s) => {
              const pt = s.points[hoveredIdx];
              return (
                <span key={s.id} className="tabular-nums">
                  {lang === 'fr' ? s.labelFr : s.labelEn}:{' '}
                  <strong className="text-[#173044]">
                    {pt?.y !== null && pt?.y !== undefined
                      ? `${pt.y.toFixed(pt.y % 1 === 0 ? 0 : 1)}%`
                      : t(lang, 'Not published', 'Non publié')}
                  </strong>
                  {pt?.count ? (
                    <span className="text-[#486174] ml-1">
                      ({pt.count.toLocaleString(lang === 'fr' ? 'fr-CA' : 'en-CA')})
                    </span>
                  ) : null}
                </span>
              );
            })}
          </>
        ) : (
          <span>
            {t(
              lang,
              'Hover any point along the curve to inspect exact percentages and published counts.',
              'Survolez un point sur la courbe pour voir les pourcentages exacts et les effectifs publiés.'
            )}
          </span>
        )}
      </div>
    </div>
  );
}

export function GuidedStorytellingView({
  snapshot,
  lang,
  reducedMotion,
  initialStoryId,
  initialStepIndex = 0,
  onStoryStateChange,
  onExploreLink,
  onOpenDepartment,
  onCopyShareLink,
  shareLinkCopied,
}: GuidedStorytellingViewProps) {
  const [recentUpdates, setRecentUpdates] = useState<RecentUpdates2026Partition | null>(null);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    fetchPartition<RecentUpdates2026Partition>('recent-updates-2026.json')
      .then((data) => {
        if (active) setRecentUpdates(data);
      })
      .catch(() => {
        // Non-blocking fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const stories = useMemo(
    () => buildGuidedStories(snapshot, recentUpdates),
    [snapshot, recentUpdates]
  );

  const [storyIdx, setStoryIdx] = useState<number>(() => {
    if (!initialStoryId) return 0;
    const found = stories.findIndex((s) => s.id === initialStoryId);
    return found >= 0 ? found : 0;
  });

  const [chapterIdx, setChapterIdx] = useState<number>(() => Math.max(0, initialStepIndex));

  const currentStory = stories[storyIdx] || stories[0];
  const boundedChapterIdx = Math.min(chapterIdx, Math.max(0, currentStory.chapters.length - 1));
  const currentChapter = currentStory.chapters[boundedChapterIdx] || currentStory.chapters[0];

  // Sync URL state when story or chapter changes
  useEffect(() => {
    onStoryStateChange?.(currentStory.id, boundedChapterIdx);
  }, [currentStory.id, boundedChapterIdx, onStoryStateChange]);

  const goNext = () => {
    if (boundedChapterIdx < currentStory.chapters.length - 1) {
      setChapterIdx(boundedChapterIdx + 1);
    } else if (storyIdx < stories.length - 1) {
      setStoryIdx(storyIdx + 1);
      setChapterIdx(0);
    } else {
      setAutoPlay(false);
    }
  };

  const goPrev = () => {
    if (boundedChapterIdx > 0) {
      setChapterIdx(boundedChapterIdx - 1);
    } else if (storyIdx > 0) {
      const prevStory = stories[storyIdx - 1];
      setStoryIdx(storyIdx - 1);
      setChapterIdx(prevStory.chapters.length - 1);
    }
  };

  // Keyboard navigation (Left / Right arrows)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setAutoPlay(false);
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setAutoPlay(false);
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Optional guided auto-advance playback (respects reduced motion)
  useEffect(() => {
    if (!autoPlay || reducedMotion) return;
    const id = window.setInterval(() => {
      goNext();
    }, 8500);
    return () => window.clearInterval(id);
  });

  const isFirstOverall = storyIdx === 0 && boundedChapterIdx === 0;
  const isLastOverall =
    storyIdx === stories.length - 1 && boundedChapterIdx === currentStory.chapters.length - 1;
  const isLastInStory = boundedChapterIdx === currentStory.chapters.length - 1;

  return (
    <div className="space-y-4">
      {/* Header & Curated Story Picker */}
      <section className="gc-card p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0a5795]">
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {t(
                  lang,
                  'Guided Storytelling Mode · 6 curated narratives · Real federal data',
                  'Mode parcours narratif · 6 récits guidés · Données fédérales vérifiées'
                )}
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-[#083c6b] tracking-tight text-balance">
              {t(
                lang,
                'Walk through the key stories and correlations in federal equity data',
                'Parcourez les grands récits et corrélations des données fédérales sur l’équité'
              )}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!reducedMotion && (
              <button
                type="button"
                onClick={() => setAutoPlay((p) => !p)}
                aria-pressed={autoPlay}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[0.48rem] border transition-colors whitespace-nowrap cursor-pointer ${
                  autoPlay
                    ? 'bg-[#083c6b] text-white border-[#083c6b]'
                    : 'bg-white text-[#173044] border-[#b9cad8] hover:bg-[#eaf3fb]'
                }`}
              >
                {autoPlay ? (
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {autoPlay
                    ? t(lang, 'Pause walkthrough', 'Mettre en pause')
                    : t(lang, 'Auto-advance', 'Lecture guidée')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#173044] bg-white hover:bg-[#eaf3fb] border border-[#b9cad8] rounded-[0.48rem] transition-colors whitespace-nowrap cursor-pointer"
            >
              {shareLinkCopied ? (
                <Check className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-[#0a5795]" aria-hidden="true" />
              )}
              <span>
                {shareLinkCopied
                  ? t(lang, 'Chapter link copied', 'Lien du chapitre copié')
                  : t(lang, 'Share chapter', 'Partager ce chapitre')}
              </span>
            </button>
          </div>
        </div>

        {/* 6-Story Selector Grid (balanced 3x2 on desktop) */}
        <div
          role="tablist"
          aria-label={t(lang, 'Guided stories', 'Parcours narratifs')}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
        >
          {stories.map((story, idx) => {
            const active = idx === storyIdx;
            return (
              <button
                key={story.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setAutoPlay(false);
                  setStoryIdx(idx);
                  setChapterIdx(0);
                }}
                className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-1 ${
                  active
                    ? 'bg-[#eaf3fb] border-[#083c6b] text-[#083c6b]'
                    : 'bg-white border-[#d3e1ed] text-[#173044] hover:border-[#2D6099] hover:bg-[#f7fafd]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className={active ? 'text-[#083c6b]' : 'text-[#486174]'}>
                    {t(lang, `Story ${idx + 1}`, `Récit ${idx + 1}`)} · {story.chapters.length}{' '}
                    {t(lang, 'steps', 'étapes')}
                  </span>
                  {story.hasNewData && (
                    <span className="text-[#9c3442] font-bold">
                      {t(lang, 'New data', 'Nouveau')}
                    </span>
                  )}
                </div>
                <div className="text-[13px] font-bold leading-snug">
                  {lang === 'fr' ? story.shortTitleFr : story.shortTitleEn}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Story Progress Rail */}
      <div className="gc-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[#083c6b]">
            {lang === 'fr' ? currentStory.shortTitleFr : currentStory.shortTitleEn}
          </span>
          <span aria-hidden="true" className="text-[#8aa4ba]">
            ·
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {currentStory.chapters.map((ch, idx) => {
              const isCurrent = idx === boundedChapterIdx;
              const isDone = idx < boundedChapterIdx;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setChapterIdx(idx);
                  }}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`px-2.5 py-1 text-xs rounded-[0.42rem] font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    isCurrent
                      ? 'bg-[#083c6b] text-white'
                      : isDone
                      ? 'bg-[#eaf3fb] text-[#083c6b] hover:bg-[#d8e9f8]'
                      : 'bg-[#f1f6f9] text-[#486174] hover:text-[#083c6b]'
                  }`}
                >
                  {idx + 1}. {lang === 'fr' ? ch.kickerFr.split('·')[1]?.trim() || `Étape ${idx + 1}` : ch.kickerEn.split('·')[1]?.trim() || `Step ${idx + 1}`}
                </button>
              );
            })}
          </div>
        </div>

        <span className="text-[11px] text-[#486174] hidden sm:inline">
          {t(lang, 'Tip: use ← and → arrow keys to step through chapters', 'Astuce : utilisez les flèches ← et → pour naviguer')}
        </span>
      </div>

      {/* Main 2-Column Editorial Narrative + Live Synchronized Chart Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Narrative Column */}
        <article className="lg:col-span-5 gc-card p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#0a5795]">
              {lang === 'fr' ? currentChapter.kickerFr : currentChapter.kickerEn}
            </div>
            <h2 className="text-xl sm:text-[22px] font-bold text-[#083c6b] leading-snug text-balance">
              {lang === 'fr' ? currentChapter.headlineFr : currentChapter.headlineEn}
            </h2>
          </div>

          {/* Strict Military vs Civilian Regime Notice when applicable */}
          {(currentChapter.regimeNoticeEn || currentChapter.regimeNoticeFr) && (
            <div className="rounded-lg border border-[#d9b8be] bg-[#fdf5f6] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#6f1e29]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#9c3442]" aria-hidden="true" />
              <p className="leading-relaxed font-medium">
                {lang === 'fr' ? currentChapter.regimeNoticeFr : currentChapter.regimeNoticeEn}
              </p>
            </div>
          )}

          {/* Key Live Metrics Strip */}
          {currentChapter.keyStats.length > 0 && (
            <div
              className={`grid gap-3 py-3 border-y border-[#d3e1ed] ${
                currentChapter.keyStats.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
              }`}
            >
              {currentChapter.keyStats.map((st, idx) => (
                <div key={idx} className="space-y-0.5 min-w-0">
                  <div
                    className={`text-base sm:text-lg font-bold tabular-nums leading-tight ${
                      st.tone === 'alert'
                        ? 'text-[#9c3442]'
                        : st.tone === 'primary'
                        ? 'text-[#083c6b]'
                        : 'text-[#173044]'
                    }`}
                  >
                    {st.value}
                  </div>
                  <div className="text-[11px] text-[#486174] leading-snug">
                    {lang === 'fr' ? st.labelFr : st.labelEn}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Plain-Language Narrative Paragraphs */}
          <div className="space-y-3 text-sm sm:text-[14.5px] leading-relaxed text-[#173044]">
            {(lang === 'fr' ? currentChapter.narrativeFr : currentChapter.narrativeEn).map(
              (paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              )
            )}
          </div>

          {/* Stakeholder Takeaway Box (clean hairline surface, zero border-l-4) */}
          <div className="rounded-lg border border-[#d3e1ed] bg-[#f4f8fc] p-3.5 space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#083c6b]">
              {t(lang, 'What this means in practice', 'Ce que cela signifie concrètement')}
            </div>
            <p className="text-xs sm:text-[13px] text-[#173044] leading-relaxed">
              {lang === 'fr' ? currentChapter.takeawayFr : currentChapter.takeawayEn}
            </p>
          </div>

          {/* Explore Live CTA */}
          <button
            type="button"
            onClick={() => onExploreLink(currentChapter.exploreLink)}
            className="w-full inline-flex items-center justify-between gap-2 px-4 py-2.5 text-xs sm:text-[13px] font-semibold text-[#083c6b] bg-[#eaf3fb] hover:bg-[#d8e9f8] border border-[#b9cad8] rounded-lg transition-colors cursor-pointer"
          >
            <span>
              {lang === 'fr'
                ? currentChapter.exploreLink.labelFr
                : currentChapter.exploreLink.labelEn}
            </span>
            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>

          {/* Chapter Navigation Controls */}
          <div className="pt-2 border-t border-[#d3e1ed] flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={isFirstOverall}
              onClick={() => {
                setAutoPlay(false);
                goPrev();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-[0.48rem] border border-[#b9cad8] text-[#173044] bg-white hover:bg-[#eaf3fb] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'Previous', 'Précédent')}</span>
            </button>

            <span className="text-xs font-medium text-[#486174] tabular-nums">
              {t(
                lang,
                `Story ${storyIdx + 1}/${stories.length} · Step ${boundedChapterIdx + 1}/${currentStory.chapters.length}`,
                `Récit ${storyIdx + 1}/${stories.length} · Étape ${boundedChapterIdx + 1}/${currentStory.chapters.length}`
              )}
            </span>

            <button
              type="button"
              disabled={isLastOverall}
              onClick={() => {
                setAutoPlay(false);
                goNext();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-[0.48rem] bg-[#2D6099] hover:bg-[#083c6b] text-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <span>
                {isLastOverall
                  ? t(lang, 'End of stories', 'Fin des récits')
                  : isLastInStory
                  ? t(lang, 'Next story', 'Récit suivant')
                  : t(lang, 'Next chapter', 'Chapitre suivant')}
              </span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Right Synchronized Interactive Visualization Stage */}
        <section
          aria-live="polite"
          className="lg:col-span-7 lg:sticky lg:top-24 gc-card p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1 border-b border-[#e3edf5] pb-3">
            <h3 className="text-base sm:text-lg font-bold text-[#173044] leading-snug">
              {lang === 'fr' ? currentChapter.visualTitleFr : currentChapter.visualTitleEn}
            </h3>
            <p className="text-xs text-[#486174]">
              {lang === 'fr' ? currentChapter.visualSubtitleFr : currentChapter.visualSubtitleEn}
            </p>
          </div>

          {(currentChapter.visualKind === 'correlation_scatter' ||
            currentChapter.visualKind === 'quadrant_spotlight') && (
            <ScatterStoryChart
              chapter={currentChapter}
              lang={lang}
              onOpenDepartment={onOpenDepartment}
            />
          )}

          {currentChapter.visualKind === 'comparison_bars' && (
            <ComparisonBarsStoryChart
              chapter={currentChapter}
              lang={lang}
              onOpenDepartment={onOpenDepartment}
            />
          )}

          {currentChapter.visualKind === 'multi_series_curve' && (
            <MultiSeriesCurveStoryChart
              chapter={currentChapter}
              lang={lang}
              recentUpdates={recentUpdates}
            />
          )}

          <div className="pt-2 border-t border-[#e3edf5] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#486174]">
            <span>
              <strong>{t(lang, 'Source:', 'Source :')}</strong>{' '}
              {lang === 'fr' ? currentChapter.sourceFr : currentChapter.sourceEn}
            </span>
            <span>{lang === 'fr' ? currentStory.audienceFr : currentStory.audienceEn}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
