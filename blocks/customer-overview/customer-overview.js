/**
 * Row 1: greeting/benefits | loyalty card copy.
 * Optional row 2: current points (unformatted number) | next tier threshold.
 */
export default function decorate(block) {
  const [layout, progressRow] = block.children;
  if (!layout) return;
  const [intro, card] = layout.children;
  layout.classList.add('customer-overview-layout');
  intro?.classList.add('customer-overview-intro');
  card?.classList.add('customer-overview-card');
  if (!progressRow) return;

  const [currentCell, targetCell] = progressRow.children;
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
  progressRow.remove();
}
