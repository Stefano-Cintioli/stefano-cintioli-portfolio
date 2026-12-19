export function enhance(section: HTMLElement) {
  const groups = section.querySelectorAll<HTMLButtonElement>('[data-event-group]');
  const rails = section.querySelectorAll<HTMLUListElement>('[data-event-rail]');
  const previous = section.querySelector<HTMLButtonElement>('[data-rail-direction="-1"]');
  const next = section.querySelector<HTMLButtonElement>('[data-rail-direction="1"]');
  if (!rails.length || !previous || !next) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  let rail = rails[0];
  const update = () => {
    previous.disabled = rail.scrollLeft <= 2;
    next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
  };
  const select = (index: number) => {
    rail = rails[index];
    groups.forEach((option, i) => option.setAttribute('aria-pressed', String(i === index)));
    rails.forEach((list, i) => { list.hidden = i !== index; });
    previous.setAttribute('aria-controls', rail.id);
    next.setAttribute('aria-controls', rail.id);
    update();
  };
  const syncHash = () => {
    const index = Array.from(groups).findIndex(group => '#' + group.id === location.hash);
    if (index >= 0) select(index);
  };
  const move = (direction: number) => {
    const [first, second] = Array.from(rail.children);
    if (!second) return;
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    rail.scrollBy({ left: direction * step, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  groups.forEach((button, index) => button.addEventListener('click', () => {
    select(index);
    if (location.hash === '#online-events' || location.hash === '#offline-events') {
      history.replaceState(history.state, '', '#' + button.id);
    }
  }, { signal }));
  previous.addEventListener('click', () => move(-1), { signal });
  next.addEventListener('click', () => move(1), { signal });
  window.addEventListener('hashchange', syncHash, { signal });
  const observer = new ResizeObserver(update);
  for (const list of rails) {
    list.addEventListener('keydown', event => {
      if (event.target !== list || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      move(event.key === 'ArrowRight' ? 1 : -1);
    }, { signal });
    list.addEventListener('scroll', update, { passive: true, signal });
    observer.observe(list);
  }
  syncHash();
  update();
  return () => {
    observer.disconnect();
    controller.abort();
  };
}
