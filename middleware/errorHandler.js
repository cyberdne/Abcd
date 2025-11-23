/**
 * Error handling middleware for the Advanced Telegram Bot
 * Handles and logs errors that occur during request processing
 */

const { logError, analyzeProblem } = require('../core/logger');
const config = require('../config/config');

/**
 * Set up error handling middleware
 * @param {Object} bot - Telegraf bot instance
 */
function setupErrorHandler(bot) {
  bot.catch(async (err, ctx) => {
    try {
      // Log the error
      logError('Unhandled error in bot handler', err);
      
      // Get suggestion for fixing the issue
      const suggestion = analyzeProblem(err);
      
      // Create error details for owner
      const errorDetails = createErrorDetails(err, ctx, suggestion);
      
      // Notify the user that an error occurred
      await ctx.reply('❌ An error occurred while processing your request. The error has been logged.');
      
      // Send detailed error to log channel if configured
      if (config.owner.logChannel) {
        await bot.telegram.sendMessage(
          config.owner.logChannel,
          errorDetails,
          { parse_mode: 'HTML' }
        );
      }
      
      // Also notify owner directly if needed and different from log channel
      if (config.owner.id && config.owner.id !== config.owner.logChannel) {
        try {
          await bot.telegram.sendMessage(
            config.owner.id,
            `❌ <b>Bot Error</b>\n\nAn error occurred while handling a request. Check the log channel for details.`,
            { parse_mode: 'HTML' }
          );
        } catch (notifyErr) {
          // Ignore errors in notifying owner
        }
      }
    } catch (handlerErr) {
      // Last resort logging if error handler itself fails
      console.error('Error in error handler:', handlerErr);
    }
  });
}

/**
 * Create detailed error message
 * @param {Error} err - Error object
 * @param {Object} ctx - Telegraf context
 * @param {string} suggestion - Suggestion for fixing the issue
 * @returns {string} - Formatted error details
 */
function createErrorDetails(err, ctx, suggestion) {
  let details = '❌ <b>Bot Error Report</b>\n\n';
  
  // Error message and stack
  details += `<b>Error:</b> ${escapeHtml(err.message)}\n\n`;
  
  // User info
  if (ctx && ctx.from) {
    details += `<b>User:</b> ${ctx.from.id} (${ctx.from.username || 'No username'})\n`;
  }
  
  // Command or message that caused the error
  if (ctx && ctx.message) {
    if (ctx.message.text) {
      details += `<b>Message:</b> ${escapeHtml(ctx.message.text.substring(0, 100))}\n`;
    } else if (ctx.message.caption) {
      details += `<b>Caption:</b> ${escapeHtml(ctx.message.caption.substring(0, 100))}\n`;
    } else {
      details += `<b>Message:</b> [Non-text message]\n`;
    }
  } else if (ctx && ctx.callbackQuery) {
    details += `<b>Callback:</b> ${escapeHtml(ctx.callbackQuery.data.substring(0, 100))}\n`;
  }
  
  // Add timestamp
  details += `<b>Time:</b> ${new Date().toISOString()}\n\n`;
  
  // Add error stack (limited to avoid message size issues)
  if (err.stack) {
    const stackPreview = err.stack.split('\n').slice(0, 5).join('\n');
    details += `<b>Stack:</b>\n<pre>${escapeHtml(stackPreview)}</pre>\n\n`;
  }
  
  // Add suggestion
  if (suggestion) {
    details += `<b>Suggested Solution:</b>\n${escapeHtml(suggestion)}\n\n`;
  }
  
  return details;
}

/**
 * Escape HTML special characters
 * @param {string} text - Text to escape
 * @returns {string} - Escaped text
 */
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = {
  setupErrorHandler
};
