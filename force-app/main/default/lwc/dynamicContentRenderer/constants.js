/*
 * Copyright (c) 2025, salesforce.com, inc.
 * All rights reserved.
 * SPDX-License-Identifier: Apache-2.0
 * For full license text, see the LICENSE file in the repo
 * root or https://opensource.org/licenses/apache-2-0/
 */

// --- Message Content Constants ---
export const MESSAGE_CONTENT_CLASS = 'embedded-messaging-message-content';

// --- Participant Type Constants ---
export const ENDUSER = 'EndUser';
export const AGENT = 'Agent';
export const CHATBOT = 'Chatbot';
export const PARTICIPANT_TYPES = Object.freeze([ENDUSER, AGENT, CHATBOT]);

// --- Content Type Constants ---
export const CONTENT_TYPES = Object.freeze({
    PRODUCT_RECOMMENDATIONS: 'B2CProductSearchActionResultsRepresentation',
    PRODUCT_DETAILS: 'B2CMultipleProductDetailsRepresentation',
    CART_SUMMARY: 'B2CCartSummaryRepresentation',
    ORDER_CONFIRMATION: 'B2COrderConfirmationDetails',
    ORDER_COMPLETED: 'orderCompleted',
    CONV_CONTEXT_QUESTIONS: 'B2CConvContextQuestionRepresentation',
    // Free-form list of typed components (markdown, products, ...) with an
    // optional trailing list of suggestions. Detected by shape (no className).
    RICH_COMPONENT_LIST: 'richComponentList',
});

// --- Rich Component List Item Types ---
// Per-item discriminators for the RICH_COMPONENT_LIST payload's `components` array.
export const RICH_COMPONENT_TYPES = Object.freeze({
    MARKDOWN: 'markdown',
    PRODUCTS: 'products',
    // A standalone product card emitted by the agent as an inline `<details>`
    // tag. Carries product info (name, price, sku → image), an optional bullet
    // feature list, and zero-or-more variant axes (color/shade swatches, size
    // tiles, etc.). The leaf renderer also owns a quantity stepper and an
    // Add-to-Cart button that bubble back through `handleAddToCart`.
    DETAILS: 'details',
});

// --- Variant Axis Render Style ---
// Maps the `<variant_group name="...">` axis to one of three visual treatments
// in the details card. Used by both the data processor (sets boolean flags on
// the variant group) and the leaf template (which switches on those flags).
export const VARIANT_AXIS_STYLE = Object.freeze({
    // Round color chips painted with the variant `color` hex.
    SWATCH_AXES: Object.freeze(['color', 'shade']),
    // Square tiles showing the variant `name` (e.g. "60ml", "Mini 1.2g").
    SQUARE_TILE_AXES: Object.freeze(['size', 'length', 'volume']),
    // Everything else (scent, finish, style, ...) renders as a wider label tile.
});

// --- Rich Component List Image URL Construction ---
// To minimize tokens on the wire, the agent emits only a bare product SKU id
// (e.g. "s2536308") in the `<p img="...">` attribute. We wrap it with the
// hard-coded Sephora CDN prefix/suffix below to form the displayable URL.
// Centralized here so a future CDN swap is a one-line change.
export const RICH_IMG_URL_PREFIX = 'https://www.sephora.com/productimages/sku/';
export const RICH_IMG_URL_SUFFIX = '-main-zoom.jpg';

// --- Component Configuration Mapping ---
export const CONTENT_TYPE_COMPONENT_MAP = Object.freeze({
    [CONTENT_TYPES.PRODUCT_RECOMMENDATIONS]: {
        componentName: 'c-product-search-recommendations',
        dataProcessor: 'processProductRecommendations',
        eventHandlers: ['onaddtocart', 'onselectcategory', 'onshowproduct', 'onselectoption'],
    },
    [CONTENT_TYPES.PRODUCT_DETAILS]: {
        componentName: 'c-product-details',
        dataProcessor: 'processProductDetails',
        eventHandlers: ['onaddtocart'],
    },
    [CONTENT_TYPES.CART_SUMMARY]: {
        componentName: 'c-cart-summary',
        dataProcessor: 'processCartSummary',
        eventHandlers: ['oncheckout'],
    },
    [CONTENT_TYPES.ORDER_CONFIRMATION]: {
        componentName: 'c-summary-details',
        dataProcessor: 'processOrderConfirmation',
        eventHandlers: [],
    },
    [CONTENT_TYPES.RICH_COMPONENT_LIST]: {
        componentName: 'c-rich-message-renderer',
        dataProcessor: 'processRichComponentList',
        eventHandlers: ['onselectproduct', 'onselectsuggestion', 'onaddtocart'],
    },
});

// --- Default Configuration for Rich Text ---
export const DEFAULT_RICH_TEXT_CONFIG = Object.freeze({
    componentName: 'lightning-formatted-rich-text',
    dataProcessor: null, // Rich text content doesn't need data processing
    eventHandlers: [],
});

// --- Payment Method Mapping ---
export const PAYMENT_METHOD_MAP = {
    applepay: 'Apple Pay',
    googlepay: 'Google Pay',
};

// --- Suggested Actions Constants ---
// Defines the types of suggested actions that can be presented to users.
export const SUGGESTED_ACTIONS_TYPES = Object.freeze({
    QUESTION: 'QUESTION_WITH_ANSWERS',
    FOLLOWUP_QUESTION: 'FOLLOWUP_QUESTION',
});

// --- Suggested Actions Options Types Constants ---
// Defines the types of options within each action
export const SUGGESTED_ACTIONS_OPTIONS_TYPES = Object.freeze({
    UTTERANCE_SUGGESTION: 'UTTERANCE_SUGGESTIONS',
});
