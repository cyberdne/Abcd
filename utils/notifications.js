/**
 * Notification utilities for the Advanced Telegram Bot
 * Provides functions to create different styles of notifications
 */

const { settings } = require('../core/database');
const { logError } = require('../core/logger');

// Notification style configurations
const notificationStyles = {
  emoji: {
    success: (message) => `✅ ${message}`,
    error: (message) => `❌ ${message}`,
    warning: (message) => `⚠️ ${message}`,
    info: (message) => `ℹ️ ${message}`,
    update: (message) => `🔄 ${message}`,
    prayer: (message) => `🕌 ${message}`,
    broadcast: (message) => `📣 ${message}`,
    user: (message) => `👤 ${message}`,
    settings: (message) => `⚙️ ${message}`,
    feature: (message) => `🔧 ${message}`,
  },
  
  text: {
    success: (message) => `SUCCESS: ${message}`,
    error: (message) => `ERROR: ${message}`,
    warning: (message) => `WARNING: ${message}`,
    info: (message) => `INFO: ${message}`,
    update: (message) => `UPDATE: ${message}`,
    prayer: (message) => `PRAYER: ${message}`,
    broadcast: (message) => `BROADCAST: ${message}`,
    user: (message) => `USER: ${message}`,
    settings: (message) => `SETTINGS: ${message}`,
    feature: (message) => `FEATURE: ${message}`,
  },
  
  minimal: {
    success: (message) => message,
    error: (message) => message,
    warning: (message) => message,
    info: (message) => message,
    update: (message) => message,
    prayer: (message) => message,
    broadcast: (message) => message,
    user: (message) => message,
    settings: (message) => message,
    feature: (message) => message,
  },
  
  detailed: {
    success: (message) => `✅ SUCCESS\n\n${message}\n\n${new Date().toLocaleString()}`,
    error: (message) => `❌ ERROR\n\n${message}\n\n${new Date().toLocaleString()}`,
    warning: (message) => `⚠️ WARNING\n\n${message}\n\n${new Date().toLocaleString()}`,
    info: (message) => `ℹ️ INFORMATION\n\n${message}\n\n${new Date().toLocaleString()}`,
    update: (message) => `🔄 UPDATE\n\n${message}\n\n${new Date().toLocaleString()}`,
    prayer: (message) => `🕌 PRAYER TIME\n\n${message}\n\n${new Date().toLocaleString()}`,
    broadcast: (message) => `📣 BROADCAST\n\n${message}\n\n${new Date().toLocaleString()}`,
    user: (message) => `👤 USER NOTICE\n\n${message}\n\n${new Date().toLocaleString()}`,
    settings: (message) => `⚙️ SETTINGS\n\n${message}\n\n${new Date().toLocaleString()}`,
    feature: (message) => `🔧 FEATURE\n\n${message}\n\n${new Date().toLocaleString()}`,
  }
};

/**
 * Get the current notification style
 * @returns {Object} - Notification style functions
 */
function getCurrentStyle() {
  try {
    const currentStyle = settings.get('notificationStyle') || 'emoji';
    return notificationStyles[currentStyle] || notificationStyles.emoji;
  } catch (error) {
    logError('Error getting notification style', error);
    return notificationStyles.emoji;
  }
}

/**
 * Create a success notification
 * @param {string} message - Notification message
 * @returns {string} - Formatted notification
 */
function successNotification(message) {
  return getCurrentStyle().success(message);
}

/**
 * Create an error notification
 * @param {string} message - Notification message
 * @returns {string} - Formatted notification
 */
function errorNotification(message) {
  return getCurrentStyle().error(message);
}

/**
 * Create a warning notification
 * @param {string} message - Notification message
 * @returns {string} - Formatted notification
 */
function warningNotification(message) {
  return getCurrentStyle().warning(message);
}

/**
 * Create an info notification
 * @param {string} message - Notification message
 * @returns {string} - Formatted notification
 */
function infoNotification(message) {
  return getCurrentStyle().info(message);
}

/**
 * Create an update notification
 * @param {string} message - Notification message
 * @returns {string} - Formatted notification
 */
function updateNotification(message) {
  return getCurrentStyle().update(message);
}

/**
 * Create a prayer notification
 * @param {string} message - Notification message
 * @returns {string} - Formatted notification
 */
function prayerNotification(message) {
  return getCurrentStyle().prayer(message);
}

/**
 * Create a broadcast notification
 * @param {string} message - Notification message
 * @returns {string} - Formatted notification
 */
function broadcastNotification(message) {
  return getCurrentStyle().broadcast(message);
}

/**
 * Create a user notification
 * @param {string} message - Notification message
 * @returns {string} - Formatted notification
 */
function userNotification(message) {
  return getCurrentStyle().user(message);
}

/**
 * Create a settings notification
 * @param {string} message - Notification message
 * @returns {string} - Formatted notification
 */
function settingsNotification(message) {
  return getCurrentStyle().settings(message);
}

/**
 * Create a feature notification
 * @param {string} message - Notification message
 * @returns {string} - Formatted notification
 */
function featureNotification(message) {
  return getCurrentStyle().feature(message);
}

/**
 * Send a notification to a user with callback confirmation
 * @param {Object} ctx - Telegraf context
 * @param {string} message - Notification message
 * @param {string} type - Notification type
 * @returns {Promise<Object>} - Sent message
 */
async function sendNotification(ctx, message, type = 'info') {
  try {
    const notificationFunctions = {
      success: successNotification,
      error: errorNotification,
      warning: warningNotification,
      info: infoNotification,
      update: updateNotification,
      prayer: prayerNotification,
      broadcast: broadcastNotification,
      user: userNotification,
      settings: settingsNotification,
      feature: featureNotification,
    };
    
    const formatter = notificationFunctions[type] || infoNotification;
    return await ctx.reply(formatter(message));
  } catch (error) {
    logError('Error sending notification', error);
    throw error;
  }
}

/**
 * Send a notification with callback asking for confirmation
 * @param {Object} ctx - Telegraf context
 * @param {string} message - Notification message
 * @param {string} confirmCallback - Confirm button callback data
 * @param {string} cancelCallback - Cancel button callback data
 * @param {string} type - Notification type
 * @returns {Promise<Object>} - Sent message
 */
async function sendConfirmationNotification(ctx, message, confirmCallback, cancelCallback, type = 'warning') {
  try {
    const { inlineKeyboard, confirmButton, cancelButton, row } = require('./buttons');
    const notificationFunctions = {
      success: successNotification,
      error: errorNotification,
      warning: warningNotification,
      info: infoNotification,
      update: updateNotification,
      prayer: prayerNotification,
      broadcast: broadcastNotification,
      user: userNotification,
      settings: settingsNotification,
      feature: featureNotification,
    };
    
    const formatter = notificationFunctions[type] || warningNotification;
    
    return await ctx.reply(formatter(message), {
      reply_markup: inlineKeyboard(
        row(
          confirmButton('Confirm', confirmCallback),
          cancelButton('Cancel', cancelCallback)
        )
      )
    });
  } catch (error) {
    logError('Error sending confirmation notification', error);
    throw error;
  }
}

/**
 * Get all available notification styles
 * @returns {string[]} - Available notification styles
 */
function getAvailableStyles() {
  return Object.keys(notificationStyles);
}

/**
 * Set the current notification style
 * @param {string} style - Notification style name
 * @returns {boolean} - Whether the style was set successfully
 */
async function setNotificationStyle(style) {
  try {
    if (!notificationStyles[style]) {
      return false;
    }
    
    await settings.set('notificationStyle', style);
    return true;
  } catch (error) {
    logError('Error setting notification style', error);
    return false;
  }
}

module.exports = {
  successNotification,
  errorNotification,
  warningNotification,
  infoNotification,
  updateNotification,
  prayerNotification,
  broadcastNotification,
  userNotification,
  settingsNotification,
  featureNotification,
  sendNotification,
  sendConfirmationNotification,
  getAvailableStyles,
  setNotificationStyle
};
