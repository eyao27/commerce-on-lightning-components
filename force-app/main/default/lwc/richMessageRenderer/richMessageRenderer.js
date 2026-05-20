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
 * ordered list of typed components (markdown blocks, product trays,
 * single-product details cards, cart panels) followed by an optional row of
 * clickable follow-up suggestions.
 *
 * Most data normalization, markdown parsing, and event-to-utterance
 * translation happens upstream in `c-dynamic-content-renderer`. This component
 * is largely presentational; the one exception is the details card, which
 * owns local UI state for the per-card quantity stepper and per-axis variant
 * selection. That state is intentionally kept here (not pushed back upstream)
 * because the parent re-runs its data processor on every payload tick, which
 * would otherwise clobber the user's in-progress selection.
 *
 * Reactivity note: LWC tracks plain instance fields by reference. Maps and
 * Sets are NOT reactive, so we bump a numeric `_tick` whenever the internal
 * state changes; the `displayItems` getter reads `_tick`, which forces LWC
 * to re-evaluate it. This is more reliable than an `@api items` getter+setter
 * pair, where internally reassigning the backing field can fail to propagate.
 *
 * @fires CustomEvent#selectproduct - When a product tile in a tray is clicked. `detail` contains `{ name }`.
 * @fires CustomEvent#selectsuggestion - When a suggestion pill is clicked. `detail` contains `{ value }`.
 * @fires CustomEvent#addtocart - When the Add to Cart button on a details card is clicked.
 *   `detail` contains `{ quantity, productName, productId, variantDetails }` — shape
 *   matches what `c-dynamic-content-renderer#handleAddToCart` already expects from
 *   `c-product-details`.
 * @fires CustomEvent#checkout - When the Checkout button on a cart panel is clicked.
 *   `detail` contains `{ cartId }`. The Checkout URL is owned by the front-end
 *   (host site), not by the agent; this event is a signal for the parent to
 *   either navigate the shopper to the storefront's checkout or to send the
 *   agent a "proceed to checkout" utterance.
 */
export default class RichMessageRenderer extends LightningElement {
    static renderMode = 'light';

    /**
     * Pre-processed list of items to render. Each entry is one of:
     *   { key, type: 'markdown', isMarkdown: true,  htmlContent }
     *   { key, type: 'products', isProducts: true,  products: [...] }
     *   { key, type: 'details',  isDetails: true,   name, price, sku, imageUrl,
     *                                                features, variantGroups }
     * @type {Array<object>}
     */
    @api items = [];

    /**
     * Optional list of clickable follow-up suggestions: `[{ key, value }, ...]`.
     * @type {Array<{key: string, value: string}>}
     */
    @api suggestions = [];

    /**
     * Pass-through configuration. Kept for parity with sibling components and
     * forward-compatibility (e.g. so a future iteration can read locale info).
     * @type {object}
     */
    @api configuration;

    /**
     * Per-details-card UI state, keyed by item key:
     *   Map<itemKey, { quantity: number, selected: { [axis]: variantSku } }>
     * Lazily initialized inside `displayItems` on first read for each card so
     * state and incoming items can't get out of sync via parent re-renders.
     */
    _state = new Map();

    /**
     * Render-trigger counter. LWC doesn't track `Map` mutations as reactive,
     * so handlers bump this number after mutating `_state`; `displayItems`
     * reads it so the getter re-runs on the next render pass.
     */
    _tick = 0;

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
     * Returns a render-ready copy of `items` with per-details state (selected
     * variant per axis + quantity + derived CSS class + ARIA attribute) folded
     * in. Reads `_tick` so the template re-renders whenever a handler bumps it.
     * @returns {Array<object>}
     */
    get displayItems() {
        // Read the trigger so this getter has a dependency LWC can track. The
        // value itself is unused; assignment in handlers below forces re-eval.
        const _trigger = this._tick; // eslint-disable-line no-unused-vars
        const raw = Array.isArray(this.items) ? this.items : [];
        return raw.map((item) => {
            // Product tray: decorate each tile with a derived CSS class +
            // ARIA label so the template can branch on out-of-stock state.
            if (item && item.isProducts) {
                const products = (item.products || []).map((p) => {
                    const oos = p.outOfStock === true;
                    return {
                        ...p,
                        tileClass: oos
                            ? 'rich-message__tile rich-message__tile--out-of-stock'
                            : 'rich-message__tile',
                        ariaLabel: oos ? `${p.name} (out of stock)` : p.name,
                    };
                });
                return { ...item, products };
            }

            // Cart panel: decorate each line item with a CSS class so the
            // template can dim out-of-stock rows uniformly.
            if (item && item.isCart) {
                const lineItems = (item.lineItems || []).map((li) => ({
                    ...li,
                    lineItemClass: li.outOfStock
                        ? 'rich-message__cart-item rich-message__cart-item--out-of-stock'
                        : 'rich-message__cart-item',
                }));
                return { ...item, lineItems };
            }

            if (!item || !item.isDetails) return item;
            const state = this._initOrGetState(item);
            // Per v4 schema, a `<details outOfStock="true">` greys the card,
            // disables variant buttons + qty stepper + Add-to-Cart, but the
            // block still renders so the shopper can see the product.
            const oos = item.outOfStock === true;
            const variantGroups = (item.variantGroups || []).map((g) => {
                const variants = (g.variants || []).map((v) => {
                    const isSelected = state.selected[g.axis] === v.sku;
                    return {
                        ...v,
                        selected: isSelected,
                        ariaPressed: isSelected ? 'true' : 'false',
                        variantClass: this._computeVariantClass(g, isSelected),
                    };
                });
                return { ...g, variants };
            });
            return {
                ...item,
                variantGroups,
                quantity: state.quantity,
                quantityLabel: String(state.quantity),
                qtyDecrementDisabled: oos || state.quantity <= 1,
                addToCartLabel: oos ? 'Out of stock' : 'Add to cart',
                detailsClass: oos
                    ? 'rich-message__details rich-message__details--out-of-stock'
                    : 'rich-message__details',
            };
        });
    }

    /**
     * Returns the cached state record for a details card, lazily creating one
     * with sensible defaults (qty 1, first variant of each axis selected) the
     * first time we render that card.
     * @param {object} item - A normalized details item from `items`.
     * @returns {{ quantity: number, selected: Record<string, string> }}
     * @private
     */
    _initOrGetState(item) {
        const existing = this._state.get(item.key);
        if (existing) return existing;
        const selected = {};
        (item.variantGroups || []).forEach((g) => {
            const first = Array.isArray(g.variants) ? g.variants[0] : null;
            if (first && first.sku) selected[g.axis] = first.sku;
        });
        const fresh = { quantity: 1, selected };
        this._state.set(item.key, fresh);
        return fresh;
    }

    /**
     * Resolves the CSS class for a single variant chip/tile based on its
     * group's render style and current selected state.
     * @param {object} group - Variant group; carries the `isSwatch` etc. flags.
     * @param {boolean} isSelected
     * @returns {string}
     * @private
     */
    _computeVariantClass(group, isSelected) {
        let base = 'rich-message__variant';
        if (group.isSwatch) base += ' rich-message__variant--swatch';
        else if (group.isSquareTile) base += ' rich-message__variant--tile-square';
        else base += ' rich-message__variant--tile-label';
        return isSelected ? `${base} is-selected` : base;
    }

    /**
     * Handles a click on a product tile inside a `<tray>`. Forwards the
     * product name verbatim so the agent can echo back richer context.
     * @param {Event} event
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

    /**
     * Handles a click on the Checkout button inside a cart panel. The agent
     * does not emit the checkout URL — that is hard-coded by the front-end —
     * so we forward only the `cartId` (when present) for diagnostics, and let
     * the parent (`c-dynamic-content-renderer`) decide whether to send an
     * utterance back to the agent or navigate the shopper to the storefront.
     * @param {Event} event
     */
    handleCartCheckout(event) {
        const cartId = event.currentTarget?.dataset?.cartId || '';
        // eslint-disable-next-line no-console
        console.log('[rich-message] cart checkout', { cartId });
        this.dispatchEvent(new CustomEvent('checkout', { detail: { cartId } }));
    }

    /**
     * Handles a click on a variant chip/tile inside a details card. Updates
     * the per-axis selection for that card and bumps `_tick` so the chip's
     * `is-selected` ring tracks the click on the next render.
     * @param {Event} event
     */
    handleVariantSelect(event) {
        const itemKey = event.currentTarget?.dataset?.itemKey;
        const axis = event.currentTarget?.dataset?.axis;
        const sku = event.currentTarget?.dataset?.sku;
        // eslint-disable-next-line no-console
        console.log('[rich-message] variant click', { itemKey, axis, sku });
        if (!itemKey || !axis || !sku) return;
        const state = this._state.get(itemKey);
        if (!state || state.selected[axis] === sku) return;
        this._state.set(itemKey, {
            ...state,
            selected: { ...state.selected, [axis]: sku },
        });
        this._tick++;
    }

    /**
     * Decrement the quantity for a details card; floored at 1.
     * @param {Event} event
     */
    handleQuantityDecrement(event) {
        const itemKey = event.currentTarget?.dataset?.itemKey;
        const state = this._state.get(itemKey);
        // eslint-disable-next-line no-console
        console.log('[rich-message] qty- click', { itemKey, currentQty: state?.quantity });
        if (!state || state.quantity <= 1) return;
        this._state.set(itemKey, { ...state, quantity: state.quantity - 1 });
        this._tick++;
    }

    /**
     * Increment the quantity for a details card. No upper bound — backend
     * cart limits are enforced on the server when the message is sent.
     * @param {Event} event
     */
    handleQuantityIncrement(event) {
        const itemKey = event.currentTarget?.dataset?.itemKey;
        const state = this._state.get(itemKey);
        // eslint-disable-next-line no-console
        console.log('[rich-message] qty+ click', { itemKey, currentQty: state?.quantity });
        if (!state) return;
        this._state.set(itemKey, { ...state, quantity: state.quantity + 1 });
        this._tick++;
    }

    /**
     * Fires the `addtocart` event for a details card, building the payload in
     * the same `{ quantity, productName, productId, variantDetails }` shape
     * that `c-dynamic-content-renderer#handleAddToCart` already consumes (and
     * already maps to a localized i18n message). For multi-axis cards, all
     * selected variant SKUs are joined with `+` so the agent's router can see
     * the full combo.
     * @param {Event} event
     */
    handleDetailsAddToCart(event) {
        const itemKey = event.currentTarget?.dataset?.itemKey;
        const raw = Array.isArray(this.items) ? this.items : [];
        const item = raw.find((i) => i && i.key === itemKey);
        if (!item) return;
        const state = this._state.get(itemKey) || { quantity: 1, selected: {} };

        const variantDetails = [];
        const variantSkus = [];
        (item.variantGroups || []).forEach((g) => {
            const selectedSku = state.selected[g.axis];
            const variant = (g.variants || []).find((v) => v.sku === selectedSku);
            if (variant) {
                variantDetails.push({ label: g.axisLabel || g.axis, displayName: variant.name });
                if (variant.sku) variantSkus.push(variant.sku);
            }
        });

        const productId = variantSkus.length > 0 ? variantSkus.join('+') : item.sku || '';
        const detail = {
            quantity: state.quantity,
            productName: item.name,
            productId,
            variantDetails,
        };
        // eslint-disable-next-line no-console
        console.log('[rich-message] add to cart', detail);
        this.dispatchEvent(new CustomEvent('addtocart', { detail }));
    }
}
