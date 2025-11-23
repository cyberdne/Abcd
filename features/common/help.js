/**
 * Help feature for the Advanced Telegram Bot
 * Provides help and usage information to users
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, menuButton, row, backButton } = require('../../utils/buttons');

/**
 * Initialize the help feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing help feature');
    
    // Help command
    bot.command('help', async (ctx) => {
      await showHelpMenu(ctx);
    });
    
    // Handle help callback queries
    bot.action(/^help(?::(.+))?$/, async (ctx) => {
      const section = ctx.match[1];
      
      if (!section) {
        // Main help menu
        await showHelpMenu(ctx);
      } else {
        // Help section
        await showHelpSection(ctx, section);
      }
      
      await ctx.answerCbQuery();
    });
    
    logInfo('Help feature initialized');
  } catch (error) {
    logError('Failed to initialize help feature', error);
  }
}

/**
 * Show main help menu
 * @param {Object} ctx - Telegraf context
 */
async function showHelpMenu(ctx) {
  try {
    const helpMenu = inlineKeyboard(
      [menuButton('📚 Commands List', 'help:commands')],
      [menuButton('❓ FAQ', 'help:faq')],
      [menuButton('🔍 How to Use', 'help:howto')],
      [menuButton('📞 Contact Support', 'help:contact')],
      [backButton('Back to Main Menu', 'menu')]
    );
    
    await ctx.reply(
      '❓ *Help & Information*\n\nSelect a topic to get help with:',
      {
        parse_mode: 'Markdown',
        reply_markup: helpMenu
      }
    );
  } catch (error) {
    logError('Error showing help menu', error);
    await ctx.reply('❌ Error showing help menu. Please try again later.');
  }
}

/**
 * Show help section
 * @param {Object} ctx - Telegraf context
 * @param {string} section - Help section
 */
async function showHelpSection(ctx, section) {
  try {
    let text = '';
    
    switch (section) {
      case 'commands':
        text = getCommandsHelp();
        break;
      case 'faq':
        text = getFAQHelp();
        break;
      case 'howto':
        text = getHowToHelp();
        break;
      case 'contact':
        text = getContactHelp();
        break;
      default:
        text = '❓ *Help & Information*\n\nSelect a topic to get help with:';
        break;
    }
    
    const helpMenu = inlineKeyboard(
      [backButton('Back to Help Menu', 'help')]
    );
    
    await ctx.editMessageText(text, {
      parse_mode: 'Markdown',
      reply_markup: helpMenu
    });
  } catch (error) {
    logError(`Error showing help section: ${section}`, error);
    await ctx.reply(`❌ Error showing help for ${section}. Please try again later.`);
  }
}

/**
 * Get commands help text
 * @returns {string} - Commands help text
 */
function getCommandsHelp() {
  return `📚 *Available Commands*

*Basic Commands:*
/start - Start the bot and show main menu
/menu - Display the main menu
/help - Show this help message
/profile - View and edit your profile

*Prayer Times:*
/prayer - View today's prayer times
/setlocation - Set your location for prayer times

*Settings:*
/language - Change bot language
/settings - Change bot settings

*For Admins Only:*
/broadcast - Send message to all users
/users - Manage bot users
/status - Check bot status
/update - Update the bot
/ratelimit - Configure rate limits
/features - Manage bot features

Use /help followed by a command to get more information about it.
Example: /help prayer`;
}

/**
 * Get FAQ help text
 * @returns {string} - FAQ help text
 */
function getFAQHelp() {
  return `❓ *Frequently Asked Questions*

*Q: How do I change the bot's language?*
A: Use the /language command or go to Profile & Settings > Language Settings in the main menu.

*Q: How accurate are the prayer times?*
A: Prayer times are calculated using standard methods. You can adjust the calculation method in Prayer Times > Prayer Settings.

*Q: Why am I not receiving prayer notifications?*
A: Make sure you have enabled notifications in Prayer Times > Notification Settings and that you have set your location correctly.

*Q: How can I report a bug or suggest a feature?*
A: Use the "Contact Support" option in the help menu to send a message to the bot owner.

*Q: Can I use this bot in a group chat?*
A: Yes, the bot works in both private and group chats, though some features may only be available in private chats.

*Q: How do I become an admin of the bot?*
A: Only the bot owner can assign admin privileges to users.

*Q: Is my data secure?*
A: Yes, your data is stored securely and not shared with third parties.`;
}

/**
 * Get how-to help text
 * @returns {string} - How-to help text
 */
function getHowToHelp() {
  return `🔍 *How to Use the Bot*

*Getting Started:*
1. Start with /start or /menu to see the main menu
2. Set your location for prayer times
3. Customize your notification settings

*Using Prayer Times:*
1. Go to Prayer Times in the main menu
2. View today's prayer times
3. Set up notifications if desired

*Customizing the Bot:*
1. Go to Profile & Settings
2. Change language or other preferences
3. The bot will remember your settings

*For Admins:*
1. Access the Admin Panel from the main menu
2. Manage users, features, and settings
3. Send broadcasts to all users
4. Check bot status and update if needed

*Navigation Tips:*
• Use the back buttons to navigate between menus
• Most actions can be performed via the menu buttons
• You can also use commands directly if you prefer`;
}

/**
 * Get contact help text
 * @returns {string} - Contact help text
 */
function getContactHelp() {
  return `📞 *Contact Support*

If you need help or want to report an issue, you can contact the bot owner directly.

*To report a bug:*
• Describe the issue clearly
• Include steps to reproduce the problem
• Mention what you expected to happen

*To suggest a feature:*
• Describe the feature in detail
• Explain how it would be useful

*Response time:*
The bot owner will try to respond as soon as possible, typically within 24-48 hours.

Use the button below to send a message to the bot owner:`;
}

module.exports = {
  init,
  showHelpMenu,
  showHelpSection
};
