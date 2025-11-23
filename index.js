/**
 * AdvancedTelegramBot for Termux 2025
 * Main entry point
 * 
 * This bot is fully featured, scalable, and production-ready
 * Designed to work efficiently on Android Termux environment
 */

// Core imports
const { logInfo, logError, setupErrorLogging } = require('./core/logger');
const { initializeBot, getBot } = require('./core/bot');
const { initDatabase } = require('./core/database');
const { loadFeatures } = require('./core/featureLoader');
const { setupI18n } = require('./core/i18n');
const { setupAutoUpdateChecker } = require('./core/updateHandler');
const config = require('./config/config');

// Middleware
const { setupMiddleware } = require('./middleware/auth');
const { setupErrorHandler } = require('./middleware/errorHandler');

// Start the application
async function startApplication() {
  try {
    // Application header
    console.log(`
    ╔════════════════════════════════════════════════════╗
    ║             ADVANCED TELEGRAM BOT 2025             ║
    ║       Full Stack Solution for Termux Android       ║
    ╚════════════════════════════════════════════════════╝
    `);
    
    logInfo('Starting Advanced Telegram Bot...');
    
    // Initialize database
    logInfo('Initializing database...');
    await initDatabase();
    
    // Initialize bot
    logInfo('Setting up Telegram bot...');
    await initializeBot();
    const bot = getBot();
    
    // Setup internationalization
    logInfo('Setting up language support...');
    setupI18n(bot);
    
    // Setup error logging
    logInfo('Setting up error logging...');
    setupErrorLogging(bot);
    
    // Setup middleware
    logInfo('Configuring middleware...');
    setupMiddleware(bot);
    setupErrorHandler(bot);
    
    // Load all features
    logInfo('Loading bot features...');
    await loadFeatures(bot);
    
    // Setup auto-update checker
    if (config.autoUpdate.enabled) {
      logInfo('Setting up auto-update system...');
      setupAutoUpdateChecker(bot);
    }
    
    // Launch bot
    logInfo('Bot is now running!');
    logInfo(`Bot Username: @${bot.botInfo.username}`);
    
    // Keep process alive
    process.on('SIGINT', async () => {
      logInfo('Shutting down bot gracefully...');
      process.exit(0);
    });
  } catch (error) {
    logError('Failed to start bot:', error);
    process.exit(1);
  }
}

// Start the application
startApplication();
