/**
 * Helper functions for the Advanced Telegram Bot
 * Contains various utility functions used throughout the bot
 */

const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

/**
 * Generate a random ID
 * @param {number} length - ID length
 * @returns {string} - Random ID
 */
function generateId(length = 8) {
  return crypto.randomBytes(length).toString('hex');
}

/**
 * Delay execution
 * @param {number} ms - Delay in milliseconds
 * @returns {Promise} - Promise that resolves after the delay
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Chunk an array into smaller arrays
 * @param {Array} array - Array to chunk
 * @param {number} size - Chunk size
 * @returns {Array[]} - Array of chunks
 */
function chunkArray(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

/**
 * Format date to a human-readable string
 * @param {Date|string} date - Date to format
 * @param {string} format - Date format (optional)
 * @returns {string} - Formatted date
 */
function formatDate(date, format = 'YYYY-MM-DD HH:mm:ss') {
  const d = typeof date === 'string' ? new Date(date) : date;
  
  const pad = (num) => num.toString().padStart(2, '0');
  
  const replacements = {
    YYYY: d.getFullYear(),
    MM: pad(d.getMonth() + 1),
    DD: pad(d.getDate()),
    HH: pad(d.getHours()),
    mm: pad(d.getMinutes()),
    ss: pad(d.getSeconds()),
  };
  
  return format.replace(/YYYY|MM|DD|HH|mm|ss/g, match => replacements[match]);
}

/**
 * Escape special characters in Markdown
 * @param {string} text - Text to escape
 * @returns {string} - Escaped text
 */
function escapeMarkdown(text) {
  return text.replace(/([_*\[\]()~`>#+\-=|{}.!\\])/g, '\\$1');
}

/**
 * Escape special characters in HTML
 * @param {string} text - Text to escape
 * @returns {string} - Escaped text
 */
function escapeHTML(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Split text into chunks to comply with Telegram message length limit
 * @param {string} text - Text to split
 * @param {number} maxLength - Maximum chunk length
 * @returns {string[]} - Array of text chunks
 */
function splitText(text, maxLength = 4000) {
  const chunks = [];
  
  if (text.length <= maxLength) {
    return [text];
  }
  
  let remaining = text;
  while (remaining.length > 0) {
    // Find a good split point
    let splitPoint = maxLength;
    if (remaining.length > maxLength) {
      // Try to split at a newline
      const lastNewline = remaining.substring(0, maxLength).lastIndexOf('\n');
      if (lastNewline > maxLength / 2) {
        splitPoint = lastNewline;
      }
    }
    
    chunks.push(remaining.substring(0, splitPoint));
    remaining = remaining.substring(splitPoint);
  }
  
  return chunks;
}

/**
 * Safe JSON parse with fallback
 * @param {string} str - JSON string to parse
 * @param {any} fallback - Fallback value if parsing fails
 * @returns {any} - Parsed object or fallback
 */
function safeJsonParse(str, fallback = null) {
  try {
    return JSON.parse(str);
  } catch (err) {
    return fallback;
  }
}

/**
 * Read JSON file with error handling
 * @param {string} filePath - Path to JSON file
 * @param {any} fallback - Fallback value if reading fails
 * @returns {Promise<any>} - Parsed JSON or fallback
 */
async function readJsonFile(filePath, fallback = null) {
  try {
    const data = await fs.readFile(filePath, 'utf8');
    return safeJsonParse(data, fallback);
  } catch (err) {
    return fallback;
  }
}

/**
 * Write JSON file with error handling
 * @param {string} filePath - Path to JSON file
 * @param {any} data - Data to write
 * @returns {Promise<boolean>} - Whether writing was successful
 */
async function writeJsonFile(filePath, data) {
  try {
    const dirPath = path.dirname(filePath);
    
    // Ensure directory exists
    await fs.mkdir(dirPath, { recursive: true });
    
    // Write file
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * Validate email address
 * @param {string} email - Email address to validate
 * @returns {boolean} - Whether email is valid
 */
function isValidEmail(email) {
  const re = /^[\w-]+(\.[\w-]+)*@([\w-]+\.)+[a-zA-Z]{2,7}$/;
  return re.test(String(email).toLowerCase());
}

/**
 * Validate URL
 * @param {string} url - URL to validate
 * @returns {boolean} - Whether URL is valid
 */
function isValidUrl(url) {
  try {
    new URL(url);
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * Generate a random number within a range
 * @param {number} min - Minimum value (inclusive)
 * @param {number} max - Maximum value (inclusive)
 * @returns {number} - Random number within the range
 */
function randomNumber(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Deep clone an object
 * @param {any} obj - Object to clone
 * @returns {any} - Cloned object
 */
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Check if a string contains Arabic characters
 * @param {string} text - Text to check
 * @returns {boolean} - Whether text contains Arabic characters
 */
function containsArabic(text) {
  const arabicPattern = /[\u0600-\u06FF]/;
  return arabicPattern.test(text);
}

/**
 * Convert object to query string
 * @param {Object} obj - Object to convert
 * @returns {string} - Query string
 */
function objectToQueryString(obj) {
  return Object.keys(obj)
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(obj[key])}`)
    .join('&');
}

module.exports = {
  generateId,
  delay,
  chunkArray,
  formatDate,
  escapeMarkdown,
  escapeHTML,
  splitText,
  safeJsonParse,
  readJsonFile,
  writeJsonFile,
  isValidEmail,
  isValidUrl,
  randomNumber,
  deepClone,
  containsArabic,
  objectToQueryString
};
