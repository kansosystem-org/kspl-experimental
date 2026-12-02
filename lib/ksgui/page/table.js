// A table of a ksgui window's page: the page's own <table>, with a header cell for each column.
// A row is known by the key the program gave it, so a press names its row whatever rows came
// and went above it. The members are set in lib/ksgui/docs/SPEC-page.md.
// **A cell's text goes in as text**, never as markup, as every text of the program does.

export function makeTable(one, tools) {
  const id = one.id;
  // The holder scrolls where the table is larger than its room. It takes the keyboard's focus,
  // so a person without a mouse can scroll it.
  const el = tools.element("div", "table");
  el.tabIndex = 0;
  el.setAttribute("role", "region");
  const table = tools.element("table");
  const head = tools.element("tr");
  const body = tools.element("tbody");
  const top = tools.element("thead");
  top.append(head);
  table.append(top, body);
  el.append(table);
  // Each row by its key: { tr, cells }, a cell being { el, control, caption }.
  const rows = new Map();

  const columnId = (column) => `w${id}c${column}`;
  const cellId = (key, column) => `w${id}k${key}c${column}`;

  function setHeaders(texts) {
    head.replaceChildren(...texts.map((text, column) => {
      const th = tools.element("th");
      th.scope = "col";
      th.id = columnId(column);
      th.textContent = text;
      return th;
    }));
  }

  // Makes a cell of its kind. A text in the first column is the row's header: a screen reader
  // says it with each other cell of the row.
  function makeCell(key, change) {
    const column = change.column;
    const heads = column === 0 && change.kind === "text";
    const td = tools.element(heads ? "th" : "td");
    if (heads) td.scope = "row";
    td.id = cellId(key, column);
    const where = { row: key, column };
    // A control is named by itself, or by its column, and then by its row's first cell.
    const others = column === 0 ? "" : ` ${cellId(key, 0)}`;
    if (change.kind === "button") {
      const button = tools.element("button");
      button.type = "button";
      button.id = `${td.id}b`;
      button.setAttribute("aria-labelledby", `${button.id}${others}`);
      button.addEventListener("click", () => tools.send(id, "press", undefined, where));
      td.append(button);
      return { el: td, control: button, caption: button };
    }
    if (change.kind === "dropdown") {
      const select = tools.element("select");
      select.setAttribute("aria-labelledby", `${columnId(column)}${others}`);
      select.replaceChildren(...change.items.map((item) => {
        const option = tools.element("option");
        option.textContent = item;
        return option;
      }));
      select.addEventListener("change", () => tools.send(id, "pick", select.selectedIndex, where));
      td.append(select);
      return { el: td, control: select, caption: select };
    }
    return { el: td, control: null, caption: td };
  }

  function setCell(row, key, change) {
    let cell = row.cells[change.column];
    if ("kind" in change) {
      const made = makeCell(key, change);
      if (cell) cell.el.replaceWith(made.el);
      else row.tr.append(made.el);
      row.cells[change.column] = made;
      cell = made;
    }
    if ("text" in change) cell.caption.textContent = change.text;
    if ("tint" in change) tools.setTint(cell.caption, change.tint);
    if ("off" in change && cell.control) cell.control.disabled = change.off;
    if ("index" in change && cell.control) cell.control.selectedIndex = change.index;
  }

  function addRow(one) {
    const row = { tr: tools.element("tr"), cells: [] };
    for (const cell of one.cells) setCell(row, one.key, cell);
    rows.set(one.key, row);
    body.append(row.tr);
  }

  // The order is the program's: every row, or else the rows gone, the new rows, the cells.
  function take(change) {
    if ("columns" in change) setHeaders(change.columns);
    if ("rows" in change) {
      rows.clear();
      body.replaceChildren();
      for (const row of change.rows) addRow(row);
    }
    for (const key of change.remove || []) {
      const row = rows.get(key);
      if (!row) continue;
      row.tr.remove();
      rows.delete(key);
    }
    for (const row of change.add || []) addRow(row);
    for (const cell of change.cells || []) {
      const row = rows.get(cell.row);
      if (row) setCell(row, cell.row, cell);
    }
  }

  return { el, says: el, take };
}
