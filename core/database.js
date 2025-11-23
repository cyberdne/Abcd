/**
 * Database handler for the Advanced Telegram Bot
 * Uses JSON file-based storage for Termux compatibility
 */

const fs = require('fs').promises;
const path = require('path');
const { logInfo, logError } = require('./logger');
const config = require('../config/config');
const dbConfig = require('../config/database');

// In-memory cache for faster access
const cache = {
  users: null,
  settings: null,
  features: null,
  logs: null,
};

/**
 * Initialize the database
 */
async function initDatabase() {
  try {
    // Make sure the data directory exists
    await fs.mkdir(config.database.path, { recursive: true });
    
    // Initialize database structure
    await dbConfig.initializeStructure();
    
    // Load initial data to cache
    await loadAllToCache();
    
    logInfo('Database initialized successfully');
    return true;
  } catch (error) {
    logError('Failed to initialize database', error);
    throw error;
  }
}

/**
 * Load all database files to cache
 */
async function loadAllToCache() {
  try {
    // Load users
    cache.users = JSON.parse(await fs.readFile(dbConfig.files.users, 'utf8'));
    
    // Load settings
    cache.settings = JSON.parse(await fs.readFile(dbConfig.files.settings, 'utf8'));
    
    // Load features
    cache.features = JSON.parse(await fs.readFile(dbConfig.files.features, 'utf8'));
    
    // Load logs
    cache.logs = JSON.parse(await fs.readFile(dbConfig.files.logs, 'utf8'));
    
    return true;
  } catch (error) {
    logError('Failed to load data to cache', error);
    throw error;
  }
}

/**
 * Save cache to database files
 * @param {string} type - Type of data to save ('users', 'settings', 'features', 'logs', or 'all')
 */
async function saveCache(type = 'all') {
  try {
    if (type === 'all' || type === 'users') {
      await fs.writeFile(dbConfig.files.users, JSON.stringify(cache.users, null, 2));
    }
    
    if (type === 'all' || type === 'settings') {
      await fs.writeFile(dbConfig.files.settings, JSON.stringify(cache.settings, null, 2));
    }
    
    if (type === 'all' || type === 'features') {
      await fs.writeFile(dbConfig.files.features, JSON.stringify(cache.features, null, 2));
    }
    
    if (type === 'all' || type === 'logs') {
      await fs.writeFile(dbConfig.files.logs, JSON.stringify(cache.logs, null, 2));
    }
    
    return true;
  } catch (error) {
    logError(`Failed to save ${type} to database`, error);
    throw error;
  }
}

/**
 * User database operations
 */
const users = {
  /**
   * Get all users
   * @returns {Object} - All users
   */
  getAll() {
    return cache.users.users;
  },
  
  /**
   * Get user count
   * @returns {number} - User count
   */
  count() {
    return Object.keys(cache.users.users).length;
  },
  
  /**
   * Get user by ID
   * @param {string} userId - User ID
   * @returns {Object|null} - User object or null if not found
   */
  get(userId) {
    return cache.users.users[userId] || null;
  },
  
  /**
   * Check if user exists
   * @param {string} userId - User ID
   * @returns {boolean} - Whether user exists
   */
  exists(userId) {
    return Boolean(cache.users.users[userId]);
  },
  
  /**
   * Add or update a user
   * @param {string} userId - User ID
   * @param {Object} userData - User data
   * @returns {Object} - Updated user
   */
  async set(userId, userData) {
    // If user doesn't exist, increment counter
    if (!cache.users.users[userId]) {
      cache.users.metadata.userCount++;
    }
    
    // Update user
    cache.users.users[userId] = {
      ...cache.users.users[userId],
      ...userData,
      updatedAt: new Date().toISOString()
    };
    
    // Update metadata
    cache.users.metadata.lastUpdated = new Date().toISOString();
    
    // Save changes
    await saveCache('users');
    
    return cache.users.users[userId];
  },
  
  /**
   * Delete a user
   * @param {string} userId - User ID
   * @returns {boolean} - Whether deletion was successful
   */
  async delete(userId) {
    if (cache.users.users[userId]) {
      delete cache.users.users[userId];
      cache.users.metadata.userCount--;
      cache.users.metadata.lastUpdated = new Date().toISOString();
      await saveCache('users');
      return true;
    }
    return false;
  },
  
  /**
   * Get users by role
   * @param {string} role - Role to filter by
   * @returns {Object[]} - Users with the specified role
   */
  getByRole(role) {
    return Object.values(cache.users.users).filter(user => user.role === role);
  }
};

/**
 * Settings database operations
 */
const settings = {
  /**
   * Get all settings
   * @returns {Object} - All settings
   */
  getAll() {
    return cache.settings.bot;
  },
  
  /**
   * Get a specific setting
   * @param {string} key - Setting key
   * @returns {any} - Setting value
   */
  get(key) {
    return cache.settings.bot[key];
  },
  
  /**
   * Update a setting
   * @param {string} key - Setting key
   * @param {any} value - Setting value
   * @returns {Object} - Updated settings
   */
  async set(key, value) {
    cache.settings.bot[key] = value;
    cache.settings.metadata.lastUpdated = new Date().toISOString();
    await saveCache('settings');
    return cache.settings.bot;
  },
  
  /**
   * Update multiple settings
   * @param {Object} newSettings - Object with new settings
   * @returns {Object} - Updated settings
   */
  async update(newSettings) {
    cache.settings.bot = {
      ...cache.settings.bot,
      ...newSettings
    };
    cache.settings.metadata.lastUpdated = new Date().toISOString();
    await saveCache('settings');
    return cache.settings.bot;
  }
};

/**
 * Custom features database operations
 */
const features = {
  /**
   * Get all custom features
   * @returns {Object} - All custom features
   */
  getAll() {
    return cache.features.customFeatures;
  },
  
  /**
   * Get a specific feature
   * @param {string} name - Feature name
   * @returns {Object|null} - Feature object or null if not found
   */
  get(name) {
    return cache.features.customFeatures[name] || null;
  },
  
  /**
   * Add or update a custom feature
   * @param {string} name - Feature name
   * @param {Object} featureData - Feature data
   * @returns {Object} - Updated feature
   */
  async set(name, featureData) {
    cache.features.customFeatures[name] = {
      ...cache.features.customFeatures[name],
      ...featureData,
      updatedAt: new Date().toISOString()
    };
    
    cache.features.metadata.lastUpdated = new Date().toISOString();
    await saveCache('features');
    
    return cache.features.customFeatures[name];
  },
  
  /**
   * Delete a custom feature
   * @param {string} name - Feature name
   * @returns {boolean} - Whether deletion was successful
   */
  async delete(name) {
    if (cache.features.customFeatures[name]) {
      delete cache.features.customFeatures[name];
      cache.features.metadata.lastUpdated = new Date().toISOString();
      await saveCache('features');
      return true;
    }
    return false;
  }
};

// Export all the database functionality
module.exports = {
  initDatabase,
  users,
  settings,
  features,
  saveCache
};
