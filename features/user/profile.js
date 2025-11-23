/**
 * User profile feature for the Advanced Telegram Bot
 * Allows users to view and edit their profile information
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, menuButton, backButton } = require('../../utils/buttons');
const { users } = require('../../core/database');
const { formatDate } = require('../../utils/helpers');
const { sendNotification } = require('../../utils/notifications');

/**
 * Initialize the profile feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing profile feature');
    
    // Profile command
    bot.command('profile', async (ctx) => {
      await showProfile(ctx);
    });
    
    // Handle profile callback queries
    bot.action(/^profile(?::(.+))?$/, async (ctx) => {
      const action = ctx.match[1];
      
      if (!action || action === 'view') {
        await showProfile(ctx);
      } else if (action === 'edit') {
        await showEditProfile(ctx);
      } else if (action.startsWith('edit:')) {
        await handleProfileEdit(ctx, action.split(':')[1]);
      }
      
      await ctx.answerCbQuery();
    });
    
    // Handle profile edit state
    bot.on('message', async (ctx, next) => {
      const userId = ctx.from.id.toString();
      const user = users.get(userId);
      
      if (user && user.state && user.state.startsWith('profile:edit:')) {
        const field = user.state.split(':')[2];
        await processProfileEdit(ctx, field);
        return;
      }
      
      return next();
    });
    
    logInfo('Profile feature initialized');
  } catch (error) {
    logError('Failed to initialize profile feature', error);
  }
}

/**
 * Show user profile
 * @param {Object} ctx - Telegraf context
 */
async function showProfile(ctx) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    
    if (!user) {
      return sendNotification(ctx, 'User profile not found.', 'error');
    }
    
    // Format join date
    const joinDate = formatDate(user.joinDate, 'DD-MM-YYYY');
    
    // Format last activity
    const lastActivity = user.lastActivity ? 
      formatDate(user.lastActivity, 'DD-MM-YYYY HH:mm') : 'Never';
    
    // Create profile text
    const profileText = `
👤 *Your Profile*

*Username:* ${user.username ? '@' + user.username : 'Not set'}
*Name:* ${user.firstName || ''} ${user.lastName || ''}
*User ID:* \`${userId}\`
*Role:* ${user.role.charAt(0).toUpperCase() + user.role.slice(1)}
*Language:* ${user.language || 'Default'}
*Joined:* ${joinDate}
*Last Active:* ${lastActivity}
`;

    const profileMenu = inlineKeyboard(
      [menuButton('✏️ Edit Profile', 'profile:edit')],
      [menuButton('🌐 Change Language', 'language:settings')],
      [backButton('Back to Main Menu', 'menu')]
    );
    
    if (ctx.callbackQuery) {
      await ctx.editMessageText(profileText, {
        parse_mode: 'Markdown',
        reply_markup: profileMenu
      });
    } else {
      await ctx.reply(profileText, {
        parse_mode: 'Markdown',
        reply_markup: profileMenu
      });
    }
  } catch (error) {
    logError('Error showing profile', error);
    await sendNotification(ctx, 'Error showing profile. Please try again later.', 'error');
  }
}

/**
 * Show edit profile menu
 * @param {Object} ctx - Telegraf context
 */
async function showEditProfile(ctx) {
  try {
    const editMenu = inlineKeyboard(
      [menuButton('✏️ Edit Name', 'profile:edit:name')],
      [backButton('Back to Profile', 'profile:view')]
    );
    
    await ctx.editMessageText(
      '✏️ *Edit Profile*\n\nSelect a field to edit:',
      {
        parse_mode: 'Markdown',
        reply_markup: editMenu
      }
    );
  } catch (error) {
    logError('Error showing edit profile menu', error);
    await sendNotification(ctx, 'Error showing edit options. Please try again later.', 'error');
  }
}

/**
 * Handle profile edit selection
 * @param {Object} ctx - Telegraf context
 * @param {string} field - Field to edit
 */
async function handleProfileEdit(ctx, field) {
  try {
    const userId = ctx.from.id.toString();
    let message = '';
    
    // Update user state to track edit field
    await users.set(userId, {
      state: `profile:edit:${field}`
    });
    
    switch (field) {
      case 'name':
        message = '✏️ Please enter your new name:';
        break;
      default:
        message = '❌ Invalid edit option.';
        break;
    }
    
    const cancelMenu = inlineKeyboard(
      [backButton('Cancel', 'profile:view')]
    );
    
    await ctx.editMessageText(message, {
      reply_markup: cancelMenu
    });
  } catch (error) {
    logError(`Error handling profile edit: ${field}`, error);
    await sendNotification(ctx, 'Error processing edit request. Please try again later.', 'error');
  }
}

/**
 * Process profile edit input
 * @param {Object} ctx - Telegraf context
 * @param {string} field - Field being edited
 */
async function processProfileEdit(ctx, field) {
  try {
    const userId = ctx.from.id.toString();
    const value = ctx.message.text;
    
    // Clear user state
    await users.set(userId, {
      state: null
    });
    
    let updateData = {};
    let responseMessage = '';
    
    switch (field) {
      case 'name':
        // Parse first and last name
        const nameParts = value.split(' ');
        const firstName = nameParts[0];
        const lastName = nameParts.slice(1).join(' ') || '';
        
        updateData = {
          firstName,
          lastName: lastName || null
        };
        
        responseMessage = 'Name updated successfully!';
        break;
      
      default:
        responseMessage = 'Invalid field.';
        break;
    }
    
    // Update user data
    if (Object.keys(updateData).length > 0) {
      await users.set(userId, updateData);
    }
    
    await sendNotification(ctx, responseMessage, 'success');
    
    // Show updated profile
    await showProfile(ctx);
  } catch (error) {
    logError(`Error processing profile edit for ${field}`, error);
    await sendNotification(ctx, 'Error updating profile. Please try again later.', 'error');
  }
}

module.exports = {
  init,
  showProfile
};
