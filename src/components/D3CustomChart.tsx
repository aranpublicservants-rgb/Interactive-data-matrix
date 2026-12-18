import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Language } from '../types/equity';
import { BuiltChartPayload, CustomChartConfig } from '../utils/chartBuilder';
import { t } from '../utils/i18n';

interface D3CustomChartProps {
  payload: BuiltChartPayload;
  config: CustomChartConfig;
  lang: Language;
  svgRef: React.RefObject<SVGSVGElement | null>;
  onOpenDepartment: (deptId: string) => void;
}

interface HoverTip {
  x: number;
  y: number;
  title: string;
  line1: string;
  line2?: string;
}

const TIMELINE_COLORS = ['#083c6b', '#2D6099', '#B23844', '#5584b5', '#486174', '#9c3442'];

function unitSuf(u: '%' | 'pp' | 'count'): string {
  return u === '%' ? '%' : u === 'pp' ? ' pts' : '';
}

export function D3CustomChart({
  payload,
  config,
  lang,
  svgRef,
  onOpenDepartment,
}: D3CustomChartProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [tip, setTip] = useState<HoverTip | null>(null);

  const hasData =
    (config.chartType === 'bar' && payload.barRows.length > 0) ||
    (config.chartType === 'dumbbell' && payload.dumbbellRows.length > 0) ||
    (config.chartType === 'scatter' && payload.scatterRows.length >= 4) ||
    (config.chartType === 'sector' && payload.sectorRows.length > 0) ||
    (config.chartType === 'timeline' && payload.timelineSeries.length > 0) ||
    (config.chartType === 'groups' && payload.groupRows.length > 0) ||
    (config.chartType === 'profile' && payload.profileRows.length > 0);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || !hasData) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animMs = reducedMotion ? 0 : 220;

    const showTip = (event: MouseEvent, data: Omit<HoverTip, 'x' | 'y'>) => {
      const host = hostRef.current;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      const x = Math.max(12, Math.min(rect.width - 250, event.clientX - rect.left + 12));
      const y = Math.max(12, Math.min(rect.height - 96, event.clientY - rect.top - 14));
      setTip({ ...data, x, y });
    };

    const suf = unitSuf(payload.unit);
    const sSuf = unitSuf(payload.secondaryUnit);
    const fontFamily = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';

    const width = 780;
    const headerH = 66;
    const footerH = 26;

    const drawHeaderFooter = (totalH: number) => {
      svg
        .attr('xmlns', 'http://www.w3.org/2000/svg')
        .attr('viewBox', `0 0 ${width} ${totalH}`)
        .style('width', '100%')
        .style('height', 'auto')
        .style('display', 'block')
        .style('font-family', fontFamily);

      // Crisp white background so exported PNG/SVG looks slide-ready
      svg
        .append('rect')
        .attr('x', 0)
        .attr('y', 0)
        .attr('width', width)
        .attr('height', totalH)
        .attr('fill', '#ffffff');

      // ARAN top subtle bar
      svg
        .append('rect')
        .attr('x', 0)
        .attr('y', 0)
        .attr('width', width)
        .attr('height', 4)
        .attr('fill', '#2D6099');

      svg
        .append('text')
        .attr('x', 24)
        .attr('y', 30)
        .attr('fill', '#173044')
        .attr('font-size', '16px')
        .attr('font-weight', '700')
        .text(payload.title.length > 74 ? `${payload.title.slice(0, 73)}…` : payload.title);

      svg
        .append('text')
        .attr('x', 24)
        .attr('y', 49)
        .attr('fill', '#486174')
        .attr('font-size', '12px')
        .text(payload.subtitle.length > 116 ? `${payload.subtitle.slice(0, 115)}…` : payload.subtitle);

      svg
        .append('line')
        .attr('x1', 24)
        .attr('x2', width - 24)
        .attr('y1', totalH - footerH)
        .attr('y2', totalH - footerH)
        .attr('stroke', '#d3e1ed')
        .attr('stroke-width', 1);

      svg
        .append('text')
        .attr('x', 24)
        .attr('y', totalH - 9)
        .attr('fill', '#486174')
        .attr('font-size', '10.5px')
        .text(
          t(
            lang,
            'Source: Interactive Data Visualisation Hub — GC Equity / Équité-GC (published federal datasets)',
            'Source : Carrefour interactif de visualisation — Équité-GC (jeux de données fédéraux publiés)'
          )
        );
    };

    if (config.chartType === 'bar') {
      const rows = payload.barRows;
      const rowH = 30;
      const margin = { top: headerH + 10, right: 64, bottom: footerH + 34, left: 224 };
      const plotW = width - margin.left - margin.right;
      const plotH = Math.max(180, rows.length * rowH);
      const totalH = margin.top + plotH + margin.bottom;

      drawHeaderFooter(totalH);
      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const minVal = Math.min(0, d3.min(rows, (d) => d.value) ?? 0);
      const maxVal = Math.max(0, d3.max(rows, (d) => d.value) ?? 10, payload.averageValue ?? 0);
      const padSpan = Math.max(1, maxVal - minVal) * 0.1;

      const x = d3
        .scaleLinear()
        .domain([minVal < 0 ? minVal - padSpan : 0, maxVal + padSpan])
        .nice()
        .range([0, plotW]);

      const y = d3
        .scaleBand<string>()
        .domain(rows.map((r) => r.deptId))
        .range([0, plotH])
        .padding(0.24);

      // Grid
      g.selectAll('line.grid-x')
        .data(x.ticks(5))
        .join('line')
        .attr('x1', (d) => x(d))
        .attr('x2', (d) => x(d))
        .attr('y1', 0)
        .attr('y2', plotH)
        .attr('stroke', '#eaf3fb');

      // Zero line if negative values exist
      if (minVal < 0) {
        g.append('line')
          .attr('x1', x(0))
          .attr('x2', x(0))
          .attr('y1', 0)
          .attr('y2', plotH)
          .attr('stroke', '#7a91a3')
          .attr('stroke-width', 1.2);
      }

      // X Axis
      const xAxisG = g
        .append('g')
        .attr('transform', `translate(0,${plotH})`)
        .call(d3.axisBottom(x).ticks(5).tickFormat((d) => `${d}${suf}`));
      xAxisG.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px');
      xAxisG.selectAll('path, line').attr('stroke', '#b9cad8');

      // Row Labels
      g.selectAll('text.row-lbl')
        .data(rows)
        .join('text')
        .attr('x', -10)
        .attr('y', (d) => (y(d.deptId) ?? 0) + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11.5px')
        .attr('font-weight', '600')
        .style('cursor', 'pointer')
        .text((d) => d.label)
        .on('click', (_, d) => onOpenDepartment(d.deptId));

      // Bars
      const bars = g
        .selectAll('rect.bar-item')
        .data(rows)
        .join('rect')
        .attr('class', 'bar-item')
        .attr('y', (d) => y(d.deptId) ?? 0)
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', (d) =>
          config.highlightStandouts && d.isStandout ? '#B23844' : '#2D6099'
        )
        .style('cursor', 'pointer')
        .attr('x', (d) => (d.value >= 0 ? x(0) : x(d.value)))
        .attr('width', 0)
        .on('mouseenter', function (event: MouseEvent, d) {
          d3.select(this).attr('opacity', 0.85);
          showTip(event, {
            title: d.fullName,
            line1: `${payload.xLabel}: ${d.value}${suf}`,
            line2: `${d.sector}${d.employees ? ` · ${d.employees.toLocaleString()} ${t(lang, 'staff', 'empl.')}` : ''}`,
          });
        })
        .on('mouseleave', function () {
          d3.select(this).attr('opacity', 1);
          setTip(null);
        })
        .on('click', (_, d) => onOpenDepartment(d.deptId));

      bars
        .transition()
        .duration(animMs)
        .attr('width', (d) => Math.max(2, Math.abs(x(d.value) - x(0))));

      // Value labels
      if (config.showValueLabels) {
        g.selectAll('text.val-lbl')
          .data(rows)
          .join('text')
          .attr('x', (d) => (d.value >= 0 ? x(d.value) + 6 : x(d.value) - 6))
          .attr('y', (d) => (y(d.deptId) ?? 0) + y.bandwidth() / 2)
          .attr('dy', '0.35em')
          .attr('text-anchor', (d) => (d.value >= 0 ? 'start' : 'end'))
          .attr('fill', (d) => (config.highlightStandouts && d.isStandout ? '#9c3442' : '#173044'))
          .attr('font-size', '11px')
          .attr('font-weight', '700')
          .style('font-variant-numeric', 'tabular-nums')
          .text((d) => `${d.value}${suf}`);
      }

      // Unweighted reporting organization average line
      if (config.showAverageLine && payload.averageValue !== null) {
        const ax = x(payload.averageValue);
        g.append('line')
          .attr('x1', ax)
          .attr('x2', ax)
          .attr('y1', -6)
          .attr('y2', plotH)
          .attr('stroke', '#083c6b')
          .attr('stroke-width', 1.6)
          .attr('stroke-dasharray', '4 3');

        g.append('text')
          .attr('x', Math.min(plotW - 4, ax + 5))
          .attr('y', -1)
          .attr('text-anchor', ax > plotW - 110 ? 'end' : 'start')
          .attr('fill', '#083c6b')
          .attr('font-size', '10.5px')
          .attr('font-weight', '700')
          .text(`${t(lang, 'Avg', 'Moy.')}: ${payload.averageValue}${suf}`);
      }
    } else if (config.chartType === 'dumbbell') {
      const rows = payload.dumbbellRows;
      const rowH = 31;
      const margin = { top: headerH + 26, right: 74, bottom: footerH + 34, left: 224 };
      const plotW = width - margin.left - margin.right;
      const plotH = Math.max(180, rows.length * rowH);
      const totalH = margin.top + plotH + margin.bottom;

      drawHeaderFooter(totalH);

      // Clean inline legend above plot
      const legG = svg.append('g').attr('transform', `translate(${margin.left},${headerH + 10})`);
      legG.append('circle').attr('cx', 6).attr('cy', 0).attr('r', 5).attr('fill', '#8db1d6').attr('stroke', '#2d4d65').attr('stroke-width', 1.2);
      legG.append('text').attr('x', 16).attr('y', 4).attr('fill', '#2d4d65').attr('font-size', '11px').attr('font-weight', '600').text(payload.dumbbellPeerLabel);

      legG.append('circle').attr('cx', 178).attr('cy', 0).attr('r', 5.5).attr('fill', '#B23844');
      legG.append('text').attr('x', 188).attr('y', 4).attr('fill', '#9c3442').attr('font-size', '11px').attr('font-weight', '600').text(`${payload.dumbbellGroupLabel} (${t(lang, 'steeper barrier', 'plus grand obstacle')})`);

      legG.append('circle').attr('cx', 405).attr('cy', 0).attr('r', 5.5).attr('fill', '#2D6099');
      legG.append('text').attr('x', 415).attr('y', 4).attr('fill', '#0a5795').attr('font-size', '11px').attr('font-weight', '600').text(t(lang, 'Better / parity', 'Meilleur / parité'));

      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const allVals = rows.flatMap((r) => [r.groupVal, r.peerVal]);
      const minV = Math.min(0, d3.min(allVals) ?? 0);
      const maxV = Math.max(10, d3.max(allVals) ?? 30);

      const x = d3.scaleLinear().domain([minV, maxV * 1.08]).nice().range([0, plotW]);
      const y = d3.scaleBand<string>().domain(rows.map((r) => r.deptId)).range([0, plotH]).padding(0.2);

      g.selectAll('line.grid-x')
        .data(x.ticks(5))
        .join('line')
        .attr('x1', (d) => x(d))
        .attr('x2', (d) => x(d))
        .attr('y1', 0)
        .attr('y2', plotH)
        .attr('stroke', '#eaf3fb');

      const xAxisG = g
        .append('g')
        .attr('transform', `translate(0,${plotH})`)
        .call(d3.axisBottom(x).ticks(5).tickFormat((d) => `${d}${suf}`));
      xAxisG.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px');
      xAxisG.selectAll('path, line').attr('stroke', '#b9cad8');

      const rowG = g
        .selectAll('g.db-row')
        .data(rows)
        .join('g')
        .attr('class', 'db-row')
        .attr('transform', (d) => `translate(0,${(y(d.deptId) ?? 0) + y.bandwidth() / 2})`)
        .style('cursor', 'pointer')
        .on('mouseenter', (event: MouseEvent, d) => {
          showTip(event, {
            title: d.fullName,
            line1: `${payload.dumbbellGroupLabel}: ${d.groupVal}${suf} vs. ${payload.dumbbellPeerLabel}: ${d.peerVal}${suf}`,
            line2: `${t(lang, 'Gap', 'Écart')}: ${d.gap > 0 ? '+' : ''}${d.gap} pts · ${d.sector}`,
          });
        })
        .on('mouseleave', () => setTip(null))
        .on('click', (_, d) => onOpenDepartment(d.deptId));

      rowG
        .append('text')
        .attr('x', -10)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11.5px')
        .attr('font-weight', '600')
        .text((d) => d.label);

      // Connecting bar
      rowG
        .append('line')
        .attr('x1', (d) => x(d.peerVal))
        .attr('x2', (d) => x(d.groupVal))
        .attr('stroke', (d) => (d.isWorse ? '#d89aa1' : '#8db1d6'))
        .attr('stroke-width', 4)
        .attr('stroke-linecap', 'round');

      // Peer dot
      rowG
        .append('circle')
        .attr('cx', (d) => x(d.peerVal))
        .attr('r', 5)
        .attr('fill', '#8db1d6')
        .attr('stroke', '#173044')
        .attr('stroke-width', 1.1);

      // Group dot
      rowG
        .append('circle')
        .attr('cx', (d) => x(d.groupVal))
        .attr('r', 6)
        .attr('fill', (d) => (d.isWorse && config.highlightStandouts ? '#B23844' : '#2D6099'))
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.4);

      if (config.showValueLabels) {
        rowG
          .append('text')
          .attr('x', (d) => Math.max(x(d.groupVal), x(d.peerVal)) + 10)
          .attr('dy', '0.35em')
          .attr('fill', (d) => (d.isWorse ? '#9c3442' : '#083c6b'))
          .attr('font-size', '10.5px')
          .attr('font-weight', '700')
          .style('font-variant-numeric', 'tabular-nums')
          .text((d) => `${d.gap > 0 ? '+' : ''}${d.gap} pts`);
      }
    } else if (config.chartType === 'scatter') {
      const rows = payload.scatterRows;
      const margin = { top: headerH + 14, right: 32, bottom: footerH + 46, left: 66 };
      const plotW = width - margin.left - margin.right;
      const plotH = 315;
      const totalH = margin.top + plotH + margin.bottom;

      drawHeaderFooter(totalH);
      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const rawMinX = d3.min(rows, (d) => d.x) ?? 0;
      const rawMaxX = d3.max(rows, (d) => d.x) ?? 100;
      const rawMinY = d3.min(rows, (d) => d.y) ?? 0;
      const rawMaxY = d3.max(rows, (d) => d.y) ?? 100;
      const spX = Math.max(1, rawMaxX - rawMinX);
      const spY = Math.max(1, rawMaxY - rawMinY);

      const x = d3.scaleLinear().domain([rawMinX - spX * 0.08, rawMaxX + spX * 0.08]).range([0, plotW]);
      const y = d3.scaleLinear().domain([rawMinY - spY * 0.1, rawMaxY + spY * 0.1]).range([plotH, 0]);
      const rScale = d3
        .scaleSqrt()
        .domain([0, d3.max(rows, (d) => d.employees) ?? 40000])
        .range([5, 13])
        .clamp(true);

      g.selectAll('line.gx')
        .data(x.ticks(6))
        .join('line')
        .attr('x1', (d) => x(d))
        .attr('x2', (d) => x(d))
        .attr('y1', 0)
        .attr('y2', plotH)
        .attr('stroke', '#eaf3fb');
      g.selectAll('line.gy')
        .data(y.ticks(5))
        .join('line')
        .attr('x1', 0)
        .attr('x2', plotW)
        .attr('y1', (d) => y(d))
        .attr('y2', (d) => y(d))
        .attr('stroke', '#eaf3fb');

      const xAxisG = g
        .append('g')
        .attr('transform', `translate(0,${plotH})`)
        .call(d3.axisBottom(x).ticks(6).tickFormat((d) => `${Number(d).toFixed(0)}${suf}`));
      const yAxisG = g
        .append('g')
        .call(d3.axisLeft(y).ticks(5).tickFormat((d) => `${Number(d).toFixed(0)}${sSuf}`));
      xAxisG.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px');
      yAxisG.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px');
      xAxisG.selectAll('path, line').attr('stroke', '#b9cad8');
      yAxisG.selectAll('path, line').attr('stroke', '#b9cad8');

      // Axis titles
      g.append('text')
        .attr('x', plotW / 2)
        .attr('y', plotH + 36)
        .attr('text-anchor', 'middle')
        .attr('fill', '#173044')
        .attr('font-size', '12px')
        .attr('font-weight', '600')
        .text(payload.xLabel);

      g.append('text')
        .attr('x', -48)
        .attr('y', plotH / 2)
        .attr('text-anchor', 'middle')
        .attr('transform', `rotate(-90, -48, ${plotH / 2})`)
        .attr('fill', '#173044')
        .attr('font-size', '12px')
        .attr('font-weight', '600')
        .text(payload.yLabel);

      // Average crosshairs + plain-language quadrant labels
      if (config.showAverageLine && payload.averageValue !== null && payload.secondaryAverageValue !== null) {
        g.append('line')
          .attr('x1', x(payload.averageValue))
          .attr('x2', x(payload.averageValue))
          .attr('y1', 0)
          .attr('y2', plotH)
          .attr('stroke', '#7a91a3')
          .attr('stroke-dasharray', '3 3');
        g.append('line')
          .attr('x1', 0)
          .attr('x2', plotW)
          .attr('y1', y(payload.secondaryAverageValue))
          .attr('y2', y(payload.secondaryAverageValue))
          .attr('stroke', '#7a91a3')
          .attr('stroke-dasharray', '3 3');

        g.append('text')
          .attr('x', plotW - 6)
          .attr('y', 14)
          .attr('text-anchor', 'end')
          .attr('fill', '#7a91a3')
          .attr('font-size', '10px')
          .attr('font-weight', '600')
          .text(t(lang, 'Higher on both', 'Plus élevé sur les deux'));

        g.append('text')
          .attr('x', 6)
          .attr('y', plotH - 8)
          .attr('text-anchor', 'start')
          .attr('fill', '#7a91a3')
          .attr('font-size', '10px')
          .attr('font-weight', '600')
          .text(t(lang, 'Lower on both', 'Plus bas sur les deux'));
      }

      // Trend line
      if (payload.scatterSlope !== null && payload.scatterIntercept !== null) {
        const y1 = Math.max(y.domain()[0], Math.min(y.domain()[1], payload.scatterSlope * rawMinX + payload.scatterIntercept));
        const y2 = Math.max(y.domain()[0], Math.min(y.domain()[1], payload.scatterSlope * rawMaxX + payload.scatterIntercept));
        g.append('line')
          .attr('x1', x(rawMinX))
          .attr('y1', y(y1))
          .attr('x2', x(rawMaxX))
          .attr('y2', y(y2))
          .attr('stroke', '#083c6b')
          .attr('stroke-width', 2)
          .attr('stroke-dasharray', '6 3')
          .attr('opacity', 0.8);
      }

      const nodes = g
        .selectAll('g.sc-pt')
        .data(rows)
        .join('g')
        .attr('class', 'sc-pt')
        .attr('transform', (d) => `translate(${x(d.x)},${y(d.y)})`)
        .style('cursor', 'pointer')
        .on('mouseenter', function (event: MouseEvent, d) {
          d3.select(this).raise().select('circle').attr('stroke', '#173044').attr('stroke-width', 2);
          showTip(event, {
            title: d.fullName,
            line1: `${payload.xLabel}: ${d.x}${suf} · ${payload.yLabel}: ${d.y}${sSuf}`,
            line2: `${d.sector} · ${d.employees.toLocaleString()} ${t(lang, 'staff', 'empl.')}`,
          });
        })
        .on('mouseleave', function () {
          d3.select(this).select('circle').attr('stroke', '#ffffff').attr('stroke-width', 1.2);
          setTip(null);
        })
        .on('click', (_, d) => onOpenDepartment(d.deptId));

      nodes
        .append('circle')
        .attr('r', (d) => rScale(d.employees))
        .attr('fill', (d) => (config.highlightStandouts && d.isStandout ? '#B23844' : '#2D6099'))
        .attr('fill-opacity', 0.8)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.2);

      if (config.showValueLabels) {
        nodes
          .filter((d) => d.isStandout)
          .append('text')
          .attr('x', (d) => (x(d.x) > plotW * 0.78 ? -(rScale(d.employees) + 5) : rScale(d.employees) + 5))
          .attr('dy', '0.35em')
          .attr('text-anchor', (d) => (x(d.x) > plotW * 0.78 ? 'end' : 'start'))
          .attr('fill', '#173044')
          .attr('font-size', '10px')
          .attr('font-weight', '700')
          .style('pointer-events', 'none')
          .text((d) => d.label);
      }
    } else if (config.chartType === 'sector') {
      const rows = payload.sectorRows;
      const rowH = 38;
      const margin = { top: headerH + 14, right: 110, bottom: footerH + 34, left: 248 };
      const plotW = width - margin.left - margin.right;
      const plotH = Math.max(180, rows.length * rowH);
      const totalH = margin.top + plotH + margin.bottom;

      drawHeaderFooter(totalH);
      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const minV = Math.min(0, d3.min(rows, (d) => d.value) ?? 0);
      const maxV = Math.max(0, d3.max(rows, (d) => d.value) ?? 10);
      const span = Math.max(1, maxV - minV) * 0.12;

      const x = d3.scaleLinear().domain([minV < 0 ? minV - span : 0, maxV + span]).nice().range([0, plotW]);
      const y = d3.scaleBand<string>().domain(rows.map((r) => r.sector)).range([0, plotH]).padding(0.26);

      g.selectAll('line.gx')
        .data(x.ticks(5))
        .join('line')
        .attr('x1', (d) => x(d))
        .attr('x2', (d) => x(d))
        .attr('y1', 0)
        .attr('y2', plotH)
        .attr('stroke', '#eaf3fb');

      const xAxisG = g
        .append('g')
        .attr('transform', `translate(0,${plotH})`)
        .call(d3.axisBottom(x).ticks(5).tickFormat((d) => `${d}${suf}`));
      xAxisG.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px');
      xAxisG.selectAll('path, line').attr('stroke', '#b9cad8');

      g.selectAll('text.sec-lbl')
        .data(rows)
        .join('text')
        .attr('x', -10)
        .attr('y', (d) => (y(d.sector) ?? 0) + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('fill', '#173044')
        .attr('font-size', '11.5px')
        .attr('font-weight', '600')
        .text((d) => (d.label.length > 31 ? `${d.label.slice(0, 30)}…` : d.label));

      const bars = g
        .selectAll('rect.sec-bar')
        .data(rows)
        .join('rect')
        .attr('y', (d) => y(d.sector) ?? 0)
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .attr('fill', (d) => (config.highlightStandouts && d.isStandout ? '#B23844' : '#2D6099'))
        .attr('x', (d) => (d.value >= 0 ? x(0) : x(d.value)))
        .attr('width', 0)
        .on('mouseenter', function (event: MouseEvent, d) {
          d3.select(this).attr('opacity', 0.85);
          showTip(event, {
            title: d.label,
            line1: `${t(lang, 'Average', 'Moyenne')}: ${d.value}${suf}`,
            line2: `${d.deptCount} ${t(lang, 'organizations', 'organismes')} · ${d.totalEmployees.toLocaleString()} ${t(lang, 'staff', 'empl.')}`,
          });
        })
        .on('mouseleave', function () {
          d3.select(this).attr('opacity', 1);
          setTip(null);
        });

      bars
        .transition()
        .duration(animMs)
        .attr('width', (d) => Math.max(2, Math.abs(x(d.value) - x(0))));

      if (config.showValueLabels) {
        g.selectAll('text.sec-val')
          .data(rows)
          .join('text')
          .attr('x', (d) => (d.value >= 0 ? x(d.value) + 6 : x(d.value) - 6))
          .attr('y', (d) => (y(d.sector) ?? 0) + y.bandwidth() / 2)
          .attr('dy', '0.35em')
          .attr('text-anchor', (d) => (d.value >= 0 ? 'start' : 'end'))
          .attr('fill', '#173044')
          .attr('font-size', '11px')
          .attr('font-weight', '700')
          .style('font-variant-numeric', 'tabular-nums')
          .text((d) => `${d.value}${suf} (${d.deptCount})`);
      }

      if (config.showAverageLine && payload.averageValue !== null) {
        const ax = x(payload.averageValue);
        g.append('line')
          .attr('x1', ax)
          .attr('x2', ax)
          .attr('y1', -6)
          .attr('y2', plotH)
          .attr('stroke', '#083c6b')
          .attr('stroke-width', 1.6)
          .attr('stroke-dasharray', '4 3');
        g.append('text')
          .attr('x', ax + 5)
          .attr('y', -1)
          .attr('fill', '#083c6b')
          .attr('font-size', '10.5px')
          .attr('font-weight', '700')
          .text(`${t(lang, 'Avg', 'Moy.')}: ${payload.averageValue}${suf}`);
      }
    } else if (config.chartType === 'timeline') {
      // TIMELINE TREND
      const series = payload.timelineSeries;
      const margin = { top: headerH + 16, right: 128, bottom: footerH + 40, left: 58 };
      const plotW = width - margin.left - margin.right;
      const plotH = 300;
      const totalH = margin.top + plotH + margin.bottom;

      drawHeaderFooter(totalH);
      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const allPts = series.flatMap((s) => s.points);
      const minYr = d3.min(allPts, (p) => p.year) ?? 2017;
      const maxYr = d3.max(allPts, (p) => p.year) ?? 2025;
      const minVal = Math.max(
        0,
        Math.min(
          d3.min(allPts, (p) => p.value) ?? 0,
          payload.wfaBenchmarkLine ?? Infinity
        ) - 2
      );
      const maxVal =
        Math.max(
          d3.max(allPts, (p) => p.value) ?? 30,
          payload.wfaBenchmarkLine ?? 0
        ) + 3;

      const x = d3.scaleLinear().domain([minYr, maxYr]).range([0, plotW]);
      const y = d3.scaleLinear().domain([minVal, maxVal]).nice().range([plotH, 0]);

      g.selectAll('line.gy')
        .data(y.ticks(5))
        .join('line')
        .attr('x1', 0)
        .attr('x2', plotW)
        .attr('y1', (d) => y(d))
        .attr('y2', (d) => y(d))
        .attr('stroke', '#eaf3fb');

      const xAxisG = g
        .append('g')
        .attr('transform', `translate(0,${plotH})`)
        .call(d3.axisBottom(x).ticks(maxYr - minYr).tickFormat((d) => String(d)));
      const yAxisG = g
        .append('g')
        .call(d3.axisLeft(y).ticks(5).tickFormat((d) => `${d}%`));
      xAxisG.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px');
      yAxisG.selectAll('text').attr('fill', '#486174').attr('font-size', '10.5px');
      xAxisG.selectAll('path, line').attr('stroke', '#b9cad8');
      yAxisG.selectAll('path, line').attr('stroke', '#b9cad8');

      // Labour market benchmark line
      if (config.showAverageLine && payload.wfaBenchmarkLine !== null) {
        const by = y(payload.wfaBenchmarkLine);
        g.append('line')
          .attr('x1', 0)
          .attr('x2', plotW)
          .attr('y1', by)
          .attr('y2', by)
          .attr('stroke', '#B23844')
          .attr('stroke-width', 1.6)
          .attr('stroke-dasharray', '5 4');

        g.append('text')
          .attr('x', plotW + 8)
          .attr('y', by + 3.5)
          .attr('fill', '#9c3442')
          .attr('font-size', '10.5px')
          .attr('font-weight', '700')
          .text(`${t(lang, 'Labour Mkt', 'Marché')} ${payload.wfaBenchmarkLine}%`);
      }

      const lineGen = d3
        .line<{ year: number; value: number }>()
        .x((d) => x(d.year))
        .y((d) => y(d.value))
        .curve(d3.curveMonotoneX);

      // Avoid end-label collisions cleanly
      const endLabels: Array<{ s: (typeof series)[number]; yPos: number; color: string; val: number }> = [];

      series.forEach((s, idx) => {
        const color = TIMELINE_COLORS[idx % TIMELINE_COLORS.length];
        g.append('path')
          .datum(s.points)
          .attr('fill', 'none')
          .attr('stroke', color)
          .attr('stroke-width', s.isBenchmark ? 3 : 2)
          .attr('d', lineGen);

        g.selectAll(`circle.pt-${idx}`)
          .data(s.points)
          .join('circle')
          .attr('cx', (d) => x(d.year))
          .attr('cy', (d) => y(d.value))
          .attr('r', s.isBenchmark ? 4 : 3.2)
          .attr('fill', color)
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.2)
          .style('cursor', s.isBenchmark ? 'default' : 'pointer')
          .on('mouseenter', (event: MouseEvent, d) => {
            showTip(event, {
              title: s.label,
              line1: `${d.year}: ${d.value}%`,
              line2: payload.wfaBenchmarkLine !== null
                ? `${t(lang, 'Labour market benchmark', 'Repère du marché')}: ${payload.wfaBenchmarkLine}%`
                : undefined,
            });
          })
          .on('mouseleave', () => setTip(null))
          .on('click', () => {
            if (!s.isBenchmark) onOpenDepartment(s.id);
          });

        const last = s.points[s.points.length - 1];
        endLabels.push({ s, yPos: y(last.value), color, val: last.value });
      });

      endLabels.sort((a, b) => a.yPos - b.yPos);
      for (let i = 1; i < endLabels.length; i++) {
        if (endLabels[i].yPos - endLabels[i - 1].yPos < 14) {
          endLabels[i].yPos = endLabels[i - 1].yPos + 14;
        }
      }

      if (config.showValueLabels) {
        for (const item of endLabels) {
          g.append('text')
            .attr('x', plotW + 8)
            .attr('y', item.yPos + 3.5)
            .attr('fill', item.color)
            .attr('font-size', '10.5px')
            .attr('font-weight', item.s.isBenchmark ? '700' : '600')
            .text(`${item.s.label.slice(0, 12)} ${item.val}%`);
        }
      }
    } else if (config.chartType === 'groups') {
      const rows = payload.groupRows;
      const rowH = 38;
      const margin = { top: headerH + 22, right: 86, bottom: footerH + 34, left: 175 };
      const plotW = width - margin.left - margin.right;
      const plotH = Math.max(180, rows.length * rowH);
      const totalH = margin.top + plotH + margin.bottom;

      drawHeaderFooter(totalH);
      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const maxVal = Math.max(10, ...rows.map((r) => r.value), payload.averageValue ?? 0) * 1.15;
      const x = d3.scaleLinear().domain([0, maxVal]).nice().range([0, plotW]);
      const y = d3
        .scaleBand<string>()
        .domain(rows.map((r) => r.group))
        .range([0, plotH])
        .padding(0.28);

      g.append('g')
        .attr('transform', `translate(0,${plotH})`)
        .call(d3.axisBottom(x).ticks(5).tickFormat((d) => `${d}${suf}`))
        .call((ax) => ax.select('.domain').attr('stroke', '#b9cad8'))
        .call((ax) => ax.selectAll('.tick line').attr('stroke', '#d3e1ed'))
        .call((ax) => ax.selectAll('text').attr('fill', '#486174').attr('font-size', '11px'));

      if (config.showAverageLine && payload.averageValue !== null) {
        const axX = x(payload.averageValue);
        g.append('line')
          .attr('x1', axX)
          .attr('x2', axX)
          .attr('y1', -8)
          .attr('y2', plotH)
          .attr('stroke', '#083c6b')
          .attr('stroke-width', 1.5)
          .attr('stroke-dasharray', '4,3');

        g.append('text')
          .attr('x', axX + 4)
          .attr('y', -10)
          .attr('fill', '#083c6b')
          .attr('font-size', '10.5px')
          .attr('font-weight', '700')
          .text(`${t(lang, 'All Staff', 'Tous')}: ${payload.averageValue}${suf}`);
      }

      rows.forEach((r) => {
        const ry = y(r.group) ?? 0;
        const fill = r.isBaseline
          ? '#083c6b'
          : config.highlightStandouts && r.isStandout
          ? '#B23844'
          : '#2D6099';

        g.append('text')
          .attr('x', -10)
          .attr('y', ry + y.bandwidth() / 2)
          .attr('dy', '0.35em')
          .attr('text-anchor', 'end')
          .attr('fill', '#173044')
          .attr('font-size', '12px')
          .attr('font-weight', r.isBaseline || r.isStandout ? '700' : '600')
          .text(r.label);

        g.append('rect')
          .attr('x', 0)
          .attr('y', ry)
          .attr('height', y.bandwidth())
          .attr('rx', 4)
          .attr('fill', fill)
          .attr('width', 0)
          .on('mouseenter', (event: MouseEvent) => {
            showTip(event, {
              title: r.label,
              line1: `${r.value}${suf}`,
              line2:
                payload.averageValue !== null
                  ? `${t(lang, 'Overall baseline', 'Repère général')}: ${payload.averageValue}${suf}`
                  : undefined,
            });
          })
          .on('mouseleave', () => setTip(null))
          .transition()
          .duration(animMs)
          .attr('width', Math.max(2, x(r.value)));

        if (config.showValueLabels) {
          g.append('text')
            .attr('x', x(r.value) + 7)
            .attr('y', ry + y.bandwidth() / 2)
            .attr('dy', '0.35em')
            .attr('fill', fill === '#B23844' ? '#9c3442' : '#173044')
            .attr('font-size', '11.5px')
            .attr('font-weight', '700')
            .style('font-variant-numeric', 'tabular-nums')
            .text(`${r.value}${suf}`);
        }
      });
    } else if (config.chartType === 'profile') {
      const rows = payload.profileRows;
      const rowH = 40;
      const margin = { top: headerH + 30, right: 138, bottom: footerH + 22, left: 185 };
      const plotW = width - margin.left - margin.right;
      const plotH = Math.max(160, rows.length * rowH);
      const totalH = margin.top + plotH + margin.bottom;

      drawHeaderFooter(totalH);

      // Inline key
      const leg = svg.append('g').attr('transform', `translate(${margin.left}, ${headerH + 14})`);
      leg.append('line').attr('x1', 0).attr('x2', 0).attr('y1', -5).attr('y2', 5).attr('stroke', '#083c6b').attr('stroke-width', 2).attr('stroke-dasharray', '3,2');
      leg.append('text').attr('x', 7).attr('y', 3).attr('fill', '#083c6b').attr('font-size', '10.5px').attr('font-weight', '700').text(t(lang, 'Org. average', 'Moy. des org.'));

      leg.append('circle').attr('cx', 110).attr('cy', 0).attr('r', 5).attr('fill', '#B23844');
      leg.append('text').attr('x', 120).attr('y', 3).attr('fill', '#9c3442').attr('font-size', '10.5px').attr('font-weight', '600').text(t(lang, 'Steeper barrier', 'Obstacle plus marqué'));

      leg.append('circle').attr('cx', 245).attr('cy', 0).attr('r', 5).attr('fill', '#2D6099');
      leg.append('text').attr('x', 255).attr('y', 3).attr('fill', '#0a5795').attr('font-size', '10.5px').attr('font-weight', '600').text(t(lang, 'At or better than avg', 'Dans ou mieux que la moy.'));

      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
      const y = d3
        .scaleBand<string>()
        .domain(rows.map((r) => r.metricId))
        .range([0, plotH])
        .padding(0.28);

      rows.forEach((r) => {
        const ry = y(r.metricId) ?? 0;
        const cy = ry + y.bandwidth() / 2;
        const maxD = r.unit === 'pp' ? 45 : 100;
        const x = d3.scaleLinear().domain([0, maxD]).clamp(true).range([0, plotW]);
        const rSuf = unitSuf(r.unit);
        const fx = x(Math.abs(r.federalAvg));
        const vx = x(Math.abs(r.deptVal));
        const color = config.highlightStandouts && r.isWorse ? '#B23844' : '#2D6099';

        g.append('text')
          .attr('x', -10)
          .attr('y', cy)
          .attr('dy', '0.35em')
          .attr('text-anchor', 'end')
          .attr('fill', '#173044')
          .attr('font-size', '11.5px')
          .attr('font-weight', '600')
          .text(r.label);

        g.append('rect')
          .attr('x', 0)
          .attr('y', cy - 5)
          .attr('width', plotW)
          .attr('height', 10)
          .attr('rx', 5)
          .attr('fill', '#f1f6f9')
          .attr('stroke', '#d3e1ed');

        g.append('rect')
          .attr('x', Math.min(fx, vx))
          .attr('y', cy - 4)
          .attr('width', Math.max(2, Math.abs(vx - fx)))
          .attr('height', 8)
          .attr('rx', 4)
          .attr('fill', color)
          .attr('opacity', 0.45);

        if (config.showAverageLine) {
          g.append('line')
            .attr('x1', fx)
            .attr('x2', fx)
            .attr('y1', cy - 10)
            .attr('y2', cy + 10)
            .attr('stroke', '#083c6b')
            .attr('stroke-width', 2)
            .attr('stroke-dasharray', '3,2');
        }

        g.append('circle')
          .attr('cx', vx)
          .attr('cy', cy)
          .attr('r', 6)
          .attr('fill', color)
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.6)
          .on('mouseenter', (event: MouseEvent) => {
            showTip(event, {
              title: r.label,
              line1: `${payload.profileDeptName}: ${r.deptVal}${rSuf}`,
              line2: `${t(lang, 'Reporting organization average', 'Moyenne des organismes déclarants')}: ${r.federalAvg}${rSuf}`,
            });
          })
          .on('mouseleave', () => setTip(null));

        if (config.showValueLabels) {
          g.append('text')
            .attr('x', plotW + 10)
            .attr('y', cy)
            .attr('dy', '0.35em')
            .attr('fill', r.isWorse ? '#9c3442' : '#083c6b')
            .attr('font-size', '11px')
            .attr('font-weight', '700')
            .style('font-variant-numeric', 'tabular-nums')
            .text(`${r.deptVal}${rSuf} (${t(lang, 'avg', 'moy.')} ${r.federalAvg}${rSuf})`);
        }
      });
    }
  }, [payload, config, lang, hasData, svgRef, onOpenDepartment]);

  if (!hasData) {
    return (
      <div className="py-16 px-6 text-center space-y-2 bg-[#f7fafd] border border-[#d3e1ed] rounded-lg">
        <p className="text-sm font-semibold text-[#173044]">
          {t(
            lang,
            'Not enough published data matches this exact combination yet.',
            'Pas assez de données publiées pour cette combinaison exacte.'
          )}
        </p>
        <p className="text-xs text-[#486174]">
          {t(
            lang,
            'Try picking a different measure, switching Identity Group to "All Staff", or selecting one of the starter questions above.',
            'Essayez un autre indicateur, sélectionnez « Tous » comme groupe d’identité ou choisissez une question de départ ci-dessus.'
          )}
        </p>
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className="relative overflow-x-auto border border-[#b9cad8] rounded-lg bg-white"
    >
      <svg
        ref={svgRef}
        data-testid="d3-custom-chart-svg"
        data-chart-type={config.chartType}
        role="img"
        aria-label={payload.title}
      />

      {tip && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute z-20 max-w-[240px] bg-[#173044] text-white rounded-md shadow-lg px-3 py-2 text-xs space-y-0.5 border border-[#2D6099]"
          style={{ left: `${tip.x}px`, top: `${tip.y}px` }}
        >
          <div className="font-bold leading-snug">{tip.title}</div>
          <div className="text-[#eaf3fb] font-semibold tabular-nums">{tip.line1}</div>
          {tip.line2 && <div className="text-[11px] text-[#8db1d6]">{tip.line2}</div>}
        </div>
      )}
    </div>
  );
}
