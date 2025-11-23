/**
 * Language settings feature for the Advanced Telegram Bot
 * Allows users to change the bot's language
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, menuButton, backButton } = require('../../utils/buttons');
const { users } = require('../../core/database');
const config = require('../../config/config');
const { sendNotification } = require('../../utils/notifications');

/**
 * Initialize the language settings feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing language settings feature');
    
    // Language command
    bot.command('language', async (ctx) => {
      await showLanguageSettings(ctx);
    });
    
    // Handle language callback queries
    bot.action(/^language(?::(.+))?$/, async (ctx) => {
      const action = ctx.match[1];
      
      if (!action || action === 'settings') {
        await showLanguageSettings(ctx);
      } else if (action.startsWith('set:')) {
        await setLanguage(ctx, action.split(':')[1]);
      }
      
      await ctx.answerCbQuery();
    });
    
    logInfo('Language settings feature initialized');
  } catch (error) {
    logError('Failed to initialize language settings feature', error);
  }
}

/**
 * Show language settings
 * @param {Object} ctx - Telegraf context
 */
async function showLanguageSettings(ctx) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    const currentLanguage = user ? user.language : config.language.default;
    
    // Create language selection buttons
    const buttons = config.language.available.map(lang => {
      const isSelected = lang === currentLanguage;
      const langNames = {
        'en': '🇬🇧 English',
        'id': '🇮🇩 Indonesian',
        'ar': '🇸🇦 Arabic'
      };
      
      const langName = langNames[lang] || lang;
      return [menuButton(`${isSelected ? '✅ ' : ''}${langName}`, `language:set:${lang}`)];
    });
    
    // Add back button
    buttons.push([backButton('Back', 'menu:profile')]);
    
    const message = `
🌐 *Language Settings*

Current language: ${getLanguageName(currentLanguage)}

Select your preferred language:
`;

    if (ctx.callbackQuery) {
      await ctx.editMessageText(message, {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(...buttons)
      });
    } else {
      await ctx.reply(message, {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(...buttons)
      });
    }
  } catch (error) {
    logError('Error showing language settings', error);
    await sendNotification(ctx, 'Error showing language settings. Please try again later.', 'error');
  }
}

/**
 * Set user language
 * @param {Object} ctx - Telegraf context
 * @param {string} language - Language code
 */
async function setLanguage(ctx, language) {
  try {
    if (!config.language.available.includes(language)) {
      return sendNotification(ctx, 'Invalid language selection.', 'error');
    }
    
    const userId = ctx.from.id.toString();
    
    // Update user language
    await users.set(userId, {
      language
    });
    
    // Also update i18n context if available
    if (ctx.i18n && typeof ctx.i18n.setUserLanguage === 'function') {
      await ctx.i18n.setUserLanguage(language);
    }
    
    // Show confirmation
    await sendNotification(ctx, `Language changed to ${getLanguageName(language)}!`, 'success');
    
    // Show updated language settings
    await showLanguageSettings(ctx);
  } catch (error) {
    logError(`Error setting language to ${language}`, error);
    await sendNotification(ctx, 'Error changing language. Please try again later.', 'error');
  }
}

/**
 * Get language name from code
 * @param {string} code - Language code
 * @returns {string} - Language name
 */
function getLanguageName(code) {
  const langNames = {
    'en': '🇬🇧 English',
    'id': '🇮🇩 Indonesian',
    'ar': '🇸🇦 Arabic'
  };
  
  return langNames[code] || code;
}

module.exports = {
  init,
  showLanguageSettings
};
