/**
 * User management feature for the Advanced Telegram Bot
 * Allows administrators to manage bot users
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, row, menuButton, backButton, dangerButton } = require('../../utils/buttons');
const { users } = require('../../core/database');
const { requirePermission } = require('../../middleware/auth');
const { sendNotification, sendConfirmationNotification } = require('../../utils/notifications');
const { formatDate } = require('../../utils/helpers');
const { ROLES } = require('../../config/permissions');

/**
 * Initialize the user management feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing user management feature');
    
    // Users command
    bot.command('users', requirePermission('manageUsers'), async (ctx) => {
      await showUserManagement(ctx);
    });
    
    // Handle user management callback queries
    bot.action(/^users(?::(.+))?$/, requirePermission('manageUsers'), async (ctx) => {
      const action = ctx.match[1];
      
      if (!action || action === 'manage') {
        await showUserManagement(ctx);
      } else if (action === 'list') {
        await listUsers(ctx);
      } else if (action === 'search') {
        await startUserSearch(ctx);
      } else if (action === 'stats') {
        await showUserStats(ctx);
      } else if (action.startsWith('view:')) {
        await viewUser(ctx, action.split(':')[1]);
      } else if (action.startsWith('ban:')) {
        await banUser(ctx, action.split(':')[1]);
      } else if (action.startsWith('unban:')) {
        await unbanUser(ctx, action.split(':')[1]);
      } else if (action.startsWith('delete:')) {
        await confirmDeleteUser(ctx, action.split(':')[1]);
      } else if (action.startsWith('confirmdelete:')) {
        await deleteUser(ctx, action.split(':')[1]);
      } else if (action.startsWith('page:')) {
        await listUsers(ctx, parseInt(action.split(':')[1]));
      }
      
      await ctx.answerCbQuery();
    });
    
    // Handle user search state
    bot.on('text', async (ctx, next) => {
      const userId = ctx.from.id.toString();
      const user = users.get(userId);
      
      if (user && user.state === 'user:search') {
        await processUserSearch(ctx, ctx.message.text);
        return;
      }
      
      return next();
    });
    
    logInfo('User management feature initialized');
  } catch (error) {
    logError('Failed to initialize user management feature', error);
  }
}

/**
 * Show user management menu
 * @param {Object} ctx - Telegraf context
 */
async function showUserManagement(ctx) {
  try {
    const userCount = users.count();
    
    const message = `
👥 *User Management*

Total Users: ${userCount}

Manage bot users, view statistics, and perform user actions.
`;

    const userManagementMenu = inlineKeyboard(
      [menuButton('📋 List Users', 'users:list')],
      [menuButton('🔍 Search User', 'users:search')],
      [menuButton('📊 User Statistics', 'users:stats')],
      [backButton('Back to Admin Panel', 'menu:admin')]
    );
    
    if (ctx.callbackQuery) {
      await ctx.editMessageText(message, {
        parse_mode: 'Markdown',
        reply_markup: userManagementMenu
      });
    } else {
      await ctx.reply(message, {
        parse_mode: 'Markdown',
        reply_markup: userManagementMenu
      });
    }
  } catch (error) {
    logError('Error showing user management menu', error);
    await sendNotification(ctx, 'Error showing user management menu. Please try again later.', 'error');
  }
}

/**
 * List all users
 * @param {Object} ctx - Telegraf context
 * @param {number} page - Page number (0-based)
 */
async function listUsers(ctx, page = 0) {
  try {
    const allUsers = users.getAll();
    const userArray = Object.entries(allUsers).map(([id, user]) => ({
      id,
      ...user
    }));
    
    // Sort by join date (newest first)
    userArray.sort((a, b) => new Date(b.joinDate) - new Date(a.joinDate));
    
    // Pagination
    const pageSize = 5;
    const totalPages = Math.ceil(userArray.length / pageSize);
    const currentPage = Math.min(page, totalPages - 1);
    const startIndex = currentPage * pageSize;
    const pageUsers = userArray.slice(startIndex, startIndex + pageSize);
    
    // Create user list
    let userList = `👥 *User List* (${userArray.length} total)\n\nPage ${currentPage + 1} of ${totalPages}\n\n`;
    
    pageUsers.forEach((user, index) => {
      const statusEmoji = user.role === ROLES.BANNED ? '🚫' : 
                         user.role === ROLES.OWNER ? '👑' : '👤';
      userList += `${statusEmoji} *${user.username || 'No username'}*\n`;
      userList += `ID: \`${user.id}\`\n`;
      userList += `Role: ${user.role}\n`;
      userList += `Joined: ${formatDate(user.joinDate, 'DD-MM-YYYY')}\n\n`;
    });
    
    // Create navigation buttons
    const buttons = [];
    
    // User action buttons
    pageUsers.forEach(user => {
      buttons.push([menuButton(`👁️ View ${user.username || user.id}`, `users:view:${user.id}`)]);
    });
    
    // Pagination buttons
    const navButtons = [];
    
    if (currentPage > 0) {
      navButtons.push(menuButton('⬅️ Previous', `users:page:${currentPage - 1}`));
    }
    
    navButtons.push(menuButton(`📄 ${currentPage + 1}/${totalPages}`, `users:stats`));
    
    if (currentPage < totalPages - 1) {
      navButtons.push(menuButton('Next ➡️', `users:page:${currentPage + 1}`));
    }
    
    buttons.push(navButtons);
    
    // Back button
    buttons.push([backButton('Back', 'users:manage')]);
    
    await ctx.editMessageText(userList, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(...buttons)
    });
  } catch (error) {
    logError('Error listing users', error);
    await sendNotification(ctx, 'Error listing users. Please try again later.', 'error');
  }
}

/**
 * Start user search
 * @param {Object} ctx - Telegraf context
 */
async function startUserSearch(ctx) {
  try {
    const userId = ctx.from.id.toString();
    
    // Update user state
    await users.set(userId, {
      state: 'user:search'
    });
    
    await ctx.editMessageText(
      '🔍 *Search User*\n\nPlease enter a user ID or username to search:',
      {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [backButton('Cancel', 'users:manage')]
        )
      }
    );
  } catch (error) {
    logError('Error starting user search', error);
    await sendNotification(ctx, 'Error starting user search. Please try again later.', 'error');
  }
}

/**
 * Process user search
 * @param {Object} ctx - Telegraf context
 * @param {string} query - Search query
 */
async function processUserSearch(ctx, query) {
  try {
    const adminId = ctx.from.id.toString();
    
    // Clear search state
    await users.set(adminId, {
      state: null
    });
    
    // Search for user
    const allUsers = users.getAll();
    let foundUser = null;
    let foundUserId = null;
    
    // Try exact ID match
    if (allUsers[query]) {
      foundUser = allUsers[query];
      foundUserId = query;
    } else {
      // Try username match (case-insensitive)
      const lowerQuery = query.toLowerCase().replace(/^@/, '');
      for (const [id, user] of Object.entries(allUsers)) {
        if (user.username && user.username.toLowerCase() === lowerQuery) {
          foundUser = user;
          foundUserId = id;
          break;
        }
      }
    }
    
    if (foundUser && foundUserId) {
      await viewUser(ctx, foundUserId);
    } else {
      await sendNotification(ctx, `User not found: ${query}`, 'error');
      await showUserManagement(ctx);
    }
  } catch (error) {
    logError('Error processing user search', error);
    await sendNotification(ctx, 'Error searching for user. Please try again later.', 'error');
  }
}

/**
 * Show user statistics
 * @param {Object} ctx - Telegraf context
 */
async function showUserStats(ctx) {
  try {
    const allUsers = users.getAll();
    const userCount = Object.keys(allUsers).length;
    
    // Count users by role
    const roleCounts = Object.values(allUsers).reduce((counts, user) => {
      counts[user.role] = (counts[user.role] || 0) + 1;
      return counts;
    }, {});
    
    // Count users by language
    const languageCounts = Object.values(allUsers).reduce((counts, user) => {
      const lang = user.language || 'unknown';
      counts[lang] = (counts[lang] || 0) + 1;
      return counts;
    }, {});
    
    // Calculate user growth
    const usersByMonth = {};
    Object.values(allUsers).forEach(user => {
      if (user.joinDate) {
        const month = user.joinDate.substring(0, 7); // YYYY-MM format
        usersByMonth[month] = (usersByMonth[month] || 0) + 1;
      }
    });
    
    // Sort months and get last 6
    const sortedMonths = Object.entries(usersByMonth)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6);
    
    // Create statistics message
    let statsMessage = `
📊 *User Statistics*

*Total Users:* ${userCount}

*Users by Role:*
${Object.entries(roleCounts).map(([role, count]) => {
  const emoji = role === ROLES.OWNER ? '👑' : role === ROLES.BANNED ? '🚫' : '👤';
  return `${emoji} ${role}: ${count}`;
}).join('\n')}

*Users by Language:*
${Object.entries(languageCounts).map(([lang, count]) => {
  const langEmojis = {
    'en': '🇬🇧',
    'id': '🇮🇩',
    'ar': '🇸🇦',
    'unknown': '❓'
  };
  const emoji = langEmojis[lang] || '🌐';
  return `${emoji} ${lang}: ${count}`;
}).join('\n')}

*User Growth (Last 6 Months):*
${sortedMonths.map(([month, count]) => {
  const [year, monthNum] = month.split('-');
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 
                     'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `📆 ${monthNames[parseInt(monthNum) - 1]} ${year}: +${count}`;
}).join('\n')}
`;

    await ctx.editMessageText(statsMessage, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(
        [backButton('Back to User Management', 'users:manage')]
      )
    });
  } catch (error) {
    logError('Error showing user statistics', error);
    await sendNotification(ctx, 'Error showing user statistics. Please try again later.', 'error');
  }
}

/**
 * View user details
 * @param {Object} ctx - Telegraf context
 * @param {string} userId - User ID
 */
async function viewUser(ctx, userId) {
  try {
    const user = users.get(userId);
    
    if (!user) {
      return sendNotification(ctx, 'User not found.', 'error');
    }
    
    // Format user details
    const joinDate = formatDate(user.joinDate, 'DD-MM-YYYY HH:mm');
    const lastActivity = user.lastActivity ? 
      formatDate(user.lastActivity, 'DD-MM-YYYY HH:mm') : 'Never';
    
    const userDetails = `
👤 *User Details*

*ID:* \`${userId}\`
*Username:* ${user.username ? '@' + user.username : 'Not set'}
*Name:* ${user.firstName || ''} ${user.lastName || ''}
*Role:* ${user.role}
*Language:* ${user.language || 'Default'}
*Joined:* ${joinDate}
*Last Activity:* ${lastActivity}
${user.location ? `*Location:* ${user.location.name || 'Custom location'}` : ''}
`;

    // Create action buttons based on user role
    const actionButtons = [];
    
    if (user.role === ROLES.BANNED) {
      actionButtons.push([menuButton('✅ Unban User', `users:unban:${userId}`)]);
    } else {
      actionButtons.push([menuButton('🚫 Ban User', `users:ban:${userId}`)]);
    }
    
    // Add delete button
    actionButtons.push([dangerButton('❌ Delete User', `users:delete:${userId}`)]);
    
    // Add back button
    actionButtons.push([backButton('Back to User List', 'users:list')]);
    
    await ctx.editMessageText(userDetails, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(...actionButtons)
    });
  } catch (error) {
    logError(`Error viewing user ${userId}`, error);
    await sendNotification(ctx, 'Error viewing user details. Please try again later.', 'error');
  }
}

/**
 * Ban user
 * @param {Object} ctx - Telegraf context
 * @param {string} userId - User ID
 */
async function banUser(ctx, userId) {
  try {
    const user = users.get(userId);
    
    if (!user) {
      return sendNotification(ctx, 'User not found.', 'error');
    }
    
    // Cannot ban owner
    if (user.role === ROLES.OWNER) {
      return sendNotification(ctx, 'Cannot ban bot owner.', 'error');
    }
    
    // Update user role
    await users.set(userId, {
      role: ROLES.BANNED
    });
    
    await sendNotification(ctx, `User ${user.username || userId} has been banned.`, 'success');
    
    // Show updated user details
    await viewUser(ctx, userId);
    
    // Notify the user
    try {
      await ctx.telegram.sendMessage(userId, 
        '🚫 *You have been banned*\n\nYou have been banned from using this bot. If you believe this is an error, please contact the bot administrator.',
        { parse_mode: 'Markdown' }
      );
    } catch (error) {
      logError(`Failed to notify user ${userId} about ban`, error);
    }
  } catch (error) {
    logError(`Error banning user ${userId}`, error);
    await sendNotification(ctx, 'Error banning user. Please try again later.', 'error');
  }
}

/**
 * Unban user
 * @param {Object} ctx - Telegraf context
 * @param {string} userId - User ID
 */
async function unbanUser(ctx, userId) {
  try {
    const user = users.get(userId);
    
    if (!user) {
      return sendNotification(ctx, 'User not found.', 'error');
    }
    
    // Update user role
    await users.set(userId, {
      role: ROLES.USER
    });
    
    await sendNotification(ctx, `User ${user.username || userId} has been unbanned.`, 'success');
    
    // Show updated user details
    await viewUser(ctx, userId);
    
    // Notify the user
    try {
      await ctx.telegram.sendMessage(userId, 
        '✅ *You have been unbanned*\n\nYour ban has been lifted. You can now use the bot again.',
        { parse_mode: 'Markdown' }
      );
    } catch (error) {
      logError(`Failed to notify user ${userId} about unban`, error);
    }
  } catch (error) {
    logError(`Error unbanning user ${userId}`, error);
    await sendNotification(ctx, 'Error unbanning user. Please try again later.', 'error');
  }
}

/**
 * Confirm user deletion
 * @param {Object} ctx - Telegraf context
 * @param {string} userId - User ID
 */
async function confirmDeleteUser(ctx, userId) {
  try {
    const user = users.get(userId);
    
    if (!user) {
      return sendNotification(ctx, 'User not found.', 'error');
    }
    
    // Cannot delete owner
    if (user.role === ROLES.OWNER) {
      return sendNotification(ctx, 'Cannot delete bot owner.', 'error');
    }
    
    // Send confirmation
    await sendConfirmationNotification(
      ctx,
      `Are you sure you want to delete user ${user.username || userId}? This action cannot be undone.`,
      `users:confirmdelete:${userId}`,
      `users:view:${userId}`,
      'warning'
    );
  } catch (error) {
    logError(`Error confirming user deletion ${userId}`, error);
    await sendNotification(ctx, 'Error processing deletion request. Please try again later.', 'error');
  }
}

/**
 * Delete user
 * @param {Object} ctx - Telegraf context
 * @param {string} userId - User ID
 */
async function deleteUser(ctx, userId) {
  try {
    const user = users.get(userId);
    
    if (!user) {
      return sendNotification(ctx, 'User not found.', 'error');
    }
    
    // Delete user
    const result = await users.delete(userId);
    
    if (result) {
      await sendNotification(ctx, `User ${user.username || userId} has been deleted.`, 'success');
      
      // Go back to user list
      await listUsers(ctx);
    } else {
      await sendNotification(ctx, 'Failed to delete user. Please try again.', 'error');
      await viewUser(ctx, userId);
    }
  } catch (error) {
    logError(`Error deleting user ${userId}`, error);
    await sendNotification(ctx, 'Error deleting user. Please try again later.', 'error');
  }
}

module.exports = {
  init,
  showUserManagement
};
