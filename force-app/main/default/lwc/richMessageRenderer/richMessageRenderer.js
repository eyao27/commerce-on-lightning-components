/*
 * Copyright (c) 2025, salesforce.com, inc.
 * All rights reserved.
 * SPDX-License-Identifier: Apache-2.0
 * For full license text, see the LICENSE file in the repo
 * root or https://opensource.org/licenses/apache-2-0/
 */
import { api, LightningElement } from 'lwc';

/**
 * Presentational renderer for a free-form rich message bubble composed of an
 * ordered list of typed components (markdown blocks, product trays) followed
 * by an optional row of clickable follow-up suggestions.
 *
 * The component is purely presentational: all data normalization, markdown
 * parsing, and event-to-utterance translation happens upstream in
 * `c-dynamic-content-renderer`. This component only renders and forwards user
 * intent via `selectproduct` and `selectsuggestion` events.
 * @fires CustomEvent#selectproduct - When a product tile is clicked. `detail` contains `{ name }`.
 * @fires CustomEvent#selectsuggestion - When a suggestion pill is clicked. `detail` contains `{ value }`.
 */
export default class RichMessageRenderer extends LightningElement {
    static renderMode = 'light';

    /**
     * Pre-processed list of items to render. Each entry is one of:
     *   { key, type: 'markdown',  isMarkdown: true,  htmlContent }
     *   { key, type: 'products',  isProducts: true,  products: [...] }
     * @type {Array<object>}
     */
    @api items = [];

    /**
     * Optional list of clickable follow-up suggestions: `[{ key, value }, ...]`.
     * @type {Array<{key: string, value: string}>}
     */
    @api suggestions = [];

    /**
     * Pass-through configuration (currently unused by this leaf component but
     * kept for parity with sibling components and forward-compatibility).
     * @type {object}
     */
    @api configuration;

    /**
     * Whether there is at least one renderable component in `items`.
     * @returns {boolean}
     */
    get hasItems() {
        return Array.isArray(this.items) && this.items.length > 0;
    }

    /**
     * Whether there is at least one renderable suggestion pill.
     * @returns {boolean}
     */
    get hasSuggestions() {
        return Array.isArray(this.suggestions) && this.suggestions.length > 0;
    }

    /**
     * Handles a click on a product tile. Extracts the product name from the
     * tile's `data-name` attribute and forwards it as a `selectproduct` event.
     * @param {Event} event - The click event.
     */
    handleProductClick(event) {
        const name = event.currentTarget?.dataset?.name;
        if (!name) return;
        this.dispatchEvent(new CustomEvent('selectproduct', { detail: { name } }));
    }

    /**
     * Keyboard activation handler for product tiles (Enter / Space).
     * @param {KeyboardEvent} event
     */
    handleProductKeydown(event) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            this.handleProductClick(event);
        }
    }

    /**
     * Handles a click on a suggestion pill, forwarding the verbatim suggestion
     * text via `selectsuggestion`.
     * @param {Event} event
     */
    handleSuggestionClick(event) {
        const value = event.currentTarget?.dataset?.value;
        if (!value) return;
        this.dispatchEvent(new CustomEvent('selectsuggestion', { detail: { value } }));
    }
}
