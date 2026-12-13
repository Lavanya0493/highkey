// Highkey only uses local reminders (date check-in), not push notifications.
// expo-notifications adds the push entitlement, which the App Store profile doesn't have, so remove it.
const { withEntitlementsPlist } = require('expo/config-plugins');
module.exports = (config) => {
  if (config.ios && config.ios.entitlements) delete config.ios.entitlements['aps-environment'];
  return withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
};
