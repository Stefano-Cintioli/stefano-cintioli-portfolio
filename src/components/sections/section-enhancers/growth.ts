import { W, H } from '../growth-geometry';

type Point = { text: string; x: number; y: number };

export function enhance(section: HTMLElement) {
  const controls = section.querySelectorAll<HTMLButtonElement>('[data-account]');
  const panels = section.querySelectorAll<HTMLElement>('[data-growth-panel]');
  const controller = new AbortController();
  const { signal } = controller;

  for (const button of controls) {
    button.addEventListener('click', () => {
      for (const item of controls) item.setAttribute('aria-pressed', String(item === button));
      for (const panel of panels) panel.hidden = panel.id !== button.getAttribute('aria-controls');
    }, { signal });
  }

  for (const panel of panels) {
    const plot = panel.querySelector<HTMLElement>('[data-plot]');
    const input = panel.querySelector<HTMLInputElement>('[data-growth-input]');
    const output = panel.querySelector<HTMLOutputElement>('[data-readout]');
    const guide = panel.querySelector<SVGLineElement>('[data-guide]');
    const marker = panel.querySelector<HTMLElement>('[data-marker]');
    if (plot?.dataset.points === undefined || !input || !output || !guide || !marker) continue;
    const points: Point[] = JSON.parse(plot.dataset.points);
    const show = (index: number) => {
      const point = points[index];
      input.value = String(index);
      input.setAttribute('aria-valuetext', point.text);
      output.value = point.text;
      guide.setAttribute('x1', String(point.x));
      guide.setAttribute('x2', String(point.x));
      guide.setAttribute('y1', String(point.y));
      marker.style.left = `${point.x / W * 100}%`;
      marker.style.top = `${point.y / H * 100}%`;
    };
    input.addEventListener('input', () => show(input.valueAsNumber), { signal });
    input.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return;
      const box = plot.getBoundingClientRect();
      const fraction = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
      show(Math.round(fraction * (points.length - 1)));
    }, { signal });
    show(input.valueAsNumber);
  }
  return () => controller.abort();
}
