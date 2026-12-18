/**
 * Row 1: rich text and authored action links.
 * Row 2: bean-level label | percentage (0-100).
 * Remaining rows: timeline milestone | date/copy.
 */
export default function decorate(block) {
  const [intro, levelRow, ...steps] = [...block.children];
  if (!intro) return;
  intro.classList.add('smart-refill-copy');
  intro.querySelector('p')?.classList.add('smart-refill-eyebrow');

  if (levelRow) {
    const [labelCell, valueCell] = levelRow.children;
    const label = labelCell?.textContent.trim();
    const text = valueCell?.textContent.trim();
    const value = Number(text);
    if (label && text && Number.isFinite(value) && value >= 0 && value <= 100) {
      const level = document.createElement('div');
      level.className = 'smart-refill-level';
      const meter = document.createElement('meter');
      meter.min = 0;
      meter.max = 100;
      meter.value = value;
      meter.setAttribute('aria-label', label);
      const illustration = document.createElement('div');
      illustration.className = 'smart-refill-hopper';
      illustration.setAttribute('aria-hidden', 'true');
      const beans = document.createElement('div');
      beans.className = 'smart-refill-beans';
      beans.style.height = `${value}%`;
      illustration.append(beans);
      const caption = document.createElement('p');
      caption.className = 'smart-refill-caption';
      caption.setAttribute('aria-hidden', 'true');
      const number = document.createElement('strong');
      number.textContent = new Intl.NumberFormat(document.documentElement.lang || 'en', {
        style: 'percent', maximumFractionDigits: 0,
      }).format(value / 100);
      const title = document.createElement('span');
      title.textContent = label;
      caption.append(number, title);
      level.append(meter, illustration, caption);
      levelRow.replaceWith(level);
    } else {
      // eslint-disable-next-line no-console
      console.warn('Smart refill: bean level needs a label and a number between 0 and 100.');
    }
  }

  if (steps.length) {
    const timeline = document.createElement('ol');
    timeline.className = 'smart-refill-timeline';
    timeline.style.setProperty('--refill-steps', steps.length);
    steps.forEach((row) => {
      const item = document.createElement('li');
      [...row.children].forEach((cell, index) => {
        cell.classList.add(index === 0 ? 'smart-refill-step-label' : 'smart-refill-step-detail');
        item.append(cell);
      });
      timeline.append(item);
      row.remove();
    });
    block.append(timeline);
  }
}
