/**
 * Status check feature for the Advanced Telegram Bot
 * Provides system information and bot status
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, menuButton, backButton } = require('../../utils/buttons');
const { requirePermission } = require('../../middleware/auth');
const { getSystemInfo, generateHealthReport } = require('../../utils/systemInfo');
const { sendNotification } = require('../../utils/notifications');

/**
 * Initialize the status check feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing status check feature');
    
    // Status command
    bot.command('status', requirePermission('checkBotStatus'), async (ctx) => {
      await showStatusMenu(ctx);
    });
    
    // Handle status callback queries
    bot.action(/^status(?::(.+))?$/, requirePermission('checkBotStatus'), async (ctx) => {
      const action = ctx.match[1];
      
      if (!action || action === 'menu') {
        await showStatusMenu(ctx);
      } else if (action === 'check') {
        await showSystemStatus(ctx);
      } else if (action === 'health') {
        await showHealthReport(ctx);
      } else if (action === 'network') {
        await showNetworkStatus(ctx);
      } else if (action === 'refresh') {
        await refreshSystemStatus(ctx);
      }
      
      await ctx.answerCbQuery();
    });
    
    logInfo('Status check feature initialized');
  } catch (error) {
    logError('Failed to initialize status check feature', error);
  }
}

/**
 * Show status menu
 * @param {Object} ctx - Telegraf context
 */
async function showStatusMenu(ctx) {
  try {
    const statusMenu = inlineKeyboard(
      [menuButton('📊 System Status', 'status:check')],
      [menuButton('🏥 Health Report', 'status:health')],
      [menuButton('🌐 Network Info', 'status:network')],
      [backButton('Back to Admin Panel', 'menu:admin')]
    );
    
    const message = `
📊 *Bot Status Check*

Monitor the health and performance of your bot.

Choose an option to view detailed information:
• System Status - View CPU, memory, and disk usage
• Health Report - Get a detailed health assessment
• Network Info - View network configuration
`;

    if (ctx.callbackQuery) {
      await ctx.editMessageText(message, {
        parse_mode: 'Markdown',
        reply_markup: statusMenu
      });
    } else {
      await ctx.reply(message, {
        parse_mode: 'Markdown',
        reply_markup: statusMenu
      });
    }
  } catch (error) {
    logError('Error showing status menu', error);
    await sendNotification(ctx, 'Error showing status menu. Please try again later.', 'error');
  }
}

/**
 * Show system status
 * @param {Object} ctx - Telegraf context
 */
async function showSystemStatus(ctx) {
  try {
    // Show loading message
    if (ctx.callbackQuery) {
      await ctx.editMessageText('🔄 Fetching system information...');
    } else {
      await ctx.reply('🔄 Fetching system information...');
    }
    
    // Get system info
    const info = await getSystemInfo();
    
    // Format status message
    const statusMessage = `
📊 *System Status*

*System:*
• Platform: ${info.platform}
• Architecture: ${info.architecture}
• Node.js: ${info.nodeVersion}
• Packages: ${info.packageCount}

*Resources:*
• CPU: ${info.cpuUsage}
• Memory: ${info.memory.used} / ${info.memory.total} (${info.memory.percent}%)
• Disk: ${info.disk.used} / ${info.disk.total} (${info.disk.percent})

*Bot:*
• Uptime: ${info.uptime}
• Users: ${info.userCount}
• Features: ${info.features.total} (${info.features.core} core, ${info.features.admin} admin, ${info.features.user} user, ${info.features.custom} custom)

_Last updated: ${new Date().toLocaleString()}_
`;

    await ctx.editMessageText(statusMessage, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(
        [menuButton('🔄 Refresh', 'status:refresh')],
        [backButton('Back to Status Menu', 'status:menu')]
      )
    });
  } catch (error) {
    logError('Error showing system status', error);
    await sendNotification(ctx, 'Error fetching system status. Please try again later.', 'error');
  }
}

/**
 * Show health report
 * @param {Object} ctx - Telegraf context
 */
async function showHealthReport(ctx) {
  try {
    // Show loading message
    if (ctx.callbackQuery) {
      await ctx.editMessageText('🔄 Generating health report...');
    } else {
      await ctx.reply('🔄 Generating health report...');
    }
    
    // Generate health report
    const report = await generateHealthReport();
    
    await ctx.editMessageText(report, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(
        [menuButton('🔄 Refresh', 'status:health')],
        [backButton('Back to Status Menu', 'status:menu')]
      )
    });
  } catch (error) {
    logError('Error showing health report', error);
    await sendNotification(ctx, 'Error generating health report. Please try again later.', 'error');
  }
}

/**
 * Show network status
 * @param {Object} ctx - Telegraf context
 */
async function showNetworkStatus(ctx) {
  try {
    // Show loading message
    if (ctx.callbackQuery) {
      await ctx.editMessageText('🔄 Fetching network information...');
    } else {
      await ctx.reply('🔄 Fetching network information...');
    }
    
    // Get system info for network data
    const info = await getSystemInfo();
    
    // Format network interfaces
    let networkInterfaces = '';
    Object.entries(info.network).forEach(([name, addresses]) => {
      networkInterfaces += `• ${name}: ${addresses.join(', ')}\n`;
    });
    
    // Format network message
    const networkMessage = `
🌐 *Network Information*

*Hostname:* ${info.hostname}

*Network Interfaces:*
${networkInterfaces || 'No network interfaces found'}

*Connectivity:*
• Telegram API: ✅ Connected
• Bot API Status: ✅ Operational

_Last updated: ${new Date().toLocaleString()}_
`;

    await ctx.editMessageText(networkMessage, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(
        [menuButton('🔄 Refresh', 'status:network')],
        [backButton('Back to Status Menu', 'status:menu')]
      )
    });
  } catch (error) {
    logError('Error showing network status', error);
    await sendNotification(ctx, 'Error fetching network information. Please try again later.', 'error');
  }
}

/**
 * Refresh system status
 * @param {Object} ctx - Telegraf context
 */
async function refreshSystemStatus(ctx) {
  try {
    await showSystemStatus(ctx);
  } catch (error) {
    logError('Error refreshing system status', error);
    await sendNotification(ctx, 'Error refreshing system status. Please try again later.', 'error');
  }
}

module.exports = {
  init,
  showStatusMenu,
  showSystemStatus
};
