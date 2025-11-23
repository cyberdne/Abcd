/**
 * Rate limit configuration feature for the Advanced Telegram Bot
 * Allows administrators to configure rate limiting settings
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, menuButton, backButton } = require('../../utils/buttons');
const { requirePermission } = require('../../middleware/auth');
const { sendNotification } = require('../../utils/notifications');
const { updateRateLimitConfig, getRateLimitConfig } = require('../../middleware/rateLimit');
const { users } = require('../../core/database');

/**
 * Initialize the rate limit configuration feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing rate limit configuration feature');
    
    // Rate limit command
    bot.command('ratelimit', requirePermission('configureRateLimit'), async (ctx) => {
      await showRateLimitConfig(ctx);
    });
    
    // Handle rate limit callback queries
    bot.action(/^ratelimit(?::(.+))?$/, requirePermission('configureRateLimit'), async (ctx) => {
      const action = ctx.match[1];
      
      if (!action || action === 'config') {
        await showRateLimitConfig(ctx);
      } else if (action === 'toggle') {
        await toggleRateLimit(ctx);
      } else if (action.startsWith('window:')) {
        await setRateLimitWindow(ctx, action.split(':')[1]);
      } else if (action.startsWith('max:')) {
        await setRateLimitMax(ctx, action.split(':')[1]);
      } else if (action === 'message') {
        await promptRateLimitMessage(ctx);
      }
      
      await ctx.answerCbQuery();
    });
    
    // Handle rate limit message input
    bot.on('text', async (ctx, next) => {
      const userId = ctx.from.id.toString();
      const user = users.get(userId);
      
      if (user && user.state === 'ratelimit:message') {
        await processRateLimitMessage(ctx, ctx.message.text);
        return;
      }
      
      return next();
    });
    
    logInfo('Rate limit configuration feature initialized');
  } catch (error) {
    logError('Failed to initialize rate limit configuration feature', error);
  }
}

/**
 * Show rate limit configuration
 * @param {Object} ctx - Telegraf context
 */
async function showRateLimitConfig(ctx) {
  try {
    const config = getRateLimitConfig();
    
    const message = `
⚡ *Rate Limit Configuration*

Control how frequently users can interact with the bot to prevent spam.

*Current Settings:*
• Status: ${config.enabled ? '✅ Enabled' : '❌ Disabled'}
• Time Window: ${config.windowMs / 1000} seconds
• Max Requests: ${config.max} per window
• Message: "${config.message}"

*Actions:*
• Toggle Status - Enable or disable rate limiting
• Set Time Window - Change the time period for rate limiting
• Set Max Requests - Change how many requests are allowed
• Set Message - Change the message shown when rate limited
`;

    // Window options (in seconds)
    const windowOptions = [
      menuButton('15s', 'ratelimit:window:15000'),
      menuButton('30s', 'ratelimit:window:30000'),
      menuButton('60s', 'ratelimit:window:60000'),
      menuButton('120s', 'ratelimit:window:120000')
    ];
    
    // Max requests options
    const maxOptions = [
      menuButton('10', 'ratelimit:max:10'),
      menuButton('20', 'ratelimit:max:20'),
      menuButton('30', 'ratelimit:max:30'),
      menuButton('50', 'ratelimit:max:50')
    ];
    
    const rateLimitMenu = inlineKeyboard(
      [menuButton(config.enabled ? '❌ Disable Rate Limiting' : '✅ Enable Rate Limiting', 'ratelimit:toggle')],
      [menuButton('⏱️ Set Time Window', '')],
      windowOptions.slice(0, 2),
      windowOptions.slice(2, 4),
      [menuButton('🔢 Set Max Requests', '')],
      maxOptions.slice(0, 2),
      maxOptions.slice(2, 4),
      [menuButton('💬 Set Rate Limit Message', 'ratelimit:message')],
      [backButton('Back to Admin Panel', 'menu:admin')]
    );
    
    if (ctx.callbackQuery) {
      await ctx.editMessageText(message, {
        parse_mode: 'Markdown',
        reply_markup: rateLimitMenu
      });
    } else {
      await ctx.reply(message, {
        parse_mode: 'Markdown',
        reply_markup: rateLimitMenu
      });
    }
  } catch (error) {
    logError('Error showing rate limit configuration', error);
    await sendNotification(ctx, 'Error showing rate limit configuration. Please try again later.', 'error');
  }
}

/**
 * Toggle rate limiting
 * @param {Object} ctx - Telegraf context
 */
async function toggleRateLimit(ctx) {
  try {
    const config = getRateLimitConfig();
    
    // Toggle enabled status
    const newConfig = await updateRateLimitConfig({
      enabled: !config.enabled
    });
    
    await sendNotification(
      ctx,
      `Rate limiting ${newConfig.enabled ? 'enabled' : 'disabled'}.`,
      'success'
    );
    
    // Show updated configuration
    await showRateLimitConfig(ctx);
  } catch (error) {
    logError('Error toggling rate limit', error);
    await sendNotification(ctx, 'Error updating rate limit configuration. Please try again later.', 'error');
  }
}

/**
 * Set rate limit window
 * @param {Object} ctx - Telegraf context
 * @param {string} windowMs - Window in milliseconds
 */
async function setRateLimitWindow(ctx, windowMs) {
  try {
    // Parse window value
    const window = parseInt(windowMs, 10);
    
    if (isNaN(window) || window <= 0) {
      return sendNotification(ctx, 'Invalid time window value.', 'error');
    }
    
    // Update config
    await updateRateLimitConfig({
      windowMs: window
    });
    
    await sendNotification(
      ctx,
      `Rate limit time window set to ${window / 1000} seconds.`,
      'success'
    );
    
    // Show updated configuration
    await showRateLimitConfig(ctx);
  } catch (error) {
    logError('Error setting rate limit window', error);
    await sendNotification(ctx, 'Error updating rate limit window. Please try again later.', 'error');
  }
}

/**
 * Set maximum rate limit requests
 * @param {Object} ctx - Telegraf context
 * @param {string} max - Maximum requests
 */
async function setRateLimitMax(ctx, max) {
  try {
    // Parse max value
    const maxRequests = parseInt(max, 10);
    
    if (isNaN(maxRequests) || maxRequests <= 0) {
      return sendNotification(ctx, 'Invalid maximum requests value.', 'error');
    }
    
    // Update config
    await updateRateLimitConfig({
      max: maxRequests
    });
    
    await sendNotification(
      ctx,
      `Maximum rate limit requests set to ${maxRequests}.`,
      'success'
    );
    
    // Show updated configuration
    await showRateLimitConfig(ctx);
  } catch (error) {
    logError('Error setting maximum rate limit requests', error);
    await sendNotification(ctx, 'Error updating maximum requests. Please try again later.', 'error');
  }
}

/**
 * Prompt for rate limit message
 * @param {Object} ctx - Telegraf context
 */
async function promptRateLimitMessage(ctx) {
  try {
    const userId = ctx.from.id.toString();
    const config = getRateLimitConfig();
    
    // Update user state
    await users.set(userId, {
      state: 'ratelimit:message'
    });
    
    await ctx.editMessageText(
      `💬 *Set Rate Limit Message*\n\nCurrent message:\n"${config.message}"\n\nPlease enter the new message to show when a user is rate limited:`,
      {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [backButton('Cancel', 'ratelimit:config')]
        )
      }
    );
  } catch (error) {
    logError('Error prompting for rate limit message', error);
    await sendNotification(ctx, 'Error processing rate limit message request. Please try again later.', 'error');
  }
}

/**
 * Process rate limit message
 * @param {Object} ctx - Telegraf context
 * @param {string} message - Rate limit message
 */
async function processRateLimitMessage(ctx, message) {
  try {
    const userId = ctx.from.id.toString();
    
    // Clear user state
    await users.set(userId, {
      state: null
    });
    
    // Update config
    await updateRateLimitConfig({
      message
    });
    
    await sendNotification(
      ctx,
      'Rate limit message updated.',
      'success'
    );
    
    // Show updated configuration
    await showRateLimitConfig(ctx);
  } catch (error) {
    logError('Error processing rate limit message', error);
    await sendNotification(ctx, 'Error updating rate limit message. Please try again later.', 'error');
  }
}

module.exports = {
  init,
  showRateLimitConfig
};
