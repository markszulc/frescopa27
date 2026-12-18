/**
 * Row 1: greeting/benefits | loyalty card copy.
 * Optional progress: two final card paragraphs (current points, next tier threshold),
 * or a separate two-cell row with those unformatted numbers.
 */
export default function decorate(block) {
  const [layout, progressRow] = block.children;
  if (!layout) return;
  const [intro, card] = layout.children;
  layout.classList.add('customer-overview-layout');
  intro?.classList.add('customer-overview-intro');
  card?.classList.add('customer-overview-card');
  const valueCells = progressRow
    ? [...progressRow.children] : [...(card?.children || [])].slice(-2);
  if (!progressRow && (valueCells.length !== 2
    || !valueCells.every((cell) => cell.tagName === 'P')
    || !valueCells.some((cell) => cell.textContent.trim()
      && !Number.isNaN(Number(cell.textContent.trim()))))) return;

  const [currentCell, targetCell] = valueCells;
  const currentText = currentCell?.textContent.trim();
  const targetText = targetCell?.textContent.trim();
  const current = Number(currentText);
  const target = Number(targetText);
  const heading = card?.querySelector('h2, h3');
  if (!currentText || !targetText || !Number.isFinite(current) || !Number.isFinite(target)
    || current < 0 || target <= 0 || current > target || !heading) {
    // eslint-disable-next-line no-console
    console.warn('Customer overview: progress needs a card heading and numeric points between 0 and the next tier threshold.');
    return;
  }
  const progress = document.createElement('progress');
  progress.value = current;
  progress.max = target;
  progress.setAttribute('aria-label', heading.textContent.trim());
  heading.after(progress);
  if (progressRow) progressRow.remove();
  else valueCells.forEach((cell) => cell.remove());
}
