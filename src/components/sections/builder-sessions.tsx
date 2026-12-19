import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import type { SiteContent } from '@/content';

export function BuilderSessions({ copy }: { copy: SiteContent['guilds'] }) {
  const results = [
    { value: 17, label: copy.workshops },
    { value: 375, label: copy.attendance },
    { value: 266, label: copy.participants },
  ];

  return (
    <section id="guilds" aria-labelledby="guilds-heading" className="container max-w-6xl">
      <div className="guilds-layout" id="builder-sessions">
        <div className="guilds-intro">
          <h2 className="feature-heading" id="guilds-heading">BNB Guilds</h2>
          <p className="guilds-lead">{copy.intro}</p>
          <p className="feature-text">{copy.role}</p>
        </div>
        <figure className="guilds-photo">
          <Image src="/assets/img/events/bbw-bangkok.webp" alt={copy.photoAlt}
            width={1080} height={720} sizes="(min-width: 1152px) 540px, (min-width: 768px) 47vw, calc(100vw - 40px)" />
          <figcaption>{copy.caption}</figcaption>
        </figure>
      </div>
      <div className="workshop-results">
        <dl>
          {results.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="metric-scope">{copy.scope}</p>
      </div>
      <div className="workshop-stories">
        <div>
          <h3>BNB Builder Sessions</h3>
          <p className="feature-text">{copy.example}</p>
          <a href="https://x.com/BNBChainLatAm/status/2102437887153184938" className="story-link" target="_blank" rel="noopener noreferrer">
            {copy.recap}<ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
        <div>
          <h3>{copy.goalLabel}</h3>
          <p className="feature-text">{copy.goal}</p>
        </div>
      </div>
    </section>
  );
}
