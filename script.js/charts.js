/**
 * EduSphere lightweight SVG charts. No external dependencies.
 */

(function (global) {
  'use strict';

  const svgNs = 'http://www.w3.org/2000/svg';

  function createSvg(width, height) {
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('role', 'img');
    svg.style.display = 'block';
    return svg;
  }

  const Charts = {
    /**
     * Render a donut chart.
     * values: [{ label, value, color }]
     */
    donut(container, values, options = {}) {
      const size = options.size || 160;
      const stroke = options.stroke || 24;
      const cx = size / 2;
      const cy = size / 2;
      const r = (size - stroke) / 2;
      const total = values.reduce((a, b) => a + b.value, 0) || 1;
      const svg = createSvg(size, size);
      let offset = 0;
      values.forEach(item => {
        const frac = item.value / total;
        const dash = frac * 2 * Math.PI * r;
        const gap = 2 * Math.PI * r - dash;
        const circle = document.createElementNS(svgNs, 'circle');
        circle.setAttribute('cx', cx);
        circle.setAttribute('cy', cy);
        circle.setAttribute('r', r);
        circle.setAttribute('fill', 'none');
        circle.setAttribute('stroke', item.color || 'var(--accent)');
        circle.setAttribute('stroke-width', stroke);
        circle.setAttribute('stroke-dasharray', `${dash} ${gap}`);
        circle.setAttribute('stroke-dashoffset', -offset);
        circle.setAttribute('stroke-linecap', 'round');
        circle.setAttribute('transform', `rotate(-90 ${cx} ${cy})`);
        svg.appendChild(circle);
        offset += dash;
      });
      const hole = document.createElementNS(svgNs, 'circle');
      hole.setAttribute('cx', cx);
      hole.setAttribute('cy', cy);
      hole.setAttribute('r', r - stroke / 2 + 1);
      hole.setAttribute('fill', 'var(--bg-card)');
      svg.appendChild(hole);
      container.innerHTML = '';
      container.appendChild(svg);
    },

    /**
     * Render a simple bar chart.
     * data: [{ label, value, color }]
     */
    bars(container, data, options = {}) {
      const width = options.width || 300;
      const height = options.height || 140;
      const pad = 24;
      const svg = createSvg(width, height);
      const max = Math.max(...data.map(d => d.value), 1);
      const barWidth = (width - pad * 2) / data.length - 8;
      data.forEach((d, i) => {
        const barHeight = (d.value / max) * (height - pad * 2);
        const x = pad + i * (barWidth + 8) + 4;
        const y = height - pad - barHeight;
        const rect = document.createElementNS(svgNs, 'rect');
        rect.setAttribute('x', x);
        rect.setAttribute('y', y);
        rect.setAttribute('width', Math.max(barWidth, 4));
        rect.setAttribute('height', barHeight);
        rect.setAttribute('rx', 4);
        rect.setAttribute('fill', d.color || 'var(--accent)');
        svg.appendChild(rect);
        if (d.label) {
          const text = document.createElementNS(svgNs, 'text');
          text.setAttribute('x', x + barWidth / 2);
          text.setAttribute('y', height - pad + 14);
          text.setAttribute('text-anchor', 'middle');
          text.setAttribute('fill', 'var(--text-muted)');
          text.setAttribute('font-size', '10');
          text.textContent = d.label;
          svg.appendChild(text);
        }
      });
      container.innerHTML = '';
      container.appendChild(svg);
    },

    /**
     * Render a sparkline.
     * values: number[]
     */
    sparkline(container, values, color = 'var(--accent)') {
      if (!values.length) { container.innerHTML = ''; return; }
      const width = container.clientWidth || 200;
      const height = 48;
      const svg = createSvg(width, height);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const range = max - min || 1;
      const step = width / (values.length - 1 || 1);
      let d = '';
      values.forEach((v, i) => {
        const x = i * step;
        const y = height - ((v - min) / range) * (height - 8) - 4;
        d += (i === 0 ? 'M' : 'L') + `${x},${y}`;
      });
      const path = document.createElementNS(svgNs, 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', color);
      path.setAttribute('stroke-width', '2');
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(path);
      container.innerHTML = '';
      container.appendChild(svg);
    }
  };

  global.ECharts = Charts;
})(window);
