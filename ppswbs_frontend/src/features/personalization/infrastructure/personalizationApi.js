const ME = '/api/v1/members/me';

// Every personalization call explains its own refusal (a hidden strip, a quiet hook, an inline message), so a 403
// never sends the Member away from the page they are on (015 ui-flow, FE-DESIGN-0006).
const quiet = { suppressAccessDenied: true };

/**
 * 015 personalization API (contracts/personalization-api.openapi.yaml). The Member always comes from the session
 * token; no call sends a member ID. Nothing is cached on the client.
 */
export function personalizationApi(request) {
  return {
    getSetting: () => request(`${ME}/personalization-settings`, quiet),
    /** state: 'ON' | 'OFF' */
    updateSetting: state => request(`${ME}/personalization-settings`, { ...quiet, method: 'PUT', body: { state } }),
    /** productId: the public product ID string from GET /products. Always 204 for a Member. */
    recordView: productId => request(`${ME}/product-views`, { ...quiet, method: 'POST', body: { productId: String(productId) } }),
    deleteViews: () => request(`${ME}/product-views`, { ...quiet, method: 'DELETE' }),
    listRecommendations: () => request(`${ME}/product-recommendations`, quiet),
    /** Category IDs (strings), highest interest first; empty when personalization is not ON. */
    listCategoryInterests: () => request(`${ME}/category-interests`, quiet),
  };
}
