/**
 * Internationalization system for the Advanced Telegram Bot
 * Supports multiple languages with automatic detection
 */

const fs = require('fs').promises;
const path = require('path');
const { logInfo, logError } = require('./logger');
const config = require('../config/config');

// In-memory cache for language data
const languages = {};

// Default language
const defaultLanguage = config.language.default || 'en';

// Set up Telegraf context for i18n
function setupI18n(bot) {
  // Load all language files
  loadLanguages();
  
  // Add i18n to context
  bot.use(async (ctx, next) => {
    ctx.i18n = {
      t: (key, params = {}) => translate(getUserLanguage(ctx), key, params),
      getUserLanguage: () => getUserLanguage(ctx),
      setUserLanguage: async (lang) => {
        if (ctx.from && ctx.from.id) {
          // Save user language preference
          const { users } = require('./database');
          await users.set(ctx.from.id, { 
            language: lang 
          });
          return true;
        }
        return false;
      }
    };
    return next();
  });
  
  logInfo('Internationalization system initialized');
}

/**
 * Load all language files
 */
async function loadLanguages() {
  try {
    const languagesDir = path.join(__dirname, '../languages');
    const files = await fs.readdir(languagesDir);
    
    for (const file of files) {
      if (file.endsWith('.json')) {
        const lang = file.split('.')[0];
        try {
          const content = await fs.readFile(path.join(languagesDir, file), 'utf8');
          languages[lang] = JSON.parse(content);
          logInfo(`Loaded language: ${lang}`);
        } catch (err) {
          logError(`Failed to load language file: ${file}`, err);
        }
      }
    }
  } catch (err) {
    logError('Failed to load language files', err);
    throw err;
  }
}

/**
 * Get user's preferred language
 * @param {Object} ctx - Telegraf context
 * @returns {string} - Language code
 */
function getUserLanguage(ctx) {
  if (!ctx.from) {
    return defaultLanguage;
  }
  
  // Check if user has language preference saved in database
  const { users } = require('./database');
  const user = users.get(ctx.from.id);
  
  if (user && user.language) {
    return user.language;
  }
  
  // Auto-detect from Telegram language if enabled
  if (config.language.autoDetect && ctx.from.language_code) {
    const langCode = ctx.from.language_code.split('-')[0];
    
    // Check if we have this language
    if (languages[langCode]) {
      return langCode;
    }
  }
  
  // Fall back to default
  return defaultLanguage;
}

/**
 * Translate a key to the specified language
 * @param {string} lang - Language code
 * @param {string} key - Translation key (dot notation supported)
 * @param {Object} params - Parameters for interpolation
 * @returns {string} - Translated string
 */
function translate(lang, key, params = {}) {
  // Fall back to default language if requested language not available
  if (!languages[lang]) {
    lang = defaultLanguage;
  }
  
  // Get translation by key (supports dot notation)
  let translation = key.split('.').reduce((obj, k) => obj && obj[k], languages[lang]);
  
  // If translation not found in requested language, try default language
  if (translation === undefined && lang !== defaultLanguage) {
    translation = key.split('.').reduce((obj, k) => obj && obj[k], languages[defaultLanguage]);
  }
  
  // If still not found, return the key
  if (translation === undefined) {
    return key;
  }
  
  // Interpolate parameters
  return interpolate(translation, params);
}

/**
 * Interpolate parameters in a string
 * @param {string} text - String with placeholders
 * @param {Object} params - Parameters for interpolation
 * @returns {string} - Interpolated string
 */
function interpolate(text, params) {
  return text.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, key) => {
    return params[key] !== undefined ? params[key] : `{{${key}}}`;
  });
}

module.exports = {
  setupI18n,
  loadLanguages,
  translate,
  getUserLanguage
};
