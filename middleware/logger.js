/**
 * Logging middleware for the Advanced Telegram Bot
 * Logs incoming messages and actions for monitoring and debugging
 */

const { logInfo, logDebug } = require('../core/logger');

/**
 * Set up logging middleware
 * @param {Object} bot - Telegraf bot instance
 */
function setupLoggingMiddleware(bot) {
  bot.use(async (ctx, next) => {
    // Log the incoming update
    const updateType = getUpdateType(ctx);
    const user = ctx.from ? formatUser(ctx.from) : 'Unknown';
    
    if (updateType === 'message' && ctx.message.text) {
      logInfo(`Received message from ${user}: ${ctx.message.text}`);
    } else if (updateType === 'callback_query') {
      logInfo(`Received callback from ${user}: ${ctx.callbackQuery.data}`);
    } else {
      logInfo(`Received ${updateType} from ${user}`);
    }
    
    // Log detailed update for debugging if needed
    logDebug('Update details', {
      updateType,
      from: ctx.from,
      updateSubtype: getUpdateSubtype(ctx)
    });
    
    // Measure response time
    const start = Date.now();
    await next();
    const responseTime = Date.now() - start;
    
    logDebug(`Response time: ${responseTime}ms`);
  });
}

/**
 * Get update type from context
 * @param {Object} ctx - Telegraf context
 * @returns {string} - Update type
 */
function getUpdateType(ctx) {
  const update = ctx.update;
  
  if (update.message) return 'message';
  if (update.edited_message) return 'edited_message';
  if (update.callback_query) return 'callback_query';
  if (update.inline_query) return 'inline_query';
  if (update.poll) return 'poll';
  if (update.poll_answer) return 'poll_answer';
  
  return 'unknown';
}

/**
 * Get update subtype from context
 * @param {Object} ctx - Telegraf context
 * @returns {string} - Update subtype
 */
function getUpdateSubtype(ctx) {
  const update = ctx.update;
  
  if (update.message) {
    if (update.message.text && update.message.text.startsWith('/')) return 'command';
    if (update.message.text) return 'text';
    if (update.message.photo) return 'photo';
    if (update.message.video) return 'video';
    if (update.message.document) return 'document';
    if (update.message.sticker) return 'sticker';
    if (update.message.location) return 'location';
    return 'other_message';
  }
  
  if (update.callback_query) {
    return 'button_click';
  }
  
  return 'other';
}

/**
 * Format user information for logging
 * @param {Object} user - Telegram user object
 * @returns {string} - Formatted user string
 */
function formatUser(user) {
  const id = user.id;
  const username = user.username ? `@${user.username}` : 'no username';
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  
  return `${name} (${id}, ${username})`;
}

module.exports = {
  setupLoggingMiddleware
};
