import Image from 'next/image';
import { ArrowLeft, ArrowRight, ArrowUpRight, Play } from 'lucide-react';
import type { EventItem, Locale, SiteContent } from '@/content';
import { DeferredEnhancement } from './deferred-enhancement';

const interviews = ['AXJVIK68R3k', 'AfuteAUcYc0'];

function EventLink({ item, locale }: { item: EventItem; locale: Locale }) {
  const photo = item.videoId ? `/assets/img/videos/${item.videoId}.webp` : item.photo;
  const month = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return (
    <a className="event-link" href={item.url} target="_blank" rel="noopener noreferrer">
      {photo && <div className="event-image">
        <Image src={photo} alt={item.alt ?? item.title} fill
          sizes="(min-width: 1152px) 350px, (min-width: 1024px) 31vw, (min-width: 640px) 45vw, 80vw"
          className="object-cover" style={{ objectPosition: item.photoPosition ?? '50% 42%' }} />
        {item.videoId && <span className="play-icon"><Play size={15} fill="currentColor" aria-hidden="true" /></span>}
      </div>}
      <div className="event-date">
        <time dateTime={item.date}>{month.format(new Date(item.date))}</time>
        {item.language && <span>{item.language}</span>}
      </div>
      <h3>{item.title}<ArrowUpRight size={18} aria-hidden="true" /></h3>
      <p>{item.description}</p>
    </a>
  );
}

export function Events({ copy, ui, locale }: { copy: SiteContent['events']; ui: SiteContent['ui']; locale: Locale }) {
  const groups = [
    { id: 'offline-events', label: copy.inPerson, items: copy.conferences },
    { id: 'online-events', label: copy.online, items: copy.recordings },
  ];
  return (
    <section id="events" aria-labelledby="events-heading" className="container max-w-6xl">
      <DeferredEnhancement id="events" kind="events" />
      <h2 id="events-heading" className="feature-heading">{copy.heading}</h2>
      <article className="bangkok">
        <Image src="/assets/img/events/bangkok-recap.webp" alt={copy.bangkokAlt}
          width={1080} height={720} sizes="(min-width: 1152px) 530px, (min-width: 768px) 46vw, calc(100vw - 40px)" />
        <div>
          <h3>BNB Bangkok &amp; Binance Blockchain Week</h3>
          <p className="feature-text">{copy.interview}</p>
          <a href="https://x.com/s_cintioli_/status/2127634873062191359" target="_blank" rel="noopener noreferrer" className="story-link">
            {copy.recap}<ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <ul className="interviews">
            {interviews.map((id, index) => (
              <li key={id}>
                <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer">
                  <Image src={`/assets/img/videos/${id}.webp`} alt={`${copy.part} ${index + 1}`} width={128} height={72} sizes="(min-width: 640px) 112px, 90px" />
                  <span><span aria-hidden="true">{copy.part} {index + 1}</span><small>{ui.youtube}</small></span>
                  <ArrowUpRight size={17} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </article>
      <div id="archive" className="rail-heading">
        <div className="choice-row" role="group" aria-label={copy.filter}>
          {groups.map(({ id, label }, index) => (
            <button key={id} id={id} type="button" aria-pressed={index === 0} aria-controls={`${id}-rail`} data-event-group data-enhance-control>{label}</button>
          ))}
        </div>
        <div className="rail-controls">
          <button type="button" className="rail-control" aria-label={ui.previous} aria-controls="offline-events-rail" disabled data-rail-direction="-1" data-enhance-control><ArrowLeft size={18} aria-hidden="true" /></button>
          <button type="button" className="rail-control" aria-label={ui.next} aria-controls="offline-events-rail" data-rail-direction="1" data-enhance-control><ArrowRight size={18} aria-hidden="true" /></button>
        </div>
      </div>
      {groups.map(({ id, label, items }, index) => (
        <ul key={id} data-event-rail hidden={index !== 0} id={`${id}-rail`} aria-label={label} tabIndex={0} className="event-rail">
          {items.map(item => <li key={item.id} className="event-slide">
            <EventLink item={item} locale={locale} />
          </li>)}
        </ul>
      ))}
    </section>
  );
}
