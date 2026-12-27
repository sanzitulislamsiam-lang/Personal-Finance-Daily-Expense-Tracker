// R14: our own small SVG charts (no chart library).
//   <div class="chart" data-chart="line|bar|donut" data-config="{...}"></div>
// line / bar: { labels: [...], series: [{ name, color, values: [...], dashed? }] }
// donut:      { items: [{ name, color, amount }] }

const NS = 'http://www.w3.org/2000/svg';
const masked = () => document.documentElement.classList.contains('masked');
const symbol = document.body.dataset.currency;
const money = (value) => (masked() ? '••••••' : symbol + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const short = (value) => (masked() ? '•••' : Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value));

function svg(tag, attributes = {}, text) {
    const element = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    if (text !== undefined) element.textContent = text;
    return element;
}

// A round number for the top of the axis: 8,340 -> 10,000
function niceMax(value) {
    if (value <= 0) return 1;
    const power = 10 ** Math.floor(Math.log10(value));
    return [1, 2, 2.5, 5, 10].find((step) => step * power >= value) * power;
}

function tooltip(box) {
    const element = Object.assign(document.createElement('div'), { className: 'tooltip', hidden: true });
    box.append(element);
    return {
        show(event, title, rows) {
            element.replaceChildren(Object.assign(document.createElement('strong'), { textContent: title }),
                ...rows.map(([name, value, color]) => {
                    const row = document.createElement('div');
                    const dot = Object.assign(document.createElement('span'), { className: 'dot' });
                    dot.style.background = color;
                    row.append(dot, ` ${name}: ${money(value)}`);
                    return row;
                }));
            element.hidden = false;
            const area = box.getBoundingClientRect();
            const left = event.clientX - area.left + 14;
            element.style.left = `${left + element.offsetWidth > area.width ? Math.max(0, left - element.offsetWidth - 28) : left}px`;
            element.style.top = `${Math.max(0, event.clientY - area.top - element.offsetHeight - 8)}px`;
        },
        hide() { element.hidden = true; },
    };
}

function legend(box, series) {
    const element = Object.assign(document.createElement('div'), { className: 'legend' });
    series.forEach((s) => {
        const item = document.createElement('span');
        const dot = Object.assign(document.createElement('span'), { className: 'dot' });
        dot.style.background = s.color;
        item.append(dot, s.name);
        element.append(item);
    });
    box.append(element);
}

// Axis, grid lines and labels shared by the line and the bar chart
function axes(box, config) {
    const width = Math.max(300, box.clientWidth);
    const height = 260;
    const pad = { top: 12, right: 14, bottom: 26, left: 46 };
    const max = niceMax(Math.max(0, ...config.series.flatMap((s) => s.values.map((v) => v ?? 0))));
    const y = (value) => pad.top + (height - pad.top - pad.bottom) * (1 - value / max);
    const root = svg('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': config.title ?? 'Chart' });

    for (let i = 0; i <= 4; i++) {
        const value = (max / 4) * i;
        root.append(svg('line', { class: 'gridline', x1: pad.left, x2: width - pad.right, y1: y(value), y2: y(value) }));
        root.append(svg('text', { x: pad.left - 8, y: y(value) + 4, 'text-anchor': 'end' }, short(value)));
    }
    return { root, width, height, pad, y, inner: width - pad.left - pad.right };
}

function lineChart(box, config) {
    legend(box, config.series);
    const { root, width, height, pad, y, inner } = axes(box, config);
    const count = config.labels.length;
    const x = (i) => pad.left + (count > 1 ? (inner * i) / (count - 1) : inner / 2);

    const every = Math.ceil(count / Math.max(2, Math.floor(inner / 64)));
    config.labels.forEach((label, i) => {
        if (i % every === 0) root.append(svg('text', { x: x(i), y: height - 6, 'text-anchor': 'middle' }, label));
    });

    config.series.forEach((s) => {
        const points = s.values.map((v, i) => (v === null ? null : [x(i), y(v)])).filter(Boolean);
        root.append(svg('polyline', {
            points: points.map((p) => p.join(',')).join(' '), fill: 'none', stroke: s.color, 'stroke-width': 2,
            'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': s.dashed ? '5 5' : 'none',
        }));
        if (points.length === 1) root.append(svg('circle', { cx: points[0][0], cy: points[0][1], r: 4, fill: s.color }));
    });

    const cursor = svg('line', { class: 'gridline', y1: pad.top, y2: height - pad.bottom, visibility: 'hidden' });
    root.append(cursor);
    box.append(root);

    const tip = tooltip(box);
    root.addEventListener('pointermove', (event) => {
        const position = ((event.clientX - root.getBoundingClientRect().left) / root.getBoundingClientRect().width) * width;
        const i = Math.min(count - 1, Math.max(0, Math.round(((position - pad.left) / inner) * (count - 1))));
        cursor.setAttribute('x1', x(i));
        cursor.setAttribute('x2', x(i));
        cursor.setAttribute('visibility', 'visible');
        tip.show(event, config.labels[i], config.series.filter((s) => s.values[i] !== null).map((s) => [s.name, s.values[i], s.color]));
    });
    root.addEventListener('pointerleave', () => { cursor.setAttribute('visibility', 'hidden'); tip.hide(); });
}

function barChart(box, config) {
    legend(box, config.series);
    const { root, height, pad, y, inner } = axes(box, config);
    const slot = inner / config.labels.length;
    const bar = Math.min(26, (slot - 14) / config.series.length);
    const tip = tooltip(box);

    config.labels.forEach((label, i) => {
        const center = pad.left + slot * (i + 0.5);
        const maxLetters = Math.max(3, Math.floor(slot / 6.5));
        root.append(svg('text', { x: center, y: height - 6, 'text-anchor': 'middle' },
            label.length > maxLetters ? `${label.slice(0, maxLetters - 1)}…` : label));

        config.series.forEach((s, k) => {
            const left = center + (k - config.series.length / 2) * bar + 1;
            const top = y(s.values[i]);
            const size = Math.max(0, height - pad.bottom - top);
            const r = Math.min(4, size, (bar - 2) / 2); // rounded top, flat bottom
            root.append(svg('path', {
                fill: s.color,
                d: `M${left},${top + size}V${top + r}q0,${-r} ${r},${-r}h${bar - 2 - 2 * r}q${r},0 ${r},${r}V${top + size}Z`,
            }));
        });

        const target = svg('rect', { x: pad.left + slot * i, y: pad.top, width: slot, height: height - pad.top - pad.bottom, fill: 'transparent' });
        target.addEventListener('pointermove', (event) => tip.show(event, label, config.series.map((s) => [s.name, s.values[i], s.color])));
        target.addEventListener('pointerleave', () => tip.hide());
        root.append(target);
    });
    box.prepend($('.legend', box));
    box.append(root);
}

function donutChart(box, config) {
    const total = config.items.reduce((sum, item) => sum + item.amount, 0);
    const root = svg('svg', { viewBox: '0 0 200 200', role: 'img', 'aria-label': config.title ?? 'Share per category' });
    const tip = tooltip(box);
    const radius = 76;
    const around = 2 * Math.PI * radius;
    const gap = config.items.length > 1 ? 2 : 0;
    let start = 0;

    config.items.forEach((item) => {
        const length = (item.amount / total) * around;
        // each slice is a circle whose dashed outline is visible only on its own part
        const slice = svg('circle', {
            cx: 100, cy: 100, r: radius, fill: 'none', stroke: item.color, 'stroke-width': 30,
            'stroke-dasharray': `${Math.max(1, length - gap)} ${around}`, 'stroke-dashoffset': -start, transform: 'rotate(-90 100 100)',
        });
        slice.addEventListener('pointermove', (event) => tip.show(event, item.name, [[`${Math.round((item.amount / total) * 1000) / 10}%`, item.amount, item.color]]));
        slice.addEventListener('pointerleave', () => tip.hide());
        root.append(slice);
        start += length;
    });
    const label = svg('text', { x: 100, y: 96, 'text-anchor': 'middle' }, 'Total');
    const value = svg('text', { x: 100, y: 114, 'text-anchor': 'middle' }, masked() ? '•••' : symbol + short(total));
    value.style.cssText = 'fill: var(--text); font-size: 17px; font-weight: 800';
    root.append(label, value);
    box.append(root);
}

const drawers = { line: lineChart, bar: barChart, donut: donutChart };
function drawAll() {
    $$('.chart').forEach((box) => {
        box.replaceChildren();
        drawers[box.dataset.chart](box, JSON.parse(box.dataset.config));
    });
}
drawAll();
document.addEventListener('mask-changed', drawAll);
let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(drawAll, 150); });
