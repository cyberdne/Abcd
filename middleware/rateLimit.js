/**
 * Rate limiting middleware for the Advanced Telegram Bot
 * Prevents spam and abuse by limiting request frequency
 */

const { logWarn } = require('../core/logger');
const config = require('../config/config');
const { settings } = require('../core/database');

// Rate limit storage (in-memory)
const userRateLimits = new Map();
const commandRateLimits = new Map();

/**
 * Set up rate limiting middleware
 * @param {Object} bot - Telegraf bot instance
 */
function setupRateLimiting(bot) {
  bot.use(async (ctx, next) => {
    if (!config.rateLimit.enabled) {
      return next();
    }
    
    // Skip if not from a user
    if (!ctx.from) {
      return next();
    }
    
    const userId = ctx.from.id.toString();
    
    // Skip rate limiting for owner
    if (userId === config.owner.id) {
      return next();
    }
    
    // Check if user is rate limited
    if (isUserRateLimited(userId)) {
      logWarn(`Rate limit exceeded for user ${userId}`);
      return ctx.reply(config.rateLimit.message);
    }
    
    // Check if it's a command and if command is rate limited
    if (ctx.message && ctx.message.text && ctx.message.text.startsWith('/')) {
      const command = ctx.message.text.split(' ')[0].substring(1);
      
      if (isCommandRateLimited(userId, command)) {
        logWarn(`Command rate limit exceeded for user ${userId}, command: ${command}`);
        return ctx.reply(`⚠️ You're using the /${command} command too frequently. Please wait a moment.`);
      }
      
      // Record command usage
      recordCommandUsage(userId, command);
    }
    
    // Record user request
    recordUserRequest(userId);
    
    return next();
  });
}

/**
 * Check if a user is rate limited
 * @param {string} userId - User ID
 * @returns {boolean} - Whether user is rate limited
 */
function isUserRateLimited(userId) {
  const now = Date.now();
  const windowMs = config.rateLimit.windowMs;
  const maxRequests = config.rateLimit.max;
  
  // Get user's request history
  const userHistory = userRateLimits.get(userId) || [];
  
  // Filter out old requests
  const recentRequests = userHistory.filter(time => now - time < windowMs);
  
  // Update user history
  userRateLimits.set(userId, recentRequests);
  
  // Check if user has exceeded rate limit
  return recentRequests.length >= maxRequests;
}

/**
 * Record a user request
 * @param {string} userId - User ID
 */
function recordUserRequest(userId) {
  const now = Date.now();
  
  // Get user's request history
  const userHistory = userRateLimits.get(userId) || [];
  
  // Add current request
  userHistory.push(now);
  
  // Update user history
  userRateLimits.set(userId, userHistory);
}

/**
 * Check if a command is rate limited for a user
 * @param {string} userId - User ID
 * @param {string} command - Command name
 * @returns {boolean} - Whether command is rate limited
 */
function isCommandRateLimited(userId, command) {
  const now = Date.now();
  const commandKey = `${userId}:${command}`;
  const commandWindow = 5000; // 5 seconds between same command
  
  // Get command history
  const lastUsage = commandRateLimits.get(commandKey);
  
  // If command was never used or used long time ago, it's not limited
  if (!lastUsage || now - lastUsage > commandWindow) {
    return false;
  }
  
  return true;
}

/**
 * Record a command usage
 * @param {string} userId - User ID
 * @param {string} command - Command name
 */
function recordCommandUsage(userId, command) {
  const now = Date.now();
  const commandKey = `${userId}:${command}`;
  
  // Record command usage time
  commandRateLimits.set(commandKey, now);
}

/**
 * Update rate limit configuration
 * @param {Object} newConfig - New rate limit configuration
 * @returns {Object} - Updated configuration
 */
async function updateRateLimitConfig(newConfig) {
  try {
    const rateLimit = {
      ...config.rateLimit,
      ...newConfig
    };
    
    // Update config
    config.rateLimit = rateLimit;
    
    // Update settings
    await settings.set('rateLimit', rateLimit);
    
    // Clear rate limit data
    userRateLimits.clear();
    commandRateLimits.clear();
    
    return rateLimit;
  } catch (error) {
    throw error;
  }
}

/**
 * Get current rate limit configuration
 * @returns {Object} - Rate limit configuration
 */
function getRateLimitConfig() {
  return config.rateLimit;
}

module.exports = {
  setupRateLimiting,
  updateRateLimitConfig,
  getRateLimitConfig
};
