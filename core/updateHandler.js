/**
 * Auto-update system for the Advanced Telegram Bot
 * Allows the bot to update itself from a Git repository
 */

const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);
const fs = require('fs').promises;
const path = require('path');
const { logInfo, logError, logWarn } = require('./logger');
const config = require('../config/config');

// Store original files for fallback
const backupDir = path.join(__dirname, '../.backup');

/**
 * Setup auto-update checker
 * @param {Object} bot - Telegraf bot instance
 */
function setupAutoUpdateChecker(bot) {
  if (!config.autoUpdate.enabled || !config.autoUpdate.repositoryUrl) {
    logWarn('Auto-update is disabled or repository URL is not set');
    return;
  }
  
  // Set up periodic checking
  setInterval(() => {
    checkForUpdates(bot);
  }, config.autoUpdate.checkInterval);
  
  // Also check immediately
  setTimeout(() => {
    checkForUpdates(bot);
  }, 60000); // Wait 1 minute after startup
  
  logInfo('Auto-update system initialized');
}

/**
 * Check for updates from the repository
 * @param {Object} bot - Telegraf bot instance
 */
async function checkForUpdates(bot) {
  try {
    logInfo('Checking for updates...');
    
    // Ensure repository is initialized
    if (!await isGitRepo()) {
      if (!config.autoUpdate.repositoryUrl) {
        logWarn('Repository URL is not set, cannot check for updates');
        return;
      }
      
      // Initialize repository
      await initRepository();
    }
    
    // Fetch latest changes
    await execAsync('git fetch');
    
    // Check if we're behind
    const { stdout } = await execAsync('git rev-list HEAD...origin/main --count');
    const behindCount = parseInt(stdout.trim(), 10);
    
    if (behindCount > 0) {
      logInfo(`Updates available: ${behindCount} new commits`);
      
      // Notify owner
      if (config.owner.id) {
        bot.telegram.sendMessage(
          config.owner.id,
          `🔄 *Updates Available*\n\n${behindCount} new updates are available for the bot.\n\nUse /update to install them.`,
          { parse_mode: 'Markdown' }
        );
      }
    } else {
      logInfo('No updates available');
    }
  } catch (error) {
    logError('Error checking for updates', error);
  }
}

/**
 * Initialize Git repository
 */
async function initRepository() {
  try {
    logInfo('Initializing Git repository...');
    
    // Check if .git directory exists
    const gitDir = path.join(__dirname, '../.git');
    try {
      await fs.access(gitDir);
      logInfo('Git repository already initialized');
      return;
    } catch (err) {
      // Directory doesn't exist, continue with initialization
    }
    
    // Initialize repository
    await execAsync('git init');
    
    // Add remote
    await execAsync(`git remote add origin ${config.autoUpdate.repositoryUrl}`);
    
    // Create an empty commit to establish HEAD
    await execAsync('git commit --allow-empty -m "Initial commit"');
    
    // Configure git
    await execAsync('git config pull.rebase false');
    
    logInfo('Git repository initialized');
  } catch (error) {
    logError('Error initializing repository', error);
    throw error;
  }
}

/**
 * Check if the directory is a Git repository
 * @returns {Promise<boolean>} - Whether the directory is a Git repository
 */
async function isGitRepo() {
  try {
    await execAsync('git rev-parse --is-inside-work-tree');
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Create a backup of the current state
 */
async function createBackup() {
  try {
    // Ensure backup directory exists
    await fs.mkdir(backupDir, { recursive: true });
    
    // Clear existing backup
    const files = await fs.readdir(backupDir);
    for (const file of files) {
      await fs.unlink(path.join(backupDir, file));
    }
    
    // Create backup of important files
    const filesToBackup = [
      'config/config.js',
      'data/userdb.json',
      'data/settings.json',
      'data/features.json'
    ];
    
    for (const file of filesToBackup) {
      const srcPath = path.join(__dirname, '..', file);
      const destPath = path.join(backupDir, path.basename(file));
      try {
        await fs.copyFile(srcPath, destPath);
      } catch (err) {
        // File may not exist yet, skip
      }
    }
    
    logInfo('Backup created successfully');
    return true;
  } catch (error) {
    logError('Error creating backup', error);
    return false;
  }
}

/**
 * Restore from backup
 */
async function restoreBackup() {
  try {
    // Check if backup exists
    await fs.access(backupDir);
    
    // Restore backup files
    const files = await fs.readdir(backupDir);
    for (const file of files) {
      const srcPath = path.join(backupDir, file);
      
      // Determine destination path
      let destPath;
      if (file === 'config.js') {
        destPath = path.join(__dirname, '../config', file);
      } else {
        destPath = path.join(__dirname, '../data', file);
      }
      
      await fs.copyFile(srcPath, destPath);
    }
    
    logInfo('Backup restored successfully');
    return true;
  } catch (error) {
    logError('Error restoring backup', error);
    return false;
  }
}

/**
 * Update the bot from the repository
 * @param {Object} bot - Telegraf bot instance
 * @param {Object} ctx - Telegraf context
 * @returns {Promise<boolean>} - Whether the update was successful
 */
async function updateBot(bot, ctx) {
  try {
    // Check if we have updates
    await execAsync('git fetch');
    const { stdout } = await execAsync('git rev-list HEAD...origin/main --count');
    const behindCount = parseInt(stdout.trim(), 10);
    
    if (behindCount === 0) {
      await ctx.reply('✅ Bot is already up to date!');
      return true;
    }
    
    await ctx.reply(`🔄 Starting update process... (${behindCount} updates available)`);
    
    // Create backup
    await createBackup();
    
    // Pull changes
    try {
      const { stdout, stderr } = await execAsync('git pull origin main');
      
      // Check if we need to update dependencies
      if (stdout.includes('package.json') || stdout.includes('package-lock.json')) {
        await ctx.reply('📦 Updating dependencies...');
        await execAsync('npm install');
      }
      
      // Send success message with changes
      let changelogMsg = stdout
        .split('\n')
        .filter(line => line.trim().startsWith('+'))
        .slice(0, 10)
        .join('\n');
      
      if (changelogMsg) {
        changelogMsg = '📋 Changes:\n' + changelogMsg;
      } else {
        changelogMsg = '📋 Updates installed successfully!';
      }
      
      await ctx.reply(changelogMsg);
      
      // Schedule bot restart
      await ctx.reply('🔄 Bot will restart in 5 seconds...');
      setTimeout(() => {
        restartBot();
      }, 5000);
      
      return true;
    } catch (error) {
      // Update failed, restore backup
      await ctx.reply('❌ Update failed. Restoring from backup...');
      await restoreBackup();
      
      // Send error details
      await ctx.reply(`❌ Update error: ${error.message}`);
      return false;
    }
  } catch (error) {
    logError('Error updating bot', error);
    await ctx.reply(`❌ Update process failed: ${error.message}`);
    return false;
  }
}

/**
 * Restart the bot process
 */
function restartBot() {
  logInfo('Restarting bot...');
  process.exit(0); // PM2 or similar will restart the process
}

/**
 * Set the repository URL
 * @param {string} url - Repository URL
 */
async function setRepositoryUrl(url) {
  try {
    // Validate URL
    if (!url.startsWith('https://') && !url.startsWith('git@')) {
      throw new Error('Invalid repository URL. Must start with https:// or git@');
    }
    
    // Update config
    config.autoUpdate.repositoryUrl = url;
    
    // Update config file
    const configPath = path.join(__dirname, '../config/config.js');
    let configContent = await fs.readFile(configPath, 'utf8');
    
    // Replace repository URL
    configContent = configContent.replace(
      /(repositoryUrl:)\s*['"].*?['"]/,
      `$1 '${url}'`
    );
    
    await fs.writeFile(configPath, configContent);
    
    // Initialize repository if not already
    if (!await isGitRepo()) {
      await initRepository();
    } else {
      // Update remote URL
      await execAsync(`git remote set-url origin ${url}`);
    }
    
    logInfo(`Repository URL set to: ${url}`);
    return true;
  } catch (error) {
    logError('Error setting repository URL', error);
    throw error;
  }
}

module.exports = {
  setupAutoUpdateChecker,
  updateBot,
  setRepositoryUrl,
  checkForUpdates,
  createBackup,
  restoreBackup,
  restartBot
};
