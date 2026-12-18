import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { RotateCcw } from 'lucide-react';
import { Language, ScatterPoint } from '../types/equity';
import { t } from '../utils/i18n';

const SECTOR_COLORS: Record<string, string> = {
  'Economic, Social & Infrastructure': '#2D6099',
  'Central Agencies & Operations': '#083c6b',
  'Justice, Security & Border': '#B23844',
  'Regulators & Specialized Agencies': '#5584b5',
  'Indigenous, Culture & Heritage': '#9c3442',
  'Environment & Natural Resources': '#7a91a3',
  'Health & Public Safety': '#0a5795',
  'Defence & Foreign Affairs': '#486174',
};

const DEPT_SHORT_NAMES: Record<string, string> = {
  'Correctional Service Canada': 'CSC',
  'Canada Border Services Agency': 'CBSA',
  'Public Prosecution Service of Canada': 'PPSC',
  'Public Service Commission of Canada': 'PSC',
  'Canadian Human Rights Commission': 'CHRC',
  'Parole Board of Canada': 'PBC',
  'Employment and Social Development Canada': 'ESDC',
  'Public Services and Procurement Canada': 'PSPC',
  'Immigration, Refugees and Citizenship Canada': 'IRCC',
  'Royal Canadian Mounted Police (public service employees)': 'RCMP (PS)',
  'Shared Services Canada': 'SSC',
  'Department of Justice Canada': 'Justice',
  'Treasury Board of Canada Secretariat': 'TBS',
  'Privy Council Office': 'PCO',
  'Environment and Climate Change Canada': 'ECCC',
  'Fisheries and Oceans Canada': 'DFO',
  'Innovation, Science and Economic Development Canada': 'ISED',
  'Global Affairs Canada': 'GAC',
  'National Defence': 'DND',
  'Health Canada': 'HC',
  'Public Health Agency of Canada': 'PHAC',
  'Canada Revenue Agency': 'CRA',
};

function shortDeptLabel(name: string, acronym: string): string {
  if (acronym) return acronym;
  if (DEPT_SHORT_NAMES[name]) return DEPT_SHORT_NAMES[name];
  const words = name.replace(/\(.*?\)/g, '').trim().split(/\s+/);
  if (words.length <= 2) return name.slice(0, 18);
  return `${words.slice(0, 2).join(' ')}…`;
}

interface D3ScatterPlotProps {
  points: ScatterPoint[];
  xLabel: string;
  yLabel: string;
  xUnit: '%' | 'pp' | 'count';
  yUnit: '%' | 'pp' | 'count';
  slope: number | null;
  intercept: number | null;
  showParityLine?: boolean;
  lang: Language;
  onOpenDepartment: (deptId: string) => void;
}

export function D3ScatterPlot({
  points,
  xLabel,
  yLabel,
  xUnit,
  yUnit,
  slope,
  intercept,
  showParityLine = false,
  lang,
  onOpenDepartment,
}: D3ScatterPlotProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [hovered, setHovered] = useState<ScatterPoint | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);

  const unitSuffix = (u: '%' | 'pp' | 'count') => (u === '%' ? '%' : u === 'pp' ? ' pts' : '');
  const activeSectors = [...new Set(points.map((p) => p.sector))];

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || points.length < 4) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    setIsZoomed(false);

    const width = 760;
    const height = 360;
    const margin = { top: 24, right: 28, bottom: 50, left: 62 };
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .style('width', '100%')
      .style('height', 'auto')
      .style('max-height', '400px')
      .style('display', 'block');

    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const rawMinX = d3.min(xs) ?? 0;
    const rawMaxX = d3.max(xs) ?? 100;
    const rawMinY = d3.min(ys) ?? 0;
    const rawMaxY = d3.max(ys) ?? 100;

    const spanX = Math.max(1, rawMaxX - rawMinX);
    const spanY = Math.max(1, rawMaxY - rawMinY);

    let domMinX = rawMinX - spanX * 0.09;
    let domMaxX = rawMaxX + spanX * 0.09;
    let domMinY = rawMinY - spanY * 0.11;
    let domMaxY = rawMaxY + spanY * 0.11;

    if (showParityLine) {
      const lo = Math.min(domMinX, domMinY);
      const hi = Math.max(domMaxX, domMaxY);
      domMinX = lo;
      domMaxX = hi;
      domMinY = lo;
      domMaxY = hi;
    }

    const baseX = d3.scaleLinear().domain([domMinX, domMaxX]).range([0, plotW]);
    const baseY = d3.scaleLinear().domain([domMinY, domMaxY]).range([plotH, 0]);

    const radiusScale = d3
      .scaleSqrt()
      .domain([0, d3.max(points, (p) => p.employees ?? 500) ?? 40000])
      .range([4.8, 11.5])
      .clamp(true);

    const clipId = `d3-scatter-clip-${Math.random().toString(36).slice(2, 8)}`;
    svg
      .append('defs')
      .append('clipPath')
      .attr('id', clipId)
      .append('rect')
      .attr('width', plotW)
      .attr('height', plotH);

    const root = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const gridGroup = root.append('g').attr('class', 'grid-layer');
    const xAxisGroup = root.append('g').attr('transform', `translate(0,${plotH})`);
    const yAxisGroup = root.append('g');

    // Axis titles
    root
      .append('text')
      .attr('x', plotW / 2)
      .attr('y', plotH + 40)
      .attr('text-anchor', 'middle')
      .attr('fill', '#173044')
      .attr('font-size', '12px')
      .attr('font-weight', '600')
      .text(`${xLabel}${xUnit !== 'count' ? ` (${xUnit})` : ''}`);

    root
      .append('text')
      .attr('x', -46)
      .attr('y', plotH / 2)
      .attr('text-anchor', 'middle')
      .attr('transform', `rotate(-90, -46, ${plotH / 2})`)
      .attr('fill', '#173044')
      .attr('font-size', '12px')
      .attr('font-weight', '600')
      .text(`${yLabel}${yUnit !== 'count' ? ` (${yUnit})` : ''}`);

    const plotArea = root.append('g').attr('clip-path', `url(#${clipId})`);

    const meanX = d3.mean(xs) ?? 0;
    const meanY = d3.mean(ys) ?? 0;

    const meanXLine = plotArea
      .append('line')
      .attr('y1', 0)
      .attr('y2', plotH)
      .attr('stroke', '#7a91a3')
      .attr('stroke-dasharray', '3 3')
      .attr('stroke-width', 1);

    const meanYLine = plotArea
      .append('line')
      .attr('x1', 0)
      .attr('x2', plotW)
      .attr('stroke', '#7a91a3')
      .attr('stroke-dasharray', '3 3')
      .attr('stroke-width', 1);

    const parityLine = showParityLine
      ? plotArea
          .append('line')
          .attr('stroke', '#9c3442')
          .attr('stroke-dasharray', '4 4')
          .attr('stroke-width', 1.4)
          .attr('opacity', 0.7)
      : null;

    const parityLabel = showParityLine
      ? plotArea
          .append('text')
          .attr('fill', '#9c3442')
          .attr('font-size', '10px')
          .attr('font-weight', '600')
          .text(t(lang, 'Equal line (y = x)', 'Ligne d’égalité (y = x)'))
      : null;

    const regLine =
      slope !== null && intercept !== null
        ? plotArea
            .append('line')
            .attr('stroke', '#083c6b')
            .attr('stroke-width', 2.2)
            .attr('stroke-dasharray', '6 3')
            .attr('opacity', 0.85)
        : null;

    const dotGroups = plotArea
      .selectAll<SVGGElement, ScatterPoint>('g.dot-node')
      .data(points, (d) => d.deptId)
      .join('g')
      .attr('class', 'dot-node')
      .attr('role', 'button')
      .attr('tabindex', 0)
      .attr(
        'aria-label',
        (d) =>
          `${lang === 'fr' ? d.nameFr : d.name}: ${xLabel} ${d.x}${unitSuffix(xUnit)}, ${yLabel} ${d.y}${unitSuffix(yUnit)}`
      )
      .style('cursor', 'pointer')
      .on('mouseenter', function (_, d) {
        setHovered(d);
        d3.select(this)
          .raise()
          .select('circle.main-dot')
          .attr('r', radiusScale(d.employees ?? 500) + 2.5)
          .attr('fill-opacity', 1)
          .attr('stroke', '#173044')
          .attr('stroke-width', 1.8);
      })
      .on('mouseleave', function (_, d) {
        setHovered(null);
        d3.select(this)
          .select('circle.main-dot')
          .attr('r', radiusScale(d.employees ?? 500))
          .attr('fill-opacity', 0.82)
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.2);
      })
      .on('click', (_, d) => onOpenDepartment(d.deptId))
      .on('keydown', (e: KeyboardEvent, d) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDepartment(d.deptId);
        }
      });

    dotGroups
      .filter((d) => d.isOutlier)
      .append('circle')
      .attr('class', 'outlier-ring')
      .attr('r', (d) => radiusScale(d.employees ?? 500) + 3.5)
      .attr('fill', 'none')
      .attr('stroke', '#B23844')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '2.5 2');

    dotGroups
      .append('circle')
      .attr('class', 'main-dot')
      .attr('r', (d) => radiusScale(d.employees ?? 500))
      .attr('fill', (d) => SECTOR_COLORS[d.sector] || '#2D6099')
      .attr('fill-opacity', 0.82)
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.2);

    dotGroups
      .filter((d) => d.isOutlier)
      .append('text')
      .attr('class', 'outlier-label')
      .attr('dy', '0.35em')
      .attr('font-size', '10px')
      .attr('font-weight', '700')
      .attr('fill', '#173044')
      .style('pointer-events', 'none')
      .text((d) => shortDeptLabel(d.name, d.acronym));

    const renderWithScales = (sx: d3.ScaleLinear<number, number>, sy: d3.ScaleLinear<number, number>) => {
      const xAxis = d3
        .axisBottom(sx)
        .ticks(6)
        .tickFormat((d) => `${Number(d).toFixed(1)}${xUnit === '%' ? '%' : ''}`);
      const yAxis = d3
        .axisLeft(sy)
        .ticks(5)
        .tickFormat((d) => `${Number(d).toFixed(1)}${yUnit === '%' ? '%' : ''}`);

      xAxisGroup.call(xAxis);
      yAxisGroup.call(yAxis);

      xAxisGroup.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px');
      yAxisGroup.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px');
      xAxisGroup.selectAll('path, line').attr('stroke', '#b9cad8');
      yAxisGroup.selectAll('path, line').attr('stroke', '#b9cad8');

      // Subtle grid lines
      gridGroup.selectAll('*').remove();
      gridGroup
        .selectAll('line.gx')
        .data(sx.ticks(6))
        .join('line')
        .attr('class', 'gx')
        .attr('x1', (d) => sx(d))
        .attr('x2', (d) => sx(d))
        .attr('y1', 0)
        .attr('y2', plotH)
        .attr('stroke', '#eaf3fb')
        .attr('stroke-width', 1);

      gridGroup
        .selectAll('line.gy')
        .data(sy.ticks(5))
        .join('line')
        .attr('class', 'gy')
        .attr('x1', 0)
        .attr('x2', plotW)
        .attr('y1', (d) => sy(d))
        .attr('y2', (d) => sy(d))
        .attr('stroke', '#eaf3fb')
        .attr('stroke-width', 1);

      meanXLine.attr('x1', sx(meanX)).attr('x2', sx(meanX));
      meanYLine.attr('y1', sy(meanY)).attr('y2', sy(meanY));

      if (parityLine && parityLabel) {
        const [d0, d1] = sx.domain();
        parityLine
          .attr('x1', sx(d0))
          .attr('y1', sy(d0))
          .attr('x2', sx(d1))
          .attr('y2', sy(d1));
        const midVal = d0 + (d1 - d0) * 0.82;
        parityLabel
          .attr('x', Math.min(plotW - 105, Math.max(8, sx(midVal))))
          .attr('y', Math.max(14, Math.min(plotH - 10, sy(midVal) - 6)));
      }

      if (regLine && slope !== null && intercept !== null) {
        const [d0, d1] = sx.domain();
        regLine
          .attr('x1', sx(d0))
          .attr('y1', sy(slope * d0 + intercept))
          .attr('x2', sx(d1))
          .attr('y2', sy(slope * d1 + intercept));
      }

      dotGroups.attr('transform', (d) => `translate(${sx(d.x)},${sy(d.y)})`);
      dotGroups.select<SVGTextElement>('text.outlier-label').each(function (d) {
        const px = sx(d.x);
        const r = radiusScale(d.employees ?? 500);
        const flipLeft = px > plotW * 0.76;
        d3.select(this)
          .attr('x', flipLeft ? -(r + 6) : r + 6)
          .attr('text-anchor', flipLeft ? 'end' : 'start');
      });
    };

    renderWithScales(baseX, baseY);

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 6])
      .translateExtent([
        [0, 0],
        [width, height],
      ])
      .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        const tform = event.transform;
        setIsZoomed(tform.k > 1.01 || Math.abs(tform.x) > 1 || Math.abs(tform.y) > 1);
        renderWithScales(tform.rescaleX(baseX), tform.rescaleY(baseY));
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom).on('dblclick.zoom', () => {
      svg.transition().duration(200).call(zoom.transform, d3.zoomIdentity);
    });
  }, [points, xLabel, yLabel, xUnit, yUnit, slope, intercept, showParityLine, lang, onOpenDepartment]);

  const handleResetZoom = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(200)
      .call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
  };

  if (points.length < 4) {
    return (
      <div className="py-12 text-center text-sm text-[#486174]">
        {t(
          lang,
          'Fewer than 4 departments have published data for both selected series under the current filters. Try widening Sector or switching Identity Group.',
          'Moins de 4 ministères disposent de données publiées pour ces deux séries selon les filtres actuels.'
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        {isZoomed && (
          <button
            type="button"
            onClick={handleResetZoom}
            className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#173044] bg-white border border-[#b9cad8] hover:bg-[#eaf3fb] rounded shadow-xs cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>{t(lang, 'Reset zoom', 'Réinitialiser le zoom')}</span>
          </button>
        )}

        <svg
          ref={svgRef}
          data-testid="d3-scatter-plot-svg"
          role="img"
          aria-label={t(
            lang,
            `Interactive D3 scatter plot of ${xLabel} versus ${yLabel} across ${points.length} organizations`,
            `Nuage de points interactif D3 de ${xLabel} contre ${yLabel} dans ${points.length} organismes`
          )}
        />

        {/* Synchronized inspection bar */}
        <div className="mt-2 min-h-[38px] px-3 py-2 bg-[#f7fafd] border border-[#d3e1ed] rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
          {hovered ? (
            <>
              <div className="font-semibold text-[#173044]">
                {lang === 'fr' ? hovered.nameFr : hovered.name}{' '}
                <span className="font-normal text-[#486174]">
                  · {hovered.sector}
                  {hovered.employees
                    ? ` · ${hovered.employees.toLocaleString()} ${t(lang, 'staff', 'empl.')}`
                    : ''}
                </span>
              </div>
              <div className="tabular-nums text-[#2d4d65]">
                {xLabel}: <strong className="text-[#173044]">{hovered.x}{unitSuffix(xUnit)}</strong> ·{' '}
                {yLabel}: <strong className="text-[#173044]">{hovered.y}{unitSuffix(yUnit)}</strong>
              </div>
            </>
          ) : (
            <span className="text-[#486174]">
              {t(
                lang,
                'Hover any circle for exact numbers · Scroll to zoom or drag to pan · Click any department to open its full dossier · Dashed crimson rings mark standout outliers.',
                'Survolez un cercle pour les chiffres exacts · Zoomez avec la molette · Cliquez sur un ministère pour ouvrir son dossier · Les anneaux rouges marquent les cas extrêmes.'
              )}
            </span>
          )}
        </div>
      </div>

      {/* Sector legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#2d4d65] pt-1">
        {activeSectors.map((sec) => (
          <span key={sec} className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
              style={{ backgroundColor: SECTOR_COLORS[sec] || '#2D6099' }}
              aria-hidden="true"
            />
            <span>{sec}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
