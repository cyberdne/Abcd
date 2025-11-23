/**
 * Advanced logging system for the Telegram bot
 * Handles console logging, file logging, and Telegram channel logging
 */

const fs = require('fs').promises;
const path = require('path');
const config = require('../config/config');
const { format } = require('util');

// Log levels
const LOG_LEVELS = {
  DEBUG: { value: 0, color: '\x1b[34m', emoji: '🔍' }, // Blue
  INFO: { value: 1, color: '\x1b[32m', emoji: 'ℹ️' },  // Green
  WARN: { value: 2, color: '\x1b[33m', emoji: '⚠️' },  // Yellow
  ERROR: { value: 3, color: '\x1b[31m', emoji: '❌' },  // Red
  CRITICAL: { value: 4, color: '\x1b[35m', emoji: '🚨' } // Purple
};

const RESET_COLOR = '\x1b[0m';
let bot = null;
let logFilePath = path.join(__dirname, '../data/logs');

/**
 * Initialize the logging system
 */
async function initLogger() {
  // Ensure log directory exists
  try {
    await fs.mkdir(logFilePath, { recursive: true });
  } catch (err) {
    if (err.code !== 'EEXIST') console.error('Failed to create log directory:', err);
  }
}

/**
 * Setup error logging with Telegram bot
 * @param {Object} botInstance - Telegraf bot instance
 */
function setupErrorLogging(botInstance) {
  bot = botInstance;
}

/**
 * Format a log message
 * @param {string} level - Log level
 * @param {string} message - Log message
 * @param {Object} data - Additional data to log
 * @returns {string} - Formatted log message
 */
function formatLogMessage(level, message, data = null) {
  const timestamp = new Date().toISOString();
  const levelInfo = LOG_LEVELS[level];
  
  let formattedMessage = `[${timestamp}] [${level}] ${message}`;
  
  if (data) {
    if (data instanceof Error) {
      formattedMessage += `\n${data.stack || data.message}`;
    } else if (typeof data === 'object') {
      try {
        formattedMessage += `\n${JSON.stringify(data, null, 2)}`;
      } catch (err) {
        formattedMessage += `\n${format(data)}`;
      }
    } else {
      formattedMessage += `\n${format(data)}`;
    }
  }
  
  return {
    console: `${levelInfo.color}${formattedMessage}${RESET_COLOR}`,
    file: formattedMessage,
    telegram: `${levelInfo.emoji} <b>[${level}]</b> ${message}`
      + (data ? `\n<pre>${typeof data === 'object' 
        ? JSON.stringify(data, null, 2).substring(0, 800) 
        : String(data).substring(0, 800)}</pre>` : '')
  };
}

/**
 * Log a message
 * @param {string} level - Log level
 * @param {string} message - Log message
 * @param {Object} data - Additional data to log
 */
async function log(level, message, data = null) {
  if (!LOG_LEVELS[level]) {
    level = 'INFO';
  }
  
  const { console: consoleMessage, file: fileMessage, telegram: telegramMessage } = 
    formatLogMessage(level, message, data);
  
  // Console log
  console.log(consoleMessage);
  
  try {
    // File log
    const today = new Date().toISOString().split('T')[0];
    const logFile = path.join(logFilePath, `${today}.log`);
    await fs.appendFile(logFile, fileMessage + '\n');
    
    // Send to Telegram if it's important enough and we have a bot and channel
    if (LOG_LEVELS[level].value >= LOG_LEVELS.WARN.value && 
        bot && config.owner.logChannel) {
      try {
        await bot.telegram.sendMessage(
          config.owner.logChannel,
          telegramMessage,
          { parse_mode: 'HTML' }
        );
      } catch (err) {
        console.error('Failed to send log to Telegram:', err.message);
      }
    }
  } catch (err) {
    console.error('Failed to write log to file:', err);
  }
}

// Convenience logging functions
const logDebug = (message, data) => log('DEBUG', message, data);
const logInfo = (message, data) => log('INFO', message, data);
const logWarn = (message, data) => log('WARN', message, data);
const logError = (message, data) => log('ERROR', message, data);
const logCritical = (message, data) => log('CRITICAL', message, data);

/**
 * Analyze error and suggest solutions
 * @param {Error} error - Error object
 * @returns {string} - Suggested solution
 */
function analyzeProblem(error) {
  // Common error patterns and solutions
  const errorPatterns = [
    {
      pattern: /ETELEGRAM: 400 Bad Request: chat not found/i,
      solution: "The specified chat ID doesn't exist or the bot doesn't have access to it. Check your chat ID and ensure the bot is a member of the chat."
    },
    {
      pattern: /ETELEGRAM: 401 Unauthorized/i,
      solution: "The bot token is invalid. Please check your bot token and try again."
    },
    {
      pattern: /ETELEGRAM: 403 Forbidden: bot was blocked by the user/i,
      solution: "The user has blocked the bot. The bot cannot send messages to this user."
    },
    {
      pattern: /ETELEGRAM: 429/i,
      solution: "Too many requests. The bot is being rate limited by Telegram. Slow down your requests or implement exponential backoff."
    },
    {
      pattern: /network error|ECONNRESET|ETIMEDOUT|ENOTFOUND/i,
      solution: "Network problem detected. Check your internet connection or Telegram API status."
    },
    {
      pattern: /out of memory|heap|stack/i,
      solution: "Memory issue detected. Your bot may be using too much memory. Check for memory leaks or reduce the bot's workload."
    }
  ];
  
  const errorString = error.toString();
  
  // Check if any pattern matches
  for (const { pattern, solution } of errorPatterns) {
    if (pattern.test(errorString)) {
      return solution;
    }
  }
  
  // Default solution
  return "Couldn't identify the specific issue. Check the error details and review your code logic.";
}

// Initialize the logger
initLogger().catch(console.error);

module.exports = {
  logDebug,
  logInfo,
  logWarn,
  logError,
  logCritical,
  setupErrorLogging,
  analyzeProblem
};
