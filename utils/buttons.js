/**
 * Button utilities for the Advanced Telegram Bot
 * Provides functions to create different styles of buttons
 */

const { settings } = require('../core/database');
const { logError } = require('../core/logger');

// Button style configurations
const buttonStyles = {
  modern: {
    menu: (text, callback) => ({ text: `🔹 ${text}`, callback_data: callback }),
    back: (text, callback) => ({ text: `⬅️ ${text}`, callback_data: callback }),
    next: (text, callback) => ({ text: `${text} ➡️`, callback_data: callback }),
    confirm: (text, callback) => ({ text: `✅ ${text}`, callback_data: callback }),
    cancel: (text, callback) => ({ text: `❌ ${text}`, callback_data: callback }),
    settings: (text, callback) => ({ text: `⚙️ ${text}`, callback_data: callback }),
    info: (text, callback) => ({ text: `ℹ️ ${text}`, callback_data: callback }),
    danger: (text, callback) => ({ text: `⚠️ ${text}`, callback_data: callback }),
    link: (text, url) => ({ text: `🔗 ${text}`, url }),
  },
  
  classic: {
    menu: (text, callback) => ({ text: text, callback_data: callback }),
    back: (text, callback) => ({ text: `« ${text}`, callback_data: callback }),
    next: (text, callback) => ({ text: `${text} »`, callback_data: callback }),
    confirm: (text, callback) => ({ text: `✓ ${text}`, callback_data: callback }),
    cancel: (text, callback) => ({ text: `✗ ${text}`, callback_data: callback }),
    settings: (text, callback) => ({ text: `* ${text}`, callback_data: callback }),
    info: (text, callback) => ({ text: `i ${text}`, callback_data: callback }),
    danger: (text, callback) => ({ text: `! ${text}`, callback_data: callback }),
    link: (text, url) => ({ text: text, url }),
  },
  
  minimal: {
    menu: (text, callback) => ({ text, callback_data: callback }),
    back: (text, callback) => ({ text: `< ${text}`, callback_data: callback }),
    next: (text, callback) => ({ text: `${text} >`, callback_data: callback }),
    confirm: (text, callback) => ({ text, callback_data: callback }),
    cancel: (text, callback) => ({ text, callback_data: callback }),
    settings: (text, callback) => ({ text, callback_data: callback }),
    info: (text, callback) => ({ text, callback_data: callback }),
    danger: (text, callback) => ({ text, callback_data: callback }),
    link: (text, url) => ({ text, url }),
  },
  
  colorful: {
    menu: (text, callback) => ({ text: `🟢 ${text}`, callback_data: callback }),
    back: (text, callback) => ({ text: `🔵 ${text}`, callback_data: callback }),
    next: (text, callback) => ({ text: `🔵 ${text}`, callback_data: callback }),
    confirm: (text, callback) => ({ text: `🟩 ${text}`, callback_data: callback }),
    cancel: (text, callback) => ({ text: `🟥 ${text}`, callback_data: callback }),
    settings: (text, callback) => ({ text: `🟡 ${text}`, callback_data: callback }),
    info: (text, callback) => ({ text: `🟠 ${text}`, callback_data: callback }),
    danger: (text, callback) => ({ text: `🔴 ${text}`, callback_data: callback }),
    link: (text, url) => ({ text: `🟣 ${text}`, url }),
  }
};

/**
 * Get the current button style
 * @returns {Object} - Button style functions
 */
function getCurrentStyle() {
  try {
    const currentStyle = settings.get('buttonStyle') || 'modern';
    return buttonStyles[currentStyle] || buttonStyles.modern;
  } catch (error) {
    logError('Error getting button style', error);
    return buttonStyles.modern;
  }
}

/**
 * Create a menu button
 * @param {string} text - Button text
 * @param {string} callback - Callback data
 * @returns {Object} - Button object
 */
function menuButton(text, callback) {
  return getCurrentStyle().menu(text, callback);
}

/**
 * Create a back button
 * @param {string} text - Button text
 * @param {string} callback - Callback data
 * @returns {Object} - Button object
 */
function backButton(text, callback) {
  return getCurrentStyle().back(text, callback);
}

/**
 * Create a next button
 * @param {string} text - Button text
 * @param {string} callback - Callback data
 * @returns {Object} - Button object
 */
function nextButton(text, callback) {
  return getCurrentStyle().next(text, callback);
}

/**
 * Create a confirm button
 * @param {string} text - Button text
 * @param {string} callback - Callback data
 * @returns {Object} - Button object
 */
function confirmButton(text, callback) {
  return getCurrentStyle().confirm(text, callback);
}

/**
 * Create a cancel button
 * @param {string} text - Button text
 * @param {string} callback - Callback data
 * @returns {Object} - Button object
 */
function cancelButton(text, callback) {
  return getCurrentStyle().cancel(text, callback);
}

/**
 * Create a settings button
 * @param {string} text - Button text
 * @param {string} callback - Callback data
 * @returns {Object} - Button object
 */
function settingsButton(text, callback) {
  return getCurrentStyle().settings(text, callback);
}

/**
 * Create an info button
 * @param {string} text - Button text
 * @param {string} callback - Callback data
 * @returns {Object} - Button object
 */
function infoButton(text, callback) {
  return getCurrentStyle().info(text, callback);
}

/**
 * Create a danger button
 * @param {string} text - Button text
 * @param {string} callback - Callback data
 * @returns {Object} - Button object
 */
function dangerButton(text, callback) {
  return getCurrentStyle().danger(text, callback);
}

/**
 * Create a link button
 * @param {string} text - Button text
 * @param {string} url - URL
 * @returns {Object} - Button object
 */
function linkButton(text, url) {
  return getCurrentStyle().link(text, url);
}

/**
 * Create a keyboard row
 * @param {...Object} buttons - Buttons to include in the row
 * @returns {Object[]} - Keyboard row
 */
function row(...buttons) {
  return buttons;
}

/**
 * Create an inline keyboard
 * @param {...Object[]} rows - Keyboard rows
 * @returns {Object} - Inline keyboard markup
 */
function inlineKeyboard(...rows) {
  return { inline_keyboard: rows };
}

/**
 * Create a grid of menu buttons
 * @param {Object[]} items - Items to create buttons for
 * @param {Function} textFunc - Function to get button text
 * @param {Function} callbackFunc - Function to get button callback data
 * @param {number} columns - Number of columns
 * @returns {Object} - Inline keyboard markup
 */
function menuGrid(items, textFunc, callbackFunc, columns = 2) {
  const keyboard = [];
  let row = [];
  
  items.forEach((item, index) => {
    row.push(menuButton(textFunc(item), callbackFunc(item)));
    
    if (row.length === columns || index === items.length - 1) {
      keyboard.push([...row]);
      row = [];
    }
  });
  
  return { inline_keyboard: keyboard };
}

/**
 * Create a paginated menu
 * @param {Object[]} items - All items
 * @param {Function} textFunc - Function to get button text
 * @param {Function} callbackFunc - Function to get button callback data
 * @param {number} page - Current page
 * @param {number} pageSize - Items per page
 * @param {string} baseCommand - Base command for pagination
 * @returns {Object} - Inline keyboard markup
 */
function paginatedMenu(items, textFunc, callbackFunc, page = 0, pageSize = 5, baseCommand = 'page') {
  const totalPages = Math.ceil(items.length / pageSize);
  const start = page * pageSize;
  const end = start + pageSize;
  const pageItems = items.slice(start, end);
  
  const keyboard = pageItems.map(item => [menuButton(textFunc(item), callbackFunc(item))]);
  
  // Add navigation row if needed
  if (totalPages > 1) {
    const navRow = [];
    
    if (page > 0) {
      navRow.push(backButton('Previous', `${baseCommand}:${page - 1}`));
    }
    
    navRow.push(infoButton(`Page ${page + 1}/${totalPages}`, 'noop'));
    
    if (page < totalPages - 1) {
      navRow.push(nextButton('Next', `${baseCommand}:${page + 1}`));
    }
    
    keyboard.push(navRow);
  }
  
  return { inline_keyboard: keyboard };
}

/**
 * Create a navigation bar with back button
 * @param {string} backText - Back button text
 * @param {string} backCallback - Back button callback data
 * @returns {Object} - Inline keyboard markup
 */
function navigationBar(backText = 'Back', backCallback = 'menu') {
  return { inline_keyboard: [[backButton(backText, backCallback)]] };
}

/**
 * Get all available button styles
 * @returns {string[]} - Available button styles
 */
function getAvailableStyles() {
  return Object.keys(buttonStyles);
}

/**
 * Set the current button style
 * @param {string} style - Button style name
 * @returns {boolean} - Whether the style was set successfully
 */
async function setButtonStyle(style) {
  try {
    if (!buttonStyles[style]) {
      return false;
    }
    
    await settings.set('buttonStyle', style);
    return true;
  } catch (error) {
    logError('Error setting button style', error);
    return false;
  }
}

module.exports = {
  menuButton,
  backButton,
  nextButton,
  confirmButton,
  cancelButton,
  settingsButton,
  infoButton,
  dangerButton,
  linkButton,
  row,
  inlineKeyboard,
  menuGrid,
  paginatedMenu,
  navigationBar,
  getAvailableStyles,
  setButtonStyle
};
