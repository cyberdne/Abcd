/**
 * Auto update feature for the Advanced Telegram Bot
 * Allows updating the bot from a Git repository
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, menuButton, backButton, confirmButton, cancelButton, row, dangerButton } = require('../../utils/buttons');
const { requirePermission } = require('../../middleware/auth');
const { sendNotification, sendConfirmationNotification } = require('../../utils/notifications');
const { updateBot, setRepositoryUrl, checkForUpdates, restartBot } = require('../../core/updateHandler');
const { users } = require('../../core/database');
const config = require('../../config/config');

/**
 * Initialize the auto update feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing auto update feature');
    
    // Update command
    bot.command('update', requirePermission('updateBot'), async (ctx) => {
      await showUpdateMenu(ctx);
    });
    
    // Handle update callback queries
    bot.action(/^update(?::(.+))?$/, requirePermission('updateBot'), async (ctx) => {
      const action = ctx.match[1];
      
      if (!action || action === 'menu') {
        await showUpdateMenu(ctx);
      } else if (action === 'check') {
        await checkBotUpdates(ctx);
      } else if (action === 'perform') {
        await confirmUpdate(ctx);
      } else if (action === 'confirm') {
        await performUpdate(ctx);
      } else if (action === 'cancel') {
        await cancelUpdate(ctx);
      } else if (action === 'setrepo') {
        await promptRepositoryUrl(ctx);
      } else if (action === 'restart') {
        await confirmRestart(ctx);
      } else if (action === 'confirmrestart') {
        await performRestart(ctx);
      }
      
      await ctx.answerCbQuery();
    });
    
    // Handle repository URL input
    bot.on('text', async (ctx, next) => {
      const userId = ctx.from.id.toString();
      const user = users.get(userId);
      
      if (user && user.state === 'update:repo') {
        await processRepositoryUrl(ctx, ctx.message.text);
        return;
      }
      
      return next();
    });
    
    logInfo('Auto update feature initialized');
  } catch (error) {
    logError('Failed to initialize auto update feature', error);
  }
}

/**
 * Show update menu
 * @param {Object} ctx - Telegraf context
 */
async function showUpdateMenu(ctx) {
  try {
    const repoUrl = config.autoUpdate.repositoryUrl || 'Not set';
    const isRepoSet = Boolean(config.autoUpdate.repositoryUrl);
    const autoUpdateEnabled = config.autoUpdate.enabled;
    
    const message = `
🔄 *Bot Update System*

Manage bot updates and repository settings.

*Current Settings:*
• Repository URL: \`${repoUrl}\`
• Auto-update: ${autoUpdateEnabled ? '✅ Enabled' : '❌ Disabled'}
• Check interval: ${config.autoUpdate.checkInterval / 60000} minutes

*Actions:*
• Check for Updates - Check if new updates are available
• Update Bot - Update the bot from the repository
• Set Repository - Change the repository URL
• Restart Bot - Restart the bot without updating
`;

    const updateMenu = [
      [menuButton('🔍 Check for Updates', 'update:check')]
    ];
    
    if (isRepoSet) {
      updateMenu.push([menuButton('⬆️ Update Bot', 'update:perform')]);
    }
    
    updateMenu.push(
      [menuButton('🔗 Set Repository', 'update:setrepo')],
      [dangerButton('🔄 Restart Bot', 'update:restart')],
      [backButton('Back to Admin Panel', 'menu:admin')]
    );
    
    if (ctx.callbackQuery) {
      await ctx.editMessageText(message, {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(...updateMenu)
      });
    } else {
      await ctx.reply(message, {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(...updateMenu)
      });
    }
  } catch (error) {
    logError('Error showing update menu', error);
    await sendNotification(ctx, 'Error showing update menu. Please try again later.', 'error');
  }
}

/**
 * Check for bot updates
 * @param {Object} ctx - Telegraf context
 */
async function checkBotUpdates(ctx) {
  try {
    // Check if repository URL is set
    if (!config.autoUpdate.repositoryUrl) {
      return sendNotification(
        ctx,
        'Repository URL is not set. Please set a repository URL first.',
        'error'
      );
    }
    
    await ctx.editMessageText('🔄 Checking for updates...');
    
    // Check for updates
    await checkForUpdates(ctx.telegram);
    
    // Check if we're behind
    const { exec } = require('child_process');
    const util = require('util');
    const execAsync = util.promisify(exec);
    
    try {
      const { stdout } = await execAsync('git rev-list HEAD...origin/main --count');
      const behindCount = parseInt(stdout.trim(), 10);
      
      if (behindCount > 0) {
        // Get commit messages
        const { stdout: commitMessages } = await execAsync(
          'git log HEAD..origin/main --pretty=format:"- %s" --abbrev-commit'
        );
        
        const updateMessage = `
🔄 *Updates Available*

${behindCount} new ${behindCount === 1 ? 'update is' : 'updates are'} available.

*Changes:*
${commitMessages.slice(0, 500)}
${commitMessages.length > 500 ? '...' : ''}

Use the "Update Bot" button to apply these updates.
`;

        await ctx.editMessageText(updateMessage, {
          parse_mode: 'Markdown',
          reply_markup: inlineKeyboard(
            [menuButton('⬆️ Update Bot', 'update:perform')],
            [backButton('Back to Update Menu', 'update:menu')]
          )
        });
      } else {
        await ctx.editMessageText(
          '✅ *Bot is Up to Date*\n\nYour bot is running the latest version.',
          {
            parse_mode: 'Markdown',
            reply_markup: inlineKeyboard(
              [backButton('Back to Update Menu', 'update:menu')]
            )
          }
        );
      }
    } catch (error) {
      throw new Error(`Failed to check updates: ${error.message}`);
    }
  } catch (error) {
    logError('Error checking for updates', error);
    await sendNotification(ctx, `Error checking for updates: ${error.message}`, 'error');
    
    // Go back to update menu
    await showUpdateMenu(ctx);
  }
}

/**
 * Confirm update
 * @param {Object} ctx - Telegraf context
 */
async function confirmUpdate(ctx) {
  try {
    // Check if repository URL is set
    if (!config.autoUpdate.repositoryUrl) {
      return sendNotification(
        ctx,
        'Repository URL is not set. Please set a repository URL first.',
        'error'
      );
    }
    
    await sendConfirmationNotification(
      ctx,
      'Are you sure you want to update the bot? This will pull the latest changes from the repository and may restart the bot.',
      'update:confirm',
      'update:cancel',
      'warning'
    );
  } catch (error) {
    logError('Error confirming update', error);
    await sendNotification(ctx, 'Error preparing update. Please try again later.', 'error');
  }
}

/**
 * Perform update
 * @param {Object} ctx - Telegraf context
 */
async function performUpdate(ctx) {
  try {
    await ctx.editMessageText('🔄 Starting update process...');
    
    // Perform update
    await updateBot(ctx.telegram, ctx);
  } catch (error) {
    logError('Error performing update', error);
    await sendNotification(ctx, `Error updating bot: ${error.message}`, 'error');
    
    // Go back to update menu
    await showUpdateMenu(ctx);
  }
}

/**
 * Cancel update
 * @param {Object} ctx - Telegraf context
 */
async function cancelUpdate(ctx) {
  try {
    await sendNotification(ctx, 'Update cancelled.', 'info');
    await showUpdateMenu(ctx);
  } catch (error) {
    logError('Error cancelling update', error);
    await sendNotification(ctx, 'Error cancelling update. Please try again later.', 'error');
  }
}

/**
 * Prompt for repository URL
 * @param {Object} ctx - Telegraf context
 */
async function promptRepositoryUrl(ctx) {
  try {
    const userId = ctx.from.id.toString();
    
    // Update user state
    await users.set(userId, {
      state: 'update:repo'
    });
    
    const currentUrl = config.autoUpdate.repositoryUrl || 'Not set';
    
    await ctx.editMessageText(
      `🔗 *Set Repository URL*\n\nCurrent URL: \`${currentUrl}\`\n\nPlease enter the new repository URL (HTTPS or SSH):`,
      {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [backButton('Cancel', 'update:menu')]
        )
      }
    );
  } catch (error) {
    logError('Error prompting for repository URL', error);
    await sendNotification(ctx, 'Error processing repository URL request. Please try again later.', 'error');
  }
}

/**
 * Process repository URL
 * @param {Object} ctx - Telegraf context
 * @param {string} url - Repository URL
 */
async function processRepositoryUrl(ctx, url) {
  try {
    const userId = ctx.from.id.toString();
    
    // Clear user state
    await users.set(userId, {
      state: null
    });
    
    // Validate URL
    if (!url.startsWith('https://') && !url.startsWith('git@')) {
      await sendNotification(
        ctx,
        'Invalid repository URL. URL must start with https:// or git@',
        'error'
      );
      return showUpdateMenu(ctx);
    }
    
    // Update repository URL
    await setRepositoryUrl(url);
    
    await sendNotification(
      ctx,
      `Repository URL set to: ${url}`,
      'success'
    );
    
    // Show update menu
    await showUpdateMenu(ctx);
  } catch (error) {
    logError('Error processing repository URL', error);
    await sendNotification(ctx, `Error setting repository URL: ${error.message}`, 'error');
    
    // Go back to update menu
    await showUpdateMenu(ctx);
  }
}

/**
 * Confirm restart
 * @param {Object} ctx - Telegraf context
 */
async function confirmRestart(ctx) {
  try {
    await sendConfirmationNotification(
      ctx,
      'Are you sure you want to restart the bot? This will immediately terminate the current process and rely on a process manager to restart it.',
      'update:confirmrestart',
      'update:cancel',
      'warning'
    );
  } catch (error) {
    logError('Error confirming restart', error);
    await sendNotification(ctx, 'Error preparing restart. Please try again later.', 'error');
  }
}

/**
 * Perform restart
 * @param {Object} ctx - Telegraf context
 */
async function performRestart(ctx) {
  try {
    await ctx.editMessageText('🔄 Restarting bot...');
    
    // Wait a moment for the message to be sent
    setTimeout(() => {
      restartBot();
    }, 2000);
  } catch (error) {
    logError('Error restarting bot', error);
    await sendNotification(ctx, `Error restarting bot: ${error.message}`, 'error');
    
    // Go back to update menu
    await showUpdateMenu(ctx);
  }
}

module.exports = {
  init,
  showUpdateMenu
};
