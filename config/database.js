/**
 * Database configuration for the Advanced Telegram Bot
 * Using lightweight JSON-based database for Termux compatibility
 */

const path = require('path');
const fs = require('fs').promises;
const config = require('./config');

const databaseConfig = {
  // Data files
  files: {
    users: path.join(config.database.path, 'userdb.json'),
    settings: path.join(config.database.path, 'settings.json'),
    logs: path.join(config.database.path, 'logs.json'),
    features: path.join(config.database.path, 'features.json'),
    cache: path.join(config.database.path, 'cache.json'),
  },
  
  // Initialize database structure
  async initializeStructure() {
    // Ensure directory exists
    try {
      await fs.mkdir(config.database.path, { recursive: true });
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }
    
    // Initialize users database if it doesn't exist
    if (!await fileExists(this.files.users)) {
      await fs.writeFile(this.files.users, JSON.stringify({
        users: {},
        metadata: {
          createdAt: new Date().toISOString(),
          version: 1,
          userCount: 0
        }
      }, null, 2));
    }
    
    // Initialize settings database if it doesn't exist
    if (!await fileExists(this.files.settings)) {
      await fs.writeFile(this.files.settings, JSON.stringify({
        bot: {
          buttonStyle: config.features.buttonStyle.current,
          notificationStyle: config.features.notificationStyle.current,
          menuLayout: config.features.menuLayout.current
        },
        metadata: {
          lastUpdated: new Date().toISOString(),
          version: 1
        }
      }, null, 2));
    }
    
    // Initialize logs database if it doesn't exist
    if (!await fileExists(this.files.logs)) {
      await fs.writeFile(this.files.logs, JSON.stringify({
        logs: [],
        metadata: {
          createdAt: new Date().toISOString(),
          version: 1
        }
      }, null, 2));
    }
    
    // Initialize features database if it doesn't exist
    if (!await fileExists(this.files.features)) {
      await fs.writeFile(this.files.features, JSON.stringify({
        customFeatures: {},
        metadata: {
          lastUpdated: new Date().toISOString(),
          version: 1
        }
      }, null, 2));
    }
    
    // Initialize cache database if it doesn't exist
    if (!await fileExists(this.files.cache)) {
      await fs.writeFile(this.files.cache, JSON.stringify({
        cache: {},
        metadata: {
          lastUpdated: new Date().toISOString(),
          version: 1
        }
      }, null, 2));
    }
  }
};

// Helper to check if file exists
async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

module.exports = databaseConfig;
