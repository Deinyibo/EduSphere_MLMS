/**
 * EduSphere UI components and form builders.
 */

(function (global) {
  'use strict';

  const esc = ESecurity.escapeHtml;
  const san = ESecurity.sanitizeString;

  const Components = {
    /**
     * Build a select dropdown from options.
     */
    select(name, options, selected = '', attrs = {}) {
      const sel = document.createElement('select');
      sel.name = name;
      sel.id = attrs.id || name;
      if (attrs.required) sel.required = true;
      if (attrs.className) sel.className = attrs.className;
      options.forEach(opt => {
        const option = document.createElement('option');
        option.value = opt.value;
        option.textContent = opt.label;
        if (opt.value === selected) option.selected = true;
        sel.appendChild(option);
      });
      return sel;
    },

    /**
     * Build a form field wrapper.
     */
    field(labelText, inputEl, hint = '') {
      const div = document.createElement('div');
      div.className = 'field';
      const label = document.createElement('label');
      label.textContent = labelText;
      label.htmlFor = inputEl.id;
      div.appendChild(label);
      div.appendChild(inputEl);
      if (hint) {
        const span = document.createElement('span');
        span.className = 'hint';
        span.textContent = hint;
        div.appendChild(span);
      }
      return div;
    },

    input(name, value = '', type = 'text', attrs = {}) {
      const input = document.createElement('input');
      input.type = type;
      input.name = name;
      input.id = attrs.id || name;
      input.value = value;
      if (attrs.placeholder) input.placeholder = attrs.placeholder;
      if (attrs.required) input.required = true;
      if (attrs.minlength) input.minLength = attrs.minlength;
      if (attrs.className) input.className = attrs.className;
      return input;
    },

    textarea(name, value = '', attrs = {}) {
      const t = document.createElement('textarea');
      t.name = name;
      t.id = attrs.id || name;
      t.value = value;
      if (attrs.placeholder) t.placeholder = attrs.placeholder;
      if (attrs.required) t.required = true;
      if (attrs.className) t.className = attrs.className;
      return t;
    },

    /**
     * Render a card with optional motion attribute.
     */
    card(children = [], className = 'card', motion) {
      const div = document.createElement('div');
      div.className = className;
      if (motion) div.setAttribute('data-motion', motion);
      children.forEach(c => div.appendChild(c));
      return div;
    },

    badge(text, type = 'info') {
      const span = document.createElement('span');
      span.className = `badge badge-${type}`;
      span.textContent = text;
      return span;
    },

    initials(name) {
      return String(name).split(' ').map(p => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
    },

    avatar(name, size = 'sm') {
      const div = document.createElement('div');
      div.className = size === 'sm' ? 'list-avatar' : 'learner-avatar';
      div.textContent = this.initials(name);
      div.setAttribute('aria-hidden', 'true');
      return div;
    },

    /**
     * Render a data table.
     * columns: [{ key, label, render(row) }]
     */
    table(columns, rows, emptyText = 'No data yet.') {
      if (!rows.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.innerHTML = `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg><p>${esc(emptyText)}</p>`;
        return empty;
      }
      const wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      const table = document.createElement('table');
      const thead = document.createElement('thead');
      const trh = document.createElement('tr');
      columns.forEach(col => {
        const th = document.createElement('th');
        th.textContent = col.label;
        trh.appendChild(th);
      });
      thead.appendChild(trh);
      table.appendChild(thead);
      const tbody = document.createElement('tbody');
      rows.forEach(row => {
        const tr = document.createElement('tr');
        columns.forEach(col => {
          const td = document.createElement('td');
          const val = col.render ? col.render(row) : row[col.key];
          if (val instanceof Node) td.appendChild(val);
          else td.textContent = val == null ? '' : String(val);
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      return wrap;
    },

    empty(text, action) {
      const div = document.createElement('div');
      div.className = 'empty-state';
      div.innerHTML = `<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg><h4>${esc(text)}</h4>`;
      if (action) div.appendChild(action);
      return div;
    },

    /**
     * Build tabs.
     */
    tabs(items, onChange) {
      const div = document.createElement('div');
      div.className = 'tabs';
      items.forEach((item, idx) => {
        const btn = document.createElement('button');
        btn.className = 'tab' + (idx === 0 ? ' is-active' : '');
        btn.textContent = item;
        btn.addEventListener('click', () => {
          Array.from(div.children).forEach(c => c.classList.remove('is-active'));
          btn.classList.add('is-active');
          onChange(item, idx);
        });
        div.appendChild(btn);
      });
      return div;
    },

    /**
     * Render a searchable/filterable list.
     */
    searchableList(items, renderItem, placeholder = 'Search…') {
      const wrap = document.createElement('div');
      const input = document.createElement('input');
      input.type = 'text';
      input.placeholder = placeholder;
      input.className = 'search-input';
      const list = document.createElement('div');
      list.className = 'search-results';

      const refresh = (filter = '') => {
        list.innerHTML = '';
        const term = san(filter).toLowerCase();
        const filtered = items.filter(item => {
          const text = (item.title || item.name || item.text || '').toLowerCase();
          return text.includes(term);
        });
        if (!filtered.length) {
          list.appendChild(this.empty('No matches found.'));
        } else {
          filtered.forEach(item => list.appendChild(renderItem(item)));
        }
      };

      input.addEventListener('input', e => refresh(e.target.value));
      refresh();
      wrap.appendChild(input);
      wrap.appendChild(list);
      return { wrap, refresh };
    }
  };

  global.EComponents = Components;
})(window);
