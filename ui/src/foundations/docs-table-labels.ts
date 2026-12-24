/**
 * The column name of a header cell, without the controls it holds (the pause button of a Preview
 * header in Motion).
 */
function headerLabel(header: Element): string {
  let text = header.textContent ?? '';
  header.querySelectorAll('button').forEach((button) => {
    text = text.replace(button.textContent ?? '', '');
  });
  return text.trim();
}

/**
 * Gives every body cell of the docs tables under `root` its column name as `data-label`, which
 * docs.css shows above the value when a Foundations table stacks on a phone. A cell that already
 * has a label (ComponentTokens), a cell spanning several columns, the tables a preview renders and
 * the Do and don't tables, which stack on their own, are left alone.
 */
export function labelTableCells(root: ParentNode): void {
  root.querySelectorAll('table').forEach((table) => {
    if (table.closest('[data-theme-preview], .docs-story, .sb-unstyled')) return;
    if (table.querySelector('[data-practice-example]')) return;
    const labels = [...table.querySelectorAll(':scope > thead > tr > th')].map(headerLabel);
    table.querySelectorAll(':scope > tbody > tr').forEach((row) => {
      let column = 0;
      for (const cell of row.children) {
        const span = (cell as HTMLTableCellElement).colSpan || 1;
        const label = labels[column];
        if (span === 1 && label && !cell.hasAttribute('data-label'))
          cell.setAttribute('data-label', label);
        column += span;
      }
    });
  });
}
