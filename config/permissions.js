/**
 * Permission configuration for the Advanced Telegram Bot
 * Defines which roles can access which features
 */

// Role definitions
const ROLES = {
  OWNER: 'owner',
  USER: 'user',
  BANNED: 'banned'
};

// Feature permissions
const permissions = {
  // Core features
  viewMenu: [ROLES.OWNER, ROLES.USER],
  viewHelp: [ROLES.OWNER, ROLES.USER],
  
  // User features
  updateProfile: [ROLES.OWNER, ROLES.USER],
  viewPrayerSchedule: [ROLES.OWNER, ROLES.USER],
  changeLanguage: [ROLES.OWNER, ROLES.USER],
  
  // Admin features
  broadcastMessage: [ROLES.OWNER],
  manageUsers: [ROLES.OWNER],
  checkBotStatus: [ROLES.OWNER],
  updateBot: [ROLES.OWNER],
  configureRateLimit: [ROLES.OWNER],
  manageFeatures: [ROLES.OWNER],
  
  // Bot settings
  changeBotSettings: [ROLES.OWNER],
  configureButtons: [ROLES.OWNER],
  configureNotifications: [ROLES.OWNER],
  configureMenuLayout: [ROLES.OWNER],
  
  // Prayer settings
  configurePrayers: [ROLES.OWNER],
  
  // System
  viewLogs: [ROLES.OWNER]
};

/**
 * Check if a user with given role has permission for a feature
 * @param {string} role - User role
 * @param {string} feature - Feature name
 * @returns {boolean} - Whether user has permission
 */
function hasPermission(role, feature) {
  if (!permissions[feature]) {
    return false;
  }
  
  return permissions[feature].includes(role);
}

module.exports = {
  ROLES,
  permissions,
  hasPermission
};
