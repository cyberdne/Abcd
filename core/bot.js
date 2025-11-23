/**
 * Core bot functionality for the Advanced Telegram Bot
 * Initializes and manages the Telegram bot instance
 */

const { Telegraf } = require('telegraf');
const { message } = require('telegraf/filters');
const config = require('../config/config');
const { logInfo, logError } = require('./logger');
const readline = require('readline');
const fs = require('fs').promises;

let bot = null;

/**
 * Initialize the bot with token and settings
 */
async function initializeBot() {
  let token = config.token;
  
  // If token not provided, ask for it
  if (!token) {
    token = await promptBotToken();
    // Save token to avoid asking again
    await saveToken(token);
  }
  
  // Create bot instance
  bot = new Telegraf(token);
  
  // Set bot information
  await bot.telegram.getMe().then(botInfo => {
    bot.botInfo = botInfo;
    logInfo(`Bot initialized: @${botInfo.username}`);
  });
  
  // Set up command handling
  setupBaseCommands();
  
  // Launch the bot
  await bot.launch();
  return bot;
}

/**
 * Set up basic bot commands
 */
function setupBaseCommands() {
  // Set bot commands
  bot.telegram.setMyCommands([
    { command: 'start', description: 'Start the bot' },
    { command: 'menu', description: 'Show main menu' },
    { command: 'help', description: 'Get help' },
    { command: 'settings', description: 'User settings' }
  ]);
  
  // Basic error handling
  bot.catch((err, ctx) => {
    logError('Bot error:', err);
    ctx.reply('❌ An error occurred. The issue has been logged.');
  });
  
  // Handle /start command - basic implementation, will be enhanced in menu.js
  bot.start((ctx) => {
    ctx.reply('🚀 Bot is starting...');
  });
}

/**
 * Ask user for bot token if not provided
 */
async function promptBotToken() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question('Please enter your Telegram bot token: ', (token) => {
      rl.close();
      resolve(token.trim());
    });
  });
}

/**
 * Save the token for future use
 */
async function saveToken(token) {
  try {
    const envPath = '.env';
    let envContent = '';
    
    try {
      envContent = await fs.readFile(envPath, 'utf8');
    } catch (error) {
      // File doesn't exist, will create it
    }
    
    // Check if BOT_TOKEN is already set
    if (envContent.includes('BOT_TOKEN=')) {
      // Update existing token
      envContent = envContent.replace(/BOT_TOKEN=.*/g, `BOT_TOKEN=${token}`);
    } else {
      // Add token
      envContent += `\nBOT_TOKEN=${token}`;
    }
    
    await fs.writeFile(envPath, envContent.trim());
    logInfo('Bot token saved to .env file');
    
    // Update config
    config.token = token;
  } catch (error) {
    logError('Failed to save token:', error);
  }
}

/**
 * Get the bot instance
 */
function getBot() {
  if (!bot) {
    throw new Error('Bot is not initialized');
  }
  return bot;
}

module.exports = {
  initializeBot,
  getBot
};
