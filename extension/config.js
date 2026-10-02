// Seller settings. Fill these in from your Lemon Squeezy dashboard before publishing.
// While storeId is null, licensing is OFF (the sender works for free and shows a warning),
// and the "Publish extension" GitHub Action refuses to publish.
window.BULKWA_CONFIG = {
  // Settings → Stores: the number shown as your store ID
  storeId: null,
  // Products → your subscription product → the product ID (a number). Keys from any other
  // product are rejected. Leave empty to accept every product in your store.
  productIds: [],
  // Products → your subscription product → Share: the checkout link customers buy from
  checkoutUrl: '',
  // Where customers manage or renew their subscription
  manageUrl: 'https://app.lemonsqueezy.com/my-orders',
};
