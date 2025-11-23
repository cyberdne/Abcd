/**
 * Dynamic feature loader for the Advanced Telegram Bot
 * Handles loading bot features and custom features from database
 */

const fs = require('fs').promises;
const path = require('path');
const { logInfo, logError, logWarn } = require('./logger');
const { features } = require('./database');

// Track loaded features
const loadedFeatures = {
  core: [],
  admin: [],
  user: [],
  custom: []
};

/**
 * Load all features
 * @param {Object} bot - Telegraf bot instance
 */
async function loadFeatures(bot) {
  try {
    // Load core features
    await loadFeaturesFromDirectory(bot, 'common', 'core');
    
    // Load admin features
    await loadFeaturesFromDirectory(bot, 'admin', 'admin');
    
    // Load user features
    await loadFeaturesFromDirectory(bot, 'user', 'user');
    
    // Load custom features from database
    await loadCustomFeatures(bot);
    
    logInfo('All features loaded successfully');
    return true;
  } catch (error) {
    logError('Failed to load features', error);
    throw error;
  }
}

/**
 * Load features from a directory
 * @param {Object} bot - Telegraf bot instance
 * @param {string} directory - Directory name
 * @param {string} type - Feature type ('core', 'admin', 'user')
 */
async function loadFeaturesFromDirectory(bot, directory, type) {
  try {
    const featuresDir = path.join(__dirname, `../features/${directory}`);
    const files = await fs.readdir(featuresDir);
    
    // Load each feature
    for (const file of files) {
      if (file.endsWith('.js')) {
        try {
          const featurePath = path.join(featuresDir, file);
          const featureModule = require(featurePath);
          
          // Initialize the feature
          if (typeof featureModule.init === 'function') {
            await featureModule.init(bot);
            const featureName = file.replace('.js', '');
            loadedFeatures[type].push(featureName);
            logInfo(`Loaded ${type} feature: ${featureName}`);
          } else {
            logWarn(`Feature ${file} does not have an init function`);
          }
        } catch (err) {
          logError(`Failed to load feature: ${file}`, err);
        }
      }
    }
  } catch (error) {
    logError(`Failed to read directory: ${directory}`, error);
    throw error;
  }
}

/**
 * Load custom features from database
 * @param {Object} bot - Telegraf bot instance
 */
async function loadCustomFeatures(bot) {
  try {
    const customFeatures = features.getAll();
    
    for (const [name, featureData] of Object.entries(customFeatures)) {
      try {
        if (featureData.code && featureData.enabled) {
          // Evaluate feature code
          const featureModule = evaluateFeature(featureData.code);
          
          // Initialize the feature
          if (typeof featureModule.init === 'function') {
            await featureModule.init(bot);
            loadedFeatures.custom.push(name);
            logInfo(`Loaded custom feature: ${name}`);
          } else {
            logWarn(`Custom feature ${name} does not have an init function`);
          }
        }
      } catch (err) {
        logError(`Failed to load custom feature: ${name}`, err);
      }
    }
  } catch (error) {
    logError('Failed to load custom features', error);
    throw error;
  }
}

/**
 * Add a new custom feature
 * @param {Object} bot - Telegraf bot instance
 * @param {string} name - Feature name
 * @param {string} code - Feature code
 * @param {string} description - Feature description
 * @returns {Object} - Added feature
 */
async function addCustomFeature(bot, name, code, description) {
  try {
    // Validate name
    if (!/^[a-zA-Z0-9_]+$/.test(name)) {
      throw new Error('Feature name must only contain letters, numbers, and underscores');
    }
    
    // Check if feature already exists
    if (features.get(name)) {
      throw new Error(`Feature "${name}" already exists`);
    }
    
    // Validate code
    try {
      evaluateFeature(code);
    } catch (error) {
      throw new Error(`Invalid feature code: ${error.message}`);
    }
    
    // Add feature to database
    const featureData = {
      name,
      description,
      code,
      enabled: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    await features.set(name, featureData);
    
    // Load the feature
    try {
      const featureModule = evaluateFeature(code);
      
      // Initialize the feature
      if (typeof featureModule.init === 'function') {
        await featureModule.init(bot);
        loadedFeatures.custom.push(name);
        logInfo(`Added and loaded custom feature: ${name}`);
      } else {
        logWarn(`Custom feature ${name} does not have an init function`);
      }
    } catch (err) {
      // Even if loading fails, we've saved the feature to the database
      logError(`Failed to load newly added feature: ${name}`, err);
    }
    
    return featureData;
  } catch (error) {
    logError(`Failed to add custom feature: ${name}`, error);
    throw error;
  }
}

/**
 * Remove a custom feature
 * @param {string} name - Feature name
 * @returns {boolean} - Whether the removal was successful
 */
async function removeCustomFeature(name) {
  try {
    // Check if feature exists
    if (!features.get(name)) {
      throw new Error(`Feature "${name}" does not exist`);
    }
    
    // Remove feature from database
    await features.delete(name);
    
    // Remove from loaded features
    const index = loadedFeatures.custom.indexOf(name);
    if (index !== -1) {
      loadedFeatures.custom.splice(index, 1);
    }
    
    logInfo(`Removed custom feature: ${name}`);
    return true;
  } catch (error) {
    logError(`Failed to remove custom feature: ${name}`, error);
    throw error;
  }
}

/**
 * Enable or disable a custom feature
 * @param {Object} bot - Telegraf bot instance
 * @param {string} name - Feature name
 * @param {boolean} enabled - Whether to enable or disable the feature
 * @returns {Object} - Updated feature
 */
async function toggleCustomFeature(bot, name, enabled) {
  try {
    // Check if feature exists
    const featureData = features.get(name);
    if (!featureData) {
      throw new Error(`Feature "${name}" does not exist`);
    }
    
    // Update feature
    featureData.enabled = enabled;
    featureData.updatedAt = new Date().toISOString();
    
    await features.set(name, featureData);
    
    // If enabling, load the feature
    if (enabled) {
      try {
        const featureModule = evaluateFeature(featureData.code);
        
        // Initialize the feature
        if (typeof featureModule.init === 'function') {
          await featureModule.init(bot);
          
          // Add to loaded features if not already there
          if (!loadedFeatures.custom.includes(name)) {
            loadedFeatures.custom.push(name);
          }
          
          logInfo(`Enabled custom feature: ${name}`);
        } else {
          logWarn(`Custom feature ${name} does not have an init function`);
        }
      } catch (err) {
        logError(`Failed to load feature: ${name}`, err);
      }
    } else {
      // Remove from loaded features
      const index = loadedFeatures.custom.indexOf(name);
      if (index !== -1) {
        loadedFeatures.custom.splice(index, 1);
      }
      
      logInfo(`Disabled custom feature: ${name}`);
    }
    
    return featureData;
  } catch (error) {
    logError(`Failed to toggle custom feature: ${name}`, error);
    throw error;
  }
}

/**
 * Evaluate feature code
 * @param {string} code - Feature code
 * @returns {Object} - Evaluated feature module
 */
function evaluateFeature(code) {
  try {
    // Create a module-like object
    const module = { exports: {} };
    
    // Include core modules in the evaluation context
    const context = {
      module,
      exports: module.exports,
      require,
      console,
      __dirname: path.join(__dirname, '../features/custom'),
      __filename: path.join(__dirname, '../features/custom', 'dynamic.js')
    };
    
    // Evaluate the code
    const func = new Function(...Object.keys(context), code);
    func(...Object.values(context));
    
    return module.exports;
  } catch (error) {
    logError('Error evaluating feature code', error);
    throw error;
  }
}

/**
 * Get all loaded features
 * @returns {Object} - Loaded features
 */
function getLoadedFeatures() {
  return loadedFeatures;
}

module.exports = {
  loadFeatures,
  addCustomFeature,
  removeCustomFeature,
  toggleCustomFeature,
  getLoadedFeatures
};
