/**
 * Isolates a specific DOM element (report sheet, visit slip, record detail)
 * for printing so ONLY that sheet is sent to the printer, without the rest of the website.
 */
export function printElementOnly(element: HTMLElement | null): void {
  if (!element) {
    window.print();
    return;
  }

  const existing = document.getElementById('wma-print-portal');
  if (existing) {
    existing.remove();
  }

  const portal = document.createElement('div');
  portal.id = 'wma-print-portal';

  const clone = element.cloneNode(true) as HTMLElement;
  // Remove any interactive/non-print controls inside the cloned print target
  clone.querySelectorAll('.no-print, .print\\:hidden').forEach((node) => {
    node.remove();
  });
  clone.classList.add('print-container');

  portal.appendChild(clone);
  document.body.appendChild(portal);
  document.body.classList.add('wma-print-isolated');

  const cleanup = () => {
    document.body.classList.remove('wma-print-isolated');
    const currentPortal = document.getElementById('wma-print-portal');
    if (currentPortal) {
      currentPortal.remove();
    }
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('afterprint', cleanup);

  requestAnimationFrame(() => {
    window.print();
  });
}
