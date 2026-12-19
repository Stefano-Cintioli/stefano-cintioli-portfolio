import type { Locale, SiteContent } from '@/content';
import { yearInReview } from '@/content/year-in-review';
import { DeferredEnhancement } from './deferred-enhancement';
import { W, H, ticks, x, y, growthLine } from './growth-geometry';

const accounts = ['personalX', 'linkedin', 'bnbX'] as const;
const dates = Array.from({ length: 12 }, (_, month) =>
  month === 11 ? new Date('2026-12-19') : new Date(Date.UTC(2026, month + 1, 0))
);

export function CommunityGrowth({ copy, locale }: { copy: SiteContent['reach']; locale: Locale }) {
  const number = new Intl.NumberFormat(locale === 'es' ? 'es-AR' : locale);
  const dateFormat = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const monthFormat = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });

  return (
    <section id="community" className="audience" aria-labelledby="growth-heading">
      <DeferredEnhancement kind="growth" id="community" />
      <div className="container max-w-6xl">
        <div className="growth-header">
          <h2 id="growth-heading" className="feature-heading">{copy.heading}</h2>
          <p>{copy.period}</p>
        </div>
        <div role="group" aria-label={copy.accounts} className="choice-row">
          {accounts.map((account, index) => (
            <button key={account} type="button" aria-pressed={index === 0} data-account={account}
              data-enhance-control aria-controls={`growth-${account}`}>{copy[account]}</button>
          ))}
        </div>
        {accounts.map((account, index) => {
          const data = yearInReview[account];
          const isNet = 'monthlyNetFollows' in data;
          const series = isNet ? data.monthlyNetFollows : data.monthlyNewFollowers;
          const label = isNet ? copy.net : copy.gross;
          const path = growthLine(series);
          const fillId = `fill-${account}`;
          const rangeId = `month-${account}`;
          const points = series.map((value, month) => ({
            text: `${dateFormat.format(dates[month])} · +${number.format(value)}`,
            x: x(month), y: y(value),
          }));
          const last = points.length - 1;
          return (
            <div id={`growth-${account}`} data-growth-panel key={account} hidden={index !== 0}
              role="region" aria-label={copy[account]} className="growth-panel">
              <dl className="audience-figures">
                <div>
                  <dt>{label}</dt>
                  <dd>+{number.format(isNet ? data.netFollows : data.newFollowers)}</dd>
                </div>
                <div><dt>{copy.impressions}</dt><dd>{number.format(data.impressions)}</dd></div>
                <div>
                  <dt>{isNet ? copy.engagements : copy.interactions}</dt>
                  <dd>{number.format(isNet ? data.engagements : data.interactions)}</dd>
                </div>
              </dl>
              <div className="chart">
                <div className="chart-top">
                  <label htmlFor={rangeId}>{copy.chart}</label>
                  <output htmlFor={rangeId} data-readout aria-live="off">{points[last].text}</output>
                </div>
                <div className="plot" data-plot data-points={JSON.stringify(points)}>
                  {ticks.map(tick => <span key={tick} aria-hidden="true" className="chart-tick"
                    style={{ top: `${y(tick) / H * 100}%` }}>{number.format(tick)}</span>)}
                  <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                      <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="currentColor" stopOpacity=".32" />
                        <stop offset="100%" stopColor="currentColor" stopOpacity=".01" />
                      </linearGradient>
                    </defs>
                    {ticks.map(value => <line key={value} x1={0} x2={W} y1={y(value)} y2={y(value)}
                      stroke="currentColor" strokeOpacity=".26" strokeDasharray={value ? '3 5' : undefined} />)}
                    <path d={`${path} L${W},${H} L0,${H} Z`} fill={`url(#${fillId})`} />
                    <path d={path} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                    <line data-guide x1={W} x2={W} y1={points[last].y} y2={H} stroke="currentColor" strokeDasharray="3 4" />
                  </svg>
                  <span className="chart-point" data-marker style={{ left: '100%', top: `${points[last].y / H * 100}%` }} />
                  <input id={rangeId} type="range" min="0" max={last} defaultValue={last}
                    aria-valuetext={points[last].text} data-growth-input />
                  {[0, 3, 6, 9, 11].map(month => (
                    <span key={month} className="chart-month" aria-hidden="true"
                      style={{ left: `${x(month) / W * 100}%` }}>{monthFormat.format(dates[month])}</span>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
