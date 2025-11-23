/**
 * Main menu feature for the Advanced Telegram Bot
 * Provides the main entry point and navigation for all bot features
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, row, menuButton, settingsButton } = require('../../utils/buttons');
const { hasPermission } = require('../../config/permissions');
const { settings } = require('../../core/database');

/**
 * Initialize the menu feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing menu feature');
    
    // Main menu command
    bot.command(['start', 'menu'], async (ctx) => {
      await showMainMenu(ctx);
    });
    
    // Handle menu callback queries
    bot.action(/^menu(?::(.+))?$/, async (ctx) => {
      const section = ctx.match[1];
      
      if (!section) {
        // Main menu
        await showMainMenu(ctx);
      } else {
        // Sub-menu
        await showSubMenu(ctx, section);
      }
      
      await ctx.answerCbQuery();
    });
    
    logInfo('Menu feature initialized');
  } catch (error) {
    logError('Failed to initialize menu feature', error);
  }
}

/**
 * Show main menu
 * @param {Object} ctx - Telegraf context
 */
async function showMainMenu(ctx) {
  try {
    // Get current menu layout
    const menuLayout = settings.get('menuLayout') || 'grid';
    
    // Create menu buttons based on user permissions
    const buttons = [];
    
    // User features
    if (ctx.hasPermission('viewPrayerSchedule')) {
      buttons.push(menuButton('🕌 Prayer Schedule', 'menu:prayer'));
    }
    
    // Profile and settings
    buttons.push(menuButton('👤 Profile & Settings', 'menu:profile'));
    
    // Admin features for owner
    if (ctx.hasPermission('manageUsers') || 
        ctx.hasPermission('broadcastMessage') || 
        ctx.hasPermission('checkBotStatus') ||
        ctx.hasPermission('manageFeatures')) {
      buttons.push(menuButton('⚙️ Admin Panel', 'menu:admin'));
    }
    
    // Help
    buttons.push(menuButton('❓ Help', 'menu:help'));
    
    // Create menu layout based on selected style
    let keyboard;
    switch (menuLayout) {
      case 'grid':
        keyboard = inlineKeyboard(
          row(buttons[0], buttons[1]),
          buttons.length > 2 ? row(buttons[2], buttons[3] || buttons[2]) : []
        );
        break;
      case 'list':
        keyboard = inlineKeyboard(
          ...buttons.map(button => [button])
        );
        break;
      case 'compact':
        keyboard = inlineKeyboard(
          ...chunkArray(buttons, 3).map(row => row)
        );
        break;
      case 'extended':
        keyboard = inlineKeyboard(
          ...buttons.map(button => [button]),
          [settingsButton('⚙️ Customize Menu', 'settings:menu')]
        );
        break;
      default:
        keyboard = inlineKeyboard(
          row(buttons[0], buttons[1]),
          buttons.length > 2 ? row(buttons[2], buttons[3] || buttons[2]) : []
        );
    }
    
    // User greeting
    const userName = ctx.from.first_name || 'there';
    const userRole = ctx.user ? ctx.user.role.charAt(0).toUpperCase() + ctx.user.role.slice(1) : 'User';
    
    await ctx.reply(
      `🎯 *Welcome, ${userName}!*\n\nChoose an option from the menu below:\n\n_Your role: ${userRole}_`,
      {
        parse_mode: 'Markdown',
        reply_markup: keyboard
      }
    );
  } catch (error) {
    logError('Error showing main menu', error);
    await ctx.reply('❌ Error showing menu. Please try again later.');
  }
}

/**
 * Show sub-menu based on section
 * @param {Object} ctx - Telegraf context
 * @param {string} section - Menu section
 */
async function showSubMenu(ctx, section) {
  try {
    switch (section) {
      case 'profile':
        await showProfileMenu(ctx);
        break;
      case 'admin':
        await showAdminMenu(ctx);
        break;
      case 'prayer':
        await showPrayerMenu(ctx);
        break;
      case 'help':
        await showHelpMenu(ctx);
        break;
      default:
        await showMainMenu(ctx);
    }
  } catch (error) {
    logError(`Error showing ${section} menu`, error);
    await ctx.reply(`❌ Error showing ${section} menu. Please try again later.`);
  }
}

/**
 * Show profile menu
 * @param {Object} ctx - Telegraf context
 */
async function showProfileMenu(ctx) {
  const buttons = [
    [menuButton('👤 My Profile', 'profile:view')],
    [menuButton('🌐 Language Settings', 'language:settings')]
  ];
  
  // Add back button
  buttons.push([menuButton('◀️ Back to Main Menu', 'menu')]);
  
  await ctx.editMessageText(
    '👤 *Profile & Settings*\n\nManage your profile and bot preferences:',
    {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(...buttons)
    }
  );
}

/**
 * Show admin menu
 * @param {Object} ctx - Telegraf context
 */
async function showAdminMenu(ctx) {
  const buttons = [];
  
  if (ctx.hasPermission('broadcastMessage')) {
    buttons.push([menuButton('📣 Broadcast Message', 'broadcast:menu')]);
  }
  
  if (ctx.hasPermission('manageUsers')) {
    buttons.push([menuButton('👥 User Management', 'users:manage')]);
  }
  
  if (ctx.hasPermission('checkBotStatus')) {
    buttons.push([menuButton('📊 Bot Status', 'status:check')]);
  }
  
  if (ctx.hasPermission('updateBot')) {
    buttons.push([menuButton('🔄 Update Bot', 'update:menu')]);
  }
  
  if (ctx.hasPermission('configureRateLimit')) {
    buttons.push([menuButton('⚡ Rate Limits', 'ratelimit:config')]);
  }
  
  if (ctx.hasPermission('manageFeatures')) {
    buttons.push([menuButton('🔧 Feature Manager', 'feature:manage')]);
  }
  
  // Add settings button
  buttons.push([menuButton('⚙️ Bot Settings', 'settings:bot')]);
  
  // Add back button
  buttons.push([menuButton('◀️ Back to Main Menu', 'menu')]);
  
  await ctx.editMessageText(
    '⚙️ *Admin Panel*\n\nAccess administrative functions:',
    {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(...buttons)
    }
  );
}

/**
 * Show prayer menu
 * @param {Object} ctx - Telegraf context
 */
async function showPrayerMenu(ctx) {
  const buttons = [
    [menuButton('📅 Today\'s Prayer Times', 'prayer:today')],
    [menuButton('📍 Set Location', 'prayer:location')],
    [menuButton('🔔 Notification Settings', 'prayer:notifications')]
  ];
  
  // Add admin-only settings if user has permission
  if (ctx.hasPermission('configurePrayers')) {
    buttons.push([menuButton('⚙️ Prayer Settings', 'prayer:settings')]);
  }
  
  // Add back button
  buttons.push([menuButton('◀️ Back to Main Menu', 'menu')]);
  
  await ctx.editMessageText(
    '🕌 *Prayer Times*\n\nAccess prayer times and related settings:',
    {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(...buttons)
    }
  );
}

/**
 * Show help menu
 * @param {Object} ctx - Telegraf context
 */
async function showHelpMenu(ctx) {
  const buttons = [
    [menuButton('📚 Commands List', 'help:commands')],
    [menuButton('❓ FAQ', 'help:faq')],
    [menuButton('🔍 How to Use', 'help:howto')],
    [menuButton('◀️ Back to Main Menu', 'menu')]
  ];
  
  await ctx.editMessageText(
    '❓ *Help & Information*\n\nGet help with using the bot:',
    {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(...buttons)
    }
  );
}

/**
 * Helper function to chunk arrays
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

module.exports = {
  init,
  showMainMenu
};
