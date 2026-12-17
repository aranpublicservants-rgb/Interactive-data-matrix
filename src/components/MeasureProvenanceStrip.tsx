import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Info } from 'lucide-react';
import { Language } from '../types/equity';
import { formatInt, formatPct, t } from '../utils/i18n';
import { getMeasureMeta, getShortHash, OrgDistributionSummary } from '../utils/measureRegistry';

interface MeasureProvenanceStripProps {
  metricId: string;
  lang: Language;
  orgCount?: number;
  distribution?: OrgDistributionSummary | null;
  extraNoteEn?: string;
  extraNoteFr?: string;
}

/**
 * Compact, registry-driven methodological provenance bar displayed beside charts:
 * shows exact survey year, universe, denominator, weighting, response rate,
 * uncertainty interval, suppression rule, and deep link + SHA-256 hash.
 */
export function MeasureProvenanceStrip({
  metricId,
  lang,
  orgCount,
  distribution,
  extraNoteEn,
  extraNoteFr,
}: MeasureProvenanceStripProps) {
  const [expanded, setExpanded] = useState(false);
  const meta = getMeasureMeta(metricId);
  const shortHash = getShortHash(meta.sourceSha256);

  return (
    <div className="bg-[#f7fafd] border border-[#d3e1ed] rounded-lg px-3 py-2 text-[11px] text-[#2d4d65] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1 font-semibold text-[#173044]">
            <Info className="w-3.5 h-3.5 text-[#0a5795] shrink-0" aria-hidden="true" />
            <span>{meta.dataYear}</span>
          </span>
          {orgCount !== undefined && (
            <span className="tabular-nums">
              {t(lang, `n = ${formatInt(orgCount, 'en')} orgs`, `n = ${formatInt(orgCount, 'fr')} org.`)}
            </span>
          )}
          {meta.responseRatePct !== null && (
            <span className="tabular-nums">
              {t(lang, 'Response rate:', 'Taux de réponse :')}{' '}
              <strong>{formatPct(meta.responseRatePct, lang, 1)}</strong>
            </span>
          )}
          {distribution && distribution.weightedMean !== null && distribution.unweightedMean !== null && (
            <span className="tabular-nums">
              {t(lang, 'Employee-weighted:', 'Pondéré effectif :')}{' '}
              <strong className="text-[#083c6b]">{formatPct(distribution.weightedMean, lang, 1)}</strong>
              {' · '}
              {t(lang, 'Unweighted org avg:', 'Moy. org. non pond. :')}{' '}
              <strong>
                {formatPct(distribution.unweightedMean, lang, 1)}
                {distribution.ci95HalfWidth !== null
                  ? ` (±${formatPct(distribution.ci95HalfWidth, lang, 1)})`
                  : ''}
              </strong>
            </span>
          )}
          {distribution && distribution.smallOrgZeroCount > 0 && (
            <span className="text-[#9c3442] font-medium">
              {t(
                lang,
                `Incl. ${distribution.smallOrgZeroCount} micro-orgs (<100 staff) at rounded 0%`,
                `Inclut ${distribution.smallOrgZeroCount} micro-org. (<100 empl.) à 0 % arrondi`
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href={meta.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#0a5795] hover:underline"
            title={`SHA-256: ${meta.sourceSha256}`}
          >
            <span>{t(lang, 'Source', 'Source')}</span>
            <span className="font-mono text-[10px] text-[#486174]">#{shortHash.slice(0, 7)}</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 font-semibold text-[#173044] hover:text-[#083c6b] cursor-pointer"
          >
            <span>{t(lang, 'Method & Denominator', 'Méthode et dénominateur')}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {(extraNoteEn || extraNoteFr) && (
        <div className="text-[11px] text-[#486174] border-t border-[#e3edf5] pt-1.5">
          {lang === 'fr' ? extraNoteFr || extraNoteEn : extraNoteEn || extraNoteFr}
        </div>
      )}

      {expanded && (
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-[#d3e1ed] text-[11px]">
          <div>
            <dt className="font-bold text-[#173044]">{t(lang, 'Universe', 'Univers')}</dt>
            <dd className="text-[#486174] mt-0.5">{lang === 'fr' ? meta.universeFr : meta.universeEn}</dd>
          </div>
          <div>
            <dt className="font-bold text-[#173044]">{t(lang, 'Denominator & Sample', 'Dénominateur et échantillon')}</dt>
            <dd className="text-[#486174] mt-0.5">
              {lang === 'fr' ? meta.denominatorFr : meta.denominatorEn} ·{' '}
              {lang === 'fr' ? meta.publishedRespondentsNoteFr : meta.publishedRespondentsNoteEn}
            </dd>
          </div>
          <div>
            <dt className="font-bold text-[#173044]">{t(lang, 'Weighting', 'Pondération')}</dt>
            <dd className="text-[#486174] mt-0.5">{lang === 'fr' ? meta.weightingRuleFr : meta.weightingRuleEn}</dd>
          </div>
          <div>
            <dt className="font-bold text-[#173044]">{t(lang, 'Suppression vs. Zero', 'Suppression c. zéro')}</dt>
            <dd className="text-[#486174] mt-0.5">{lang === 'fr' ? meta.suppressionRuleFr : meta.suppressionRuleEn}</dd>
          </div>
          <div>
            <dt className="font-bold text-[#173044]">{t(lang, 'Survey / Census Question', 'Question du sondage / recensement')}</dt>
            <dd className="text-[#486174] mt-0.5">{lang === 'fr' ? meta.questionFr : meta.questionEn}</dd>
          </div>
          <div>
            <dt className="font-bold text-[#173044]">{t(lang, 'Verified Source File & Hash', 'Fichier source vérifié et empreinte')}</dt>
            <dd className="text-[#486174] mt-0.5 font-mono text-[10px] break-all">
              {meta.sourceFile} · sha256:{shortHash}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
