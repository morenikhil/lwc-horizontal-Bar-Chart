# horizontalBarChart — Salesforce LWC

> Reusable Lightning Web Component · Horizontal bar chart with animated entry, adaptive value labels, and click-to-filter event for dashboards.

---

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [File Structure](#file-structure)
4. [Component Architecture](#component-architecture)
5. [Public API](#public-api)
   - [Properties](#properties)
   - [Data Shape](#data-shape)
   - [Custom Events](#custom-events)
6. [Usage Examples](#usage-examples)
   - [Basic Usage](#basic-usage)
   - [Wired to Apex](#wired-to-apex)
   - [Dashboard Filter Sync](#dashboard-filter-sync)
   - [App Builder Configuration](#app-builder-configuration)
7. [Animation Behaviour](#animation-behaviour)
8. [Value Label Logic](#value-label-logic)
9. [Accessibility](#accessibility)
10. [Styling & Theming](#styling--theming)
11. [Deployment](#deployment)
12. [Browser Support](#browser-support)
13. [Known Limitations](#known-limitations)

---

## Overview

`horizontalBarChart` is a fully self-contained LWC that renders a horizontal bar chart suitable for Salesforce dashboards, App Pages, Home Pages, and Experience Cloud pages. It is designed to be dropped into any parent component or Lightning page with minimal configuration.

The component accepts a flat array of `{ id, label, value }` objects and handles all rendering, animation, selection state, and event dispatching internally.

---

## Features

| # | Feature | Detail |
|---|---|---|
| 1 | **Animated entry** | Bars animate from `0%` → target width on mount and on every `data` change |
| 2 | **Adaptive value labels** | Label renders inside the bar when ≥ 28% wide; outside otherwise |
| 3 | **Click-to-filter** | Clicking a bar selects it and fires `barclick`; clicking again deselects (toggle) |
| 4 | **Clear filter button** | Appears in the header when a filter is active; fires `clearfilter` |
| 5 | **External filter control** | `selectedId` prop lets a parent drive selection state programmatically |
| 6 | **Auto max calculation** | Derives 100% reference from the largest value; overrideable via `maxValue` |
| 7 | **Value formatting** | Auto-abbreviates large numbers: `1 200 000 → 1.2M`, `45 000 → 45K` |
| 8 | **Custom color palette** | Accepts an array of colors that cycle across bars |
| 9 | **Optional legend** | Color-swatch legend toggled via `showLegend` |
| 10 | **Empty state** | Icon + message shown when `data` is empty or not yet loaded |
| 11 | **Full accessibility** | `role="button"`, `aria-pressed`, keyboard navigation, screen-reader labels |
| 12 | **SLDS tokens** | Uses `--lwc-*` CSS custom properties throughout for theme consistency |
| 13 | **App Builder ready** | All major props exposed as design attributes in `js-meta.xml` |
| 14 | **Responsive** | Label column shrinks gracefully on narrow screens |

---

## File Structure

```
horizontalBarChart/
├── horizontalBarChart.html          # Component template
├── horizontalBarChart.js            # Controller — logic, getters, events
├── horizontalBarChart.css           # Scoped styles (SLDS design tokens)
├── horizontalBarChart.js-meta.xml  # Metadata, targets & App Builder config
└── README.md                        # This file
```

Place the `horizontalBarChart` folder inside your SFDX project at:

```
force-app/
└── main/
    └── default/
        └── lwc/
            └── horizontalBarChart/
```

---

## Component Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Parent Component / Lightning Page                          │
│                                                             │
│   data[ ]  selectedId  colorPalette  title  …              │
│     │           │            │         │                    │
│     ▼           ▼            ▼         ▼                    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │          horizontalBarChart LWC                     │    │
│  │                                                     │    │
│  │  @api setters → validate + _resetAnimation()        │    │
│  │                                                     │    │
│  │  get chartItems()  ←  _data, _selectedId,          │    │
│  │                        _colorPalette, _maxValue     │    │
│  │                                                     │    │
│  │  renderedCallback → _applyBarWidths()               │    │
│  │    └─ rAF × 2 → CSS width transition               │    │
│  │                                                     │    │
│  │  handleBarClick → toggle _selectedId               │    │
│  │    └─ dispatch  barclick ──────────────────────────┼──▶ │
│  │  handleClearFilter                                  │    │
│  │    └─ dispatch  clearfilter ───────────────────────┼──▶ │
│  │                                                     │    │
│  │  Template renders:                                  │    │
│  │    chart-header  (title + clear-filter-btn)         │    │
│  │    bar-row × N  (label | track › bar-fill)          │    │
│  │    value-label  (inside or outside bar)             │    │
│  │    chart-legend  (optional)                         │    │
│  │    empty-state   (when data = [])                   │    │
│  └─────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

---

## Public API

### Properties

| Property | Type | Default | App Builder | Description |
|---|---|---|---|---|
| `data` | `Object[]` | `[]` | — | Array of bar data objects (see [Data Shape](#data-shape)) |
| `title` | `String` | `''` | ✅ | Heading displayed above the chart |
| `emptyMessage` | `String` | `'No data to display'` | ✅ | Text shown in the empty state |
| `maxValue` | `Number` | *auto* | — | Override the 100% reference value; auto-calculated from data if omitted |
| `selectedId` | `String \| Number` | `null` | — | Externally control which bar is selected; `null` clears the filter |
| `colorPalette` | `String[]` | 8 Salesforce colors | — | Array of hex/CSS color strings; cycles when there are more bars than colors |
| `valuePrefix` | `String` | `''` | ✅ | Text prepended to each value label — e.g. `$` |
| `valueSuffix` | `String` | `''` | ✅ | Text appended to each value label — e.g. `%` |
| `showLegend` | `Boolean` | `false` | ✅ | Show a color legend below the chart |
| `animationDurationMs` | `Integer` | `800` | ✅ | Bar entry animation duration in milliseconds |

> **Setting props from JavaScript:** All properties listed above can be set via JavaScript using camelCase (`chart.colorPalette = [...]`) or via HTML attribute using kebab-case (`color-palette={myColors}`).

---

### Data Shape

Each element in the `data` array must conform to this shape:

```js
{
    id:    'Q1',           // String | Number — must be unique across the array
    label: 'Q1 Revenue',  // String — displayed in the label column
    value: 42000,          // Number — the bar's numeric magnitude
}
```

**Example dataset:**

```js
const salesData = [
    { id: 'US',   label: 'United States',  value: 142000 },
    { id: 'EU',   label: 'Europe',          value: 98000  },
    { id: 'APAC', label: 'Asia Pacific',    value: 76500  },
    { id: 'LATM', label: 'Latin America',   value: 34200  },
    { id: 'MEA',  label: 'Middle East',     value: 21900  },
];
```

---

### Custom Events

#### `barclick`

Fired when a user clicks or keyboard-activates a bar. Clicking the currently selected bar toggles it off (`isSelected: false`).

```js
// Listen in parent HTML
onbarclick={handleBarClick}

// Handler
handleBarClick(event) {
    const { id, label, value, isSelected } = event.detail;
    // id         → String   — the bar's id field
    // label      → String   — the bar's label
    // value      → Number   — the bar's numeric value
    // isSelected → Boolean  — true if bar is now selected, false if deselected
}
```

Event properties: `bubbles: true`, `composed: true` — works across shadow DOM boundaries (required for Experience Cloud and App Builder pages).

---

#### `clearfilter`

Fired when the user clicks the "Clear filter" button that appears in the chart header while a filter is active.

```js
// Listen in parent HTML
onclearfilter={handleClearFilter}

// Handler
handleClearFilter() {
    // Reset any dependent components or wire adapter filters
    this.activeFilter = null;
}
```

Event properties: `bubbles: true`, `composed: true`

---

## Usage Examples

### Basic Usage

**Parent template:**

```html
<!-- myDashboard.html -->
<template>
    <c-horizontal-bar-chart
        title="Sales by Region"
        value-prefix="$"
        show-legend
        data={chartData}
        onbarclick={handleBarClick}
        onclearfilter={handleClearFilter}
    ></c-horizontal-bar-chart>
</template>
```

**Parent controller:**

```js
// myDashboard.js
import { LightningElement, track } from 'lwc';

export default class MyDashboard extends LightningElement {

    @track chartData = [
        { id: 'US',   label: 'United States',  value: 142000 },
        { id: 'EU',   label: 'Europe',          value: 98000  },
        { id: 'APAC', label: 'Asia Pacific',    value: 76500  },
        { id: 'LATM', label: 'Latin America',   value: 34200  },
        { id: 'MEA',  label: 'Middle East',     value: 21900  },
    ];

    activeRegion = null;

    handleBarClick(event) {
        const { id, isSelected } = event.detail;
        this.activeRegion = isSelected ? id : null;
        // Use this.activeRegion to filter sibling components
    }

    handleClearFilter() {
        this.activeRegion = null;
    }
}
```

---

### Wired to Apex

**Apex controller:**

```java
// RevenueController.cls
public with sharing class RevenueController {

    @AuraEnabled(cacheable=true)
    public static List<RegionRevenue> getRevenueByRegion() {
        return [
            SELECT RegionCode__c, Region__c, SUM(TotalRevenue__c) revenue
            FROM OpportunitySummary__c
            GROUP BY RegionCode__c, Region__c
            ORDER BY revenue DESC
            LIMIT 20
        ];
    }

    public class RegionRevenue {
        @AuraEnabled public String id    { get; set; }
        @AuraEnabled public String label { get; set; }
        @AuraEnabled public Decimal value { get; set; }
    }
}
```

**LWC parent controller:**

```js
import { LightningElement, wire, track } from 'lwc';
import getRevenueByRegion from '@salesforce/apex/RevenueController.getRevenueByRegion';

export default class RevenueDashboard extends LightningElement {

    @track chartData = [];
    error;

    @wire(getRevenueByRegion)
    wiredRevenue({ data, error }) {
        if (data) {
            this.chartData = data.map(r => ({
                id:    r.RegionCode__c,
                label: r.Region__c,
                value: r.revenue,
            }));
            this.error = undefined;
        } else if (error) {
            this.error = error;
            this.chartData = [];
        }
    }
}
```

---

### Dashboard Filter Sync

Synchronise two charts so selecting a bar in one filters data in the other:

```html
<!-- salesDashboard.html -->
<template>
    <!-- Primary chart — drives the filter -->
    <c-horizontal-bar-chart
        title="Revenue by Region"
        value-prefix="$"
        data={regionData}
        selected-id={activeRegion}
        onbarclick={onRegionSelect}
        onclearfilter={onClearRegion}
    ></c-horizontal-bar-chart>

    <!-- Secondary chart — reacts to the filter -->
    <c-horizontal-bar-chart
        title="Top Products"
        data={filteredProductData}
        value-suffix=" units"
    ></c-horizontal-bar-chart>
</template>
```

```js
// salesDashboard.js
export default class SalesDashboard extends LightningElement {

    activeRegion = null;
    allProductData = [...];  // full dataset

    get filteredProductData() {
        if (!this.activeRegion) return this.allProductData;
        return this.allProductData.filter(p => p.regionId === this.activeRegion);
    }

    onRegionSelect(event) {
        const { id, isSelected } = event.detail;
        this.activeRegion = isSelected ? id : null;
    }

    onClearRegion() {
        this.activeRegion = null;
    }
}
```

---

### App Builder Configuration

All visual properties are available as design attributes in the Lightning App Builder.

| Label in Builder | Maps to prop |
|---|---|
| Chart Title | `title` |
| Empty State Message | `emptyMessage` |
| Value Prefix | `valuePrefix` |
| Value Suffix | `valueSuffix` |
| Show Legend | `showLegend` |
| Animation Duration (ms) | `animationDurationMs` |

> **Note:** `data` and `colorPalette` are JavaScript-only props and must be set programmatically from a parent component or data service.

---

## Animation Behaviour

1. On `connectedCallback`, a `50 ms` timeout schedules the first animation.
2. On `renderedCallback`, `_applyBarWidths()` is called if the bars have not yet animated.
3. Each `.bar-fill` element is set to `width: 0%` first, then two nested `requestAnimationFrame` calls set the target width — this double-rAF pattern ensures the browser has committed a layout frame before the CSS transition begins.
4. The CSS `transition` property is applied inline per bar:
   ```
   width {animationDurationMs}ms cubic-bezier(0.4, 0, 0.2, 1)
   ```
5. When `data` is replaced, `_resetAnimation()` clears `_initialized`, resets all bar widths to `0%`, and reschedules the animation.

To disable animation, set `animation-duration-ms="0"`.

---

## Value Label Logic

| Bar width | Label position | Rationale |
|---|---|---|
| ≥ 28% of max | Inside bar (white text) | Enough room without crowding |
| < 28% of max | Outside bar (default text color) | Prevents overlap with bar track |

Large numbers are automatically abbreviated for readability:

| Raw value | Displayed as |
|---|---|
| `1 250 000` | `1.3M` |
| `47 500` | `47.5K` |
| `850` | `850` |

Combine `valuePrefix` and `valueSuffix` for units:

```html
<c-horizontal-bar-chart value-prefix="$" value-suffix=" USD"></c-horizontal-bar-chart>
<!-- Output: $1.3M USD -->
```

---

## Accessibility

| Requirement | Implementation |
|---|---|
| Keyboard navigation | All bars are `tabindex="0"`; activated with `Enter` or `Space` |
| Selection state | `aria-pressed="true/false"` on each bar button |
| Descriptive labels | `aria-label` includes label, formatted value, and selection hint |
| Chart summary | `role="img"` + `aria-label` on the chart body element |
| Empty state | `role="status"` + `aria-live="polite"` so screen readers announce data arrival |
| Decorative elements | Value labels and swatches carry `aria-hidden="true"` |
| Focus ring | `focus-visible` outline using `--lwc-colorBorderFocus` |
| Clear filter button | `aria-label="Clear active filter"` |

---

## Styling & Theming

All colors, spacing, and typography use `--lwc-*` SLDS design tokens so the component automatically adapts to org themes.

**Key CSS classes you can override in a parent component:**

```css
/* Increase bar height */
c-horizontal-bar-chart .bar-track {
    height: 2.5rem;
}

/* Change the label column width */
c-horizontal-bar-chart .label-cell {
    width: 35%;
    max-width: 14rem;
}

/* Adjust track background */
c-horizontal-bar-chart .bar-track {
    background-color: #ececec;
}
```

> Salesforce LWC uses shadow DOM. Use the component's public CSS part tokens or target it from a parent using `:host` forwarding if your org uses `lwc:ref` / CSS parts in a later API.

**Custom color palette example:**

```js
this.template.querySelector('c-horizontal-bar-chart').colorPalette = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7'
];
```

---

## Deployment

### Prerequisites

- Salesforce CLI (`sf` v2+) or `sfdx` v7+
- API version **62.0** or higher (Spring '25)
- A connected Salesforce org (scratch org, sandbox, or production)

### Deploy via Salesforce CLI

```bash
# Deploy the single component
sf project deploy start \
  --source-dir force-app/main/default/lwc/horizontalBarChart

# Deploy to a scratch org (push all)
sf project deploy start

# Check deployment status
sf project deploy report
```

### Deploy via SFDX (legacy)

```bash
sfdx force:source:deploy \
  --sourcepath force-app/main/default/lwc/horizontalBarChart \
  --targetusername myOrg@example.com
```

### API Version Note

This component is configured for **API 62.0** (Spring '25).

For orgs on API < 58.0, replace the HTML directives as follows:

| Current (API 58+) | Replace with (API < 58) |
|---|---|
| `lwc:if={cond}` | `if:true={cond}` |
| `lwc:elseif` | `if:true={otherCond}` |
| `lwc:for={list}` | `for:each={list} for:item="item"` |

---

## Browser Support

Follows the [Salesforce LWC browser support matrix](https://developer.salesforce.com/docs/platform/lwc/guide/get-started-supported-browsers.html):

| Browser | Support |
|---|---|
| Chrome (latest) | ✅ |
| Firefox (latest) | ✅ |
| Safari (latest) | ✅ |
| Edge (Chromium) | ✅ |
| Mobile Safari (iOS 16+) | ✅ |
| Mobile Chrome (Android) | ✅ |

---

## Known Limitations

- **Static colors only** — the `colorPalette` prop does not support gradient or pattern fills.
- **No negative values** — bars with `value < 0` are rendered as `0%` width. If negative values are required, pre-process the data to offset all values by the minimum before passing to the component.
- **No axis labels** — this component does not render X/Y axis tick marks or a numeric scale axis. It is designed for relative comparison, not precise numeric reading.
- **No tooltips** — hover tooltips are not included. Value labels and the bar's `aria-label` serve this purpose. Adding a `lightning-tooltip` or custom tooltip is a recommended extension point.
- **Data must be pre-sorted** — bars render in the order supplied. Sort the array by `value` descending in the parent before passing it to the component if a ranked view is desired.
