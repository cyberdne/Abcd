/**
 * Authentication middleware for the Advanced Telegram Bot
 * Handles user authentication and permission checking
 */

const { users } = require('../core/database');
const { ROLES, hasPermission } = require('../config/permissions');
const { logInfo, logError, logWarn } = require('../core/logger');
const config = require('../config/config');

/**
 * Setup authentication middleware
 * @param {Object} bot - Telegraf bot instance
 */
function setupMiddleware(bot) {
  bot.use(async (ctx, next) => {
    try {
      // Skip if not from a user
      if (!ctx.from) {
        return next();
      }
      
      const userId = ctx.from.id.toString();
      
      // Add user information to context
      ctx.user = await getOrCreateUser(ctx);
      
      // Check if user is banned
      if (ctx.user.role === ROLES.BANNED) {
        return ctx.reply('⛔ You are banned from using this bot.');
      }
      
      // For owner commands, check if user is owner
      const command = ctx.message && ctx.message.text && 
        ctx.message.text.startsWith('/') && 
        ctx.message.text.split(' ')[0].substring(1);
        
      // Add permissions check helper to context
      ctx.hasPermission = (feature) => hasPermission(ctx.user.role, feature);
      
      // Set owner if not set
      if (config.owner.id === '' && ctx.user.role === ROLES.OWNER) {
        config.owner.id = userId;
        config.owner.username = ctx.from.username || '';
        logInfo(`Owner set to ${userId} (${config.owner.username})`);
      }
      
      return next();
    } catch (error) {
      logError('Error in authentication middleware', error);
      return next();
    }
  });
  
  logInfo('Authentication middleware set up');
}

/**
 * Get or create a user in the database
 * @param {Object} ctx - Telegraf context
 * @returns {Promise<Object>} - User object
 */
async function getOrCreateUser(ctx) {
  const userId = ctx.from.id.toString();
  
  // Check if user exists
  let user = users.get(userId);
  
  if (!user) {
    // Create new user
    user = {
      id: userId,
      username: ctx.from.username || null,
      firstName: ctx.from.first_name || null,
      lastName: ctx.from.last_name || null,
      language: ctx.from.language_code || config.language.default,
      joinDate: new Date().toISOString(),
      role: isOwner(userId) ? ROLES.OWNER : ROLES.USER,
      lastActivity: new Date().toISOString()
    };
    
    await users.set(userId, user);
    logInfo(`New user registered: ${userId} (${user.username || 'no username'})`);
  } else {
    // Update user information
    const updates = {
      username: ctx.from.username || user.username,
      firstName: ctx.from.first_name || user.firstName,
      lastName: ctx.from.last_name || user.lastName,
      lastActivity: new Date().toISOString()
    };
    
    await users.set(userId, { ...user, ...updates });
  }
  
  return user;
}

/**
 * Check if a user is the bot owner
 * @param {string} userId - User ID
 * @returns {boolean} - Whether user is owner
 */
function isOwner(userId) {
  return config.owner.id === userId || config.owner.id === '';
}

/**
 * Middleware to check permission for a specific feature
 * @param {string} feature - Feature name
 * @returns {Function} - Middleware function
 */
function requirePermission(feature) {
  return async (ctx, next) => {
    try {
      if (!ctx.user) {
        ctx.user = await getOrCreateUser(ctx);
      }
      
      if (hasPermission(ctx.user.role, feature)) {
        return next();
      } else {
        logWarn(`Permission denied: User ${ctx.user.id} tried to access ${feature}`);
        return ctx.reply('⛔ You do not have permission to use this feature.');
      }
    } catch (error) {
      logError('Error in permission middleware', error);
      return ctx.reply('❌ An error occurred while checking permissions.');
    }
  };
}

module.exports = {
  setupMiddleware,
  requirePermission,
  getOrCreateUser,
  isOwner
};
