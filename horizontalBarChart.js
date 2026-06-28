import { LightningElement, api, track } from 'lwc';

const DEFAULT_COLORS = [
    '#0176d3',
    '#22bba9',
    '#9050e9',
    '#f4bc25',
    '#e07d32',
    '#e74c3c',
    '#2ecc71',
    '#1589ee',
];

const INSIDE_LABEL_THRESHOLD = 28; // % width below which label moves outside

export default class HorizontalBarChart extends LightningElement {
    /* ─── Public API ────────────────────────────────── */

    @api title = '';
    @api emptyMessage = 'No data to display';
    @api valuePrefix = '';
    @api valueSuffix = '';
    @api showLegend = false;
    @api animationDurationMs = 800;

    /* ─── Private State ─────────────────────────────── */

    @track _initialized = false;

    _data = [];
    _maxValue = null;
    _selectedId = null;
    _colorPalette = DEFAULT_COLORS;

    /* ─── @api Setters ──────────────────────────────── */

    @api
    get data() {
        return this._data;
    }
    set data(value) {
        this._data = Array.isArray(value) ? value : [];
        this._resetAnimation();
    }

    @api
    get maxValue() {
        return this._maxValue;
    }
    set maxValue(value) {
        this._maxValue = typeof value === 'number' && value > 0 ? value : null;
    }

    /**
     * Externally control the selected bar ID.
     * Set to null / undefined to clear the filter.
     */
    @api
    get selectedId() {
        return this._selectedId;
    }
    set selectedId(value) {
        this._selectedId = value !== undefined ? value : null;
    }

    /**
     * Array of hex/CSS color strings.
     * Colors cycle when there are more bars than colors.
     */
    @api
    get colorPalette() {
        return this._colorPalette;
    }
    set colorPalette(value) {
        this._colorPalette =
            Array.isArray(value) && value.length > 0 ? value : DEFAULT_COLORS;
    }

    /* ─── Lifecycle ─────────────────────────────────── */

    connectedCallback() {
        this._scheduleAnimation();
    }

    renderedCallback() {
        if (!this._initialized && this.hasData) {
            this._applyBarWidths();
        }
    }

    /* ─── Computed Properties ───────────────────────── */

    get hasData() {
        return this._data && this._data.length > 0;
    }

    get hasActiveFilter() {
        return this._selectedId !== null && this._selectedId !== undefined;
    }

    get containerClass() {
        return ['chart-container', this.hasActiveFilter ? 'has-filter' : '']
            .filter(Boolean)
            .join(' ');
    }

    get ariaLabel() {
        const base = this.title
            ? `Horizontal bar chart: ${this.title}`
            : 'Horizontal bar chart';
        return this.hasActiveFilter
            ? `${base}. Active filter applied.`
            : base;
    }

    get effectiveMax() {
        if (this._maxValue) return this._maxValue;
        const values = (this._data || []).map((d) => Number(d.value) || 0);
        return values.length > 0 ? Math.max(...values) : 100;
    }

    get chartItems() {
        const max = this.effectiveMax;

        return (this._data || []).map((item, index) => {
            const value = Number(item.value) || 0;
            const percentage =
                max > 0 ? Math.min((value / max) * 100, 100) : 0;
            const color =
                this._colorPalette[index % this._colorPalette.length];
            const id =
                item.id !== undefined && item.id !== null
                    ? String(item.id)
                    : `bar-${index}`;

            const isSelected =
                this.hasActiveFilter &&
                String(this._selectedId) === id;
            const isFiltered = this.hasActiveFilter && !isSelected;

            const barClass = [
                'bar-fill',
                isSelected ? 'bar--selected' : '',
                isFiltered ? 'bar--filtered' : '',
            ]
                .filter(Boolean)
                .join(' ');

            const showInside =
                this._initialized && percentage >= INSIDE_LABEL_THRESHOLD;

            const formattedValue = this._formatValue(value);

            return {
                id,
                label: item.label || '',
                value,
                percentage,
                color,
                barClass,
                showInside,
                formattedValue,
                isSelectedStr: String(isSelected),
                ariaLabel: `${item.label || 'Item'}: ${formattedValue}${
                    isSelected ? '. Currently selected.' : '. Click to filter.'
                }`,
                swatchStyle: `background-color: ${color};`,
            };
        });
    }

    /* ─── Event Handlers ────────────────────────────── */

    handleBarClick(event) {
        const { id, label, value } = event.currentTarget.dataset;
        const numericValue = Number(value);

        // Toggle: clicking the active filter clears it
        const newSelectedId =
            this._selectedId !== null &&
            String(this._selectedId) === id
                ? null
                : id;

        this._selectedId = newSelectedId;

        /**
         * @event barclick
         * @type {CustomEvent}
         * @property {string}  detail.id         - ID of the clicked bar
         * @property {string}  detail.label      - Label of the clicked bar
         * @property {number}  detail.value      - Numeric value of the clicked bar
         * @property {boolean} detail.isSelected - Whether this bar is now selected
         */
        this.dispatchEvent(
            new CustomEvent('barclick', {
                detail: {
                    id,
                    label,
                    value: numericValue,
                    isSelected: newSelectedId !== null,
                },
                bubbles: true,
                composed: true,
            }),
        );
    }

    handleKeyDown(event) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            this.handleBarClick(event);
        }
    }

    handleClearFilter() {
        this._selectedId = null;

        /**
         * @event clearfilter
         * @type {CustomEvent}
         * Fired when the user clears the active filter via the header button.
         */
        this.dispatchEvent(
            new CustomEvent('clearfilter', {
                bubbles: true,
                composed: true,
            }),
        );
    }

    /* ─── Private Helpers ───────────────────────────── */

    _formatValue(val) {
        const prefix = this.valuePrefix || '';
        const suffix = this.valueSuffix || '';
        let formatted;
        if (val >= 1_000_000) {
            formatted = `${(val / 1_000_000).toFixed(1)}M`;
        } else if (val >= 1_000) {
            formatted = `${(val / 1_000).toFixed(1)}K`;
        } else {
            formatted = Number(val).toLocaleString();
        }
        return `${prefix}${formatted}${suffix}`;
    }

    _resetAnimation() {
        this._initialized = false;
        // Reset inline widths so the transition re-plays on next render
        if (this.template) {
            this.template.querySelectorAll('.bar-fill').forEach((el) => {
                el.style.width = '0%';
            });
        }
        this._scheduleAnimation();
    }

    _scheduleAnimation() {
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        setTimeout(() => {
            if (!this._initialized) {
                this._applyBarWidths();
            }
        }, 50);
    }

    _applyBarWidths() {
        const bars = this.template.querySelectorAll('.bar-fill');
        if (!bars || bars.length === 0) return;

        const items = this.chartItems;
        const duration = Number(this.animationDurationMs) || 800;

        bars.forEach((bar, index) => {
            const item = items[index];
            if (!item) return;

            bar.style.backgroundColor = item.color;
            bar.style.transition = `width ${duration}ms cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease, filter 0.3s ease`;

            // Two rAF ensures layout has settled before the transition begins
            // eslint-disable-next-line @lwc/lwc/no-async-operation
            requestAnimationFrame(() => {
                // eslint-disable-next-line @lwc/lwc/no-async-operation
                requestAnimationFrame(() => {
                    bar.style.width = `${item.percentage}%`;
                });
            });
        });

        this._initialized = true;
    }
}
