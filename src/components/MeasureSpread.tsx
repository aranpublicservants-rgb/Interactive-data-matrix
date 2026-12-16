import { useState } from 'react';
import type { Language } from '../types/equity';
import { t } from '../utils/i18n';

type Result = { id: string; name: string; value: number | null };

export function MeasureSpread({ rows, lang, format, signed, defaultExamples, onOpenDepartment }: {
  rows: Result[];
  lang: Language;
  format: (value: number | null) => string;
  signed: boolean;
  defaultExamples?: [string, string];
  onOpenDepartment: (id: string) => void;
}) {
  const [first, setFirst] = useState<string | null>(null);
  const [second, setSecond] = useState<string | null>(null);
  const locale = lang === 'fr' ? 'fr-CA' : 'en-CA';
  const results = rows.filter((row): row is Result & { value: number } => row.value != null && Number.isFinite(row.value))
    .sort((a,b) => a.value - b.value || a.id.localeCompare(b.id));
  const names = [...results].sort((a,b) => a.name.localeCompare(b.name, locale));
  const initialA = defaultExamples ? results.find((row) => row.id === defaultExamples[0]) : undefined;
  const initialB = defaultExamples ? results.find((row) => row.id === defaultExamples[1]) : undefined;
  const a = results.find((row) => row.id === (first ?? initialA?.id));
  const b = results.find((row) => row.id === (second ?? initialB?.id) && row.id !== a?.id);
  const minimum = results[0]?.value;
  const maximum = results[results.length - 1]?.value;
  if (minimum == null || maximum == null) {
    return <p className="rounded-md bg-[#eaf3fb] p-3 text-sm">{t(lang, 'No results are available to chart with these filters.', 'Aucun résultat à afficher dans le graphique avec ces filtres.')}</p>;
  }

  // A position plot, not a bar chart. Include zero for signed WFA gaps.
  const step = Math.max(1, Math.ceil((maximum - minimum) / 18)) * 2;
  const low = signed ? Math.min(0, Math.floor(minimum / step) * step) : Math.max(0, Math.floor((minimum - step / 2) / step) * step);
  const high = signed ? Math.max(0, low + step, Math.ceil((maximum + step / 2) / step) * step) : Math.min(100, Math.max(low + step, Math.ceil((maximum + step / 2) / step) * step));
  const x = (value: number) => (value - low) / Math.max(1, high - low) * 100;
  const lanes: number[] = [];
  const dots = results.map((row) => {
    const at = x(row.value);
    let lane = lanes.findIndex((previous) => at - previous >= 2.4);
    if (lane === -1) lane = lanes.length;
    lanes[lane] = at;
    return { ...row, at, lane };
  });
  const markers = [{ row: a, label: 'A' }, { row: b, label: 'B' }];
  const bounds = format(minimum) + ' ' + t(lang,'to','à') + ' ' + format(maximum);
  const gap = a && b ? Math.round((b.value-a.value)*10)/10 : null;
  const amount = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(Math.abs(gap ?? 0));
  const range = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(results.length);
  const prompt = t(lang, 'Choose an organization', 'Choisir une organisation');
  return (
    <div role="group" aria-labelledby="measure-spread-title" className="rounded-lg border border-[#b9cad8] bg-[#f1f6f9] px-3 py-3 sm:px-5">
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <h3 id="measure-spread-title" className="font-semibold">{t(lang, 'How results vary across organizations', 'Comment les résultats varient selon l’organisation')}</h3>
        <p className="text-sm text-[#173044]"><strong>{bounds}</strong> · {range} {results.length === 1 ? t(lang,'organization','organisation') : t(lang,'organizations','organisations')}</p>
      </div>
      <p className="text-xs text-[#486174]">{t(lang, 'Each dot is one organization with an available result. The scale follows the range shown.', 'Chaque point représente une organisation dont le résultat est disponible. L’échelle suit l’étendue affichée.')}</p>
      <div aria-hidden="true" className="relative mx-2 mt-2 border-b border-[#6b879d]" style={{ height: Math.max(45, lanes.length * 7 + 24) }}>
        {signed && low < 0 && high > 0 && <span style={{ left: x(0)+'%' }} className="absolute inset-y-0 border-l border-dashed border-[#64788b]" />}
        {dots.map((row) => <span key={row.id} data-spread-dot="" title={row.name + ': ' + format(row.value)}
          style={{ left: row.at+'%', bottom: 5 + row.lane * 7 }}
          className="absolute -translate-x-1/2 size-[7px] rounded-full bg-[#2D6099]" />)}
        {markers.map(({ row, label }) => row && <span aria-hidden="true" key={'line-'+label} style={{ left:x(row.value)+'%', top:label === 'A' ? 8 : 24 }} className={'absolute bottom-0 border-l border-dotted ' + (label === 'A' ? 'border-[#173044]' : 'border-[#B23844]')} />)}
        {markers.map(({ row, label }) => row && <span key={label} style={{ left: x(row.value)+'%', top: label === 'A' ? 0 : 16 }}
          className={'absolute z-10 -translate-x-1/2 grid size-4 place-items-center rounded-sm border border-white text-[10px] font-bold text-white ' + (label === 'A' ? 'bg-[#173044]' : 'bg-[#B23844]')}>{label}</span>)}
      </div>
      <div aria-hidden="true" className="mx-2 mt-1 flex justify-between gap-1 text-[11px] tabular-nums text-[#486174]">
        <span>{format(low)}</span><span>{format((low+high)/2)}</span><span>{format(high)}</span>
      </div>
      {(a || b) && <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-live="polite">
        {markers.map(({row,label}) => row && <span key={label}><strong>{label} · {format(row.value)}</strong>{' '}
          <button type="button" className="text-left text-[#245E94] underline" onClick={() => onOpenDepartment(row.id)}>{row.name}</button></span>)}
        {gap != null && <span className="font-semibold">{gap === 0
          ? t(lang, 'Both results are equal.', 'Les deux résultats sont égaux.')
          : gap > 0 ? t(lang, 'B is '+amount+' percentage points higher than A.', 'B dépasse A de '+amount+' points de pourcentage.')
          : t(lang, 'B is '+amount+' percentage points lower than A.', 'B est inférieur à A de '+amount+' points de pourcentage.')}</span>}
      </p>}
      <p className="mt-2 text-xs text-[#486174]">{t(lang, 'Choose two organizations to compare their results. A gap alone does not tell you whether it is statistically significant or what caused it.', 'Choisissez deux organisations pour comparer leurs résultats. L’écart seul ne permet pas d’établir sa signification statistique ni sa cause.')}</p>
      <div className="mt-1 grid gap-2 sm:grid-cols-2">
        {[{ label:'A', row:a, set:setFirst, other:b?.id }, { label:'B', row:b, set:setSecond, other:a?.id }].map((item) => (
          <label key={item.label} className="min-w-0 text-xs font-semibold" htmlFor={'spread-select-'+item.label}>
            {t(lang, 'Organization', 'Organisation')} {item.label}
            <select id={'spread-select-'+item.label} value={item.row?.id ?? ''} onChange={(e) => item.set(e.target.value)}
              className="mt-1 block w-full min-w-0 min-h-11 rounded-md border border-[#829ab0] bg-white px-2 text-sm font-normal text-[#173044]">
              <option value="">{prompt}</option>
              {names.map((row) => <option key={row.id} value={row.id} disabled={row.id === item.other}>{row.name}</option>)}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
