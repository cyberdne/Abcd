/**
 * Broadcast feature for the Advanced Telegram Bot
 * Allows sending messages to all users
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, row, menuButton, backButton, confirmButton, cancelButton } = require('../../utils/buttons');
const { users } = require('../../core/database');
const { requirePermission } = require('../../middleware/auth');
const { sendNotification } = require('../../utils/notifications');

/**
 * Initialize the broadcast feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing broadcast feature');
    
    // Broadcast command
    bot.command('broadcast', requirePermission('broadcastMessage'), async (ctx) => {
      await showBroadcastMenu(ctx);
    });
    
    // Handle broadcast callback queries
    bot.action(/^broadcast(?::(.+))?$/, requirePermission('broadcastMessage'), async (ctx) => {
      const action = ctx.match[1];
      
      if (!action || action === 'menu') {
        await showBroadcastMenu(ctx);
      } else if (action === 'text') {
        await startTextBroadcast(ctx);
      } else if (action === 'photo') {
        await startPhotoBroadcast(ctx);
      } else if (action === 'video') {
        await startVideoBroadcast(ctx);
      } else if (action === 'confirm') {
        await confirmBroadcast(ctx);
      } else if (action === 'cancel') {
        await cancelBroadcast(ctx);
      } else if (action === 'preview') {
        await previewBroadcast(ctx);
      }
      
      await ctx.answerCbQuery();
    });
    
    // Handle broadcast message/media state
    bot.on(['text', 'photo', 'video'], async (ctx, next) => {
      const userId = ctx.from.id.toString();
      const user = users.get(userId);
      
      if (user && user.state && user.state.startsWith('broadcast:')) {
        await processBroadcastInput(ctx);
        return;
      }
      
      return next();
    });
    
    logInfo('Broadcast feature initialized');
  } catch (error) {
    logError('Failed to initialize broadcast feature', error);
  }
}

/**
 * Show broadcast menu
 * @param {Object} ctx - Telegraf context
 */
async function showBroadcastMenu(ctx) {
  try {
    const broadcastMenu = inlineKeyboard(
      [menuButton('📝 Text Broadcast', 'broadcast:text')],
      [menuButton('📷 Photo Broadcast', 'broadcast:photo')],
      [menuButton('🎬 Video Broadcast', 'broadcast:video')],
      [backButton('Back to Admin Panel', 'menu:admin')]
    );
    
    const message = `
📣 *Broadcast Message*

Send a message to all users of the bot.

*Choose broadcast type:*
• Text - Send a text message
• Photo - Send an image with caption
• Video - Send a video with caption

*Note:* 
- Use broadcasts responsibly
- All users will receive the message
- Include clear and relevant information
`;

    if (ctx.callbackQuery) {
      await ctx.editMessageText(message, {
        parse_mode: 'Markdown',
        reply_markup: broadcastMenu
      });
    } else {
      await ctx.reply(message, {
        parse_mode: 'Markdown',
        reply_markup: broadcastMenu
      });
    }
  } catch (error) {
    logError('Error showing broadcast menu', error);
    await sendNotification(ctx, 'Error showing broadcast menu. Please try again later.', 'error');
  }
}

/**
 * Start text broadcast
 * @param {Object} ctx - Telegraf context
 */
async function startTextBroadcast(ctx) {
  try {
    const userId = ctx.from.id.toString();
    
    // Update user state
    await users.set(userId, {
      state: 'broadcast:text'
    });
    
    await ctx.editMessageText(
      `📝 *Text Broadcast*\n\nPlease send the text message you want to broadcast to all users. You can use Markdown formatting.\n\n*Preview:* Send your message to see a preview before confirming.`,
      {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [cancelButton('Cancel', 'broadcast:cancel')]
        )
      }
    );
  } catch (error) {
    logError('Error starting text broadcast', error);
    await sendNotification(ctx, 'Error starting broadcast. Please try again later.', 'error');
  }
}

/**
 * Start photo broadcast
 * @param {Object} ctx - Telegraf context
 */
async function startPhotoBroadcast(ctx) {
  try {
    const userId = ctx.from.id.toString();
    
    // Update user state
    await users.set(userId, {
      state: 'broadcast:photo'
    });
    
    await ctx.editMessageText(
      `📷 *Photo Broadcast*\n\nPlease send the photo you want to broadcast. You can include a caption with Markdown formatting.\n\n*Preview:* Your photo will be shown for preview before confirming.`,
      {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [cancelButton('Cancel', 'broadcast:cancel')]
        )
      }
    );
  } catch (error) {
    logError('Error starting photo broadcast', error);
    await sendNotification(ctx, 'Error starting broadcast. Please try again later.', 'error');
  }
}

/**
 * Start video broadcast
 * @param {Object} ctx - Telegraf context
 */
async function startVideoBroadcast(ctx) {
  try {
    const userId = ctx.from.id.toString();
    
    // Update user state
    await users.set(userId, {
      state: 'broadcast:video'
    });
    
    await ctx.editMessageText(
      `🎬 *Video Broadcast*\n\nPlease send the video you want to broadcast. You can include a caption with Markdown formatting.\n\n*Preview:* Your video will be shown for preview before confirming.`,
      {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [cancelButton('Cancel', 'broadcast:cancel')]
        )
      }
    );
  } catch (error) {
    logError('Error starting video broadcast', error);
    await sendNotification(ctx, 'Error starting broadcast. Please try again later.', 'error');
  }
}

/**
 * Process broadcast input
 * @param {Object} ctx - Telegraf context
 */
async function processBroadcastInput(ctx) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    
    if (!user || !user.state) return;
    
    const broadcastType = user.state.split(':')[1];
    let broadcastContent = {};
    
    // Process based on broadcast type
    if (broadcastType === 'text' && ctx.message.text) {
      broadcastContent = {
        type: 'text',
        text: ctx.message.text
      };
    } else if (broadcastType === 'photo' && ctx.message.photo) {
      const photo = ctx.message.photo[ctx.message.photo.length - 1]; // Get highest resolution
      
      broadcastContent = {
        type: 'photo',
        fileId: photo.file_id,
        caption: ctx.message.caption || ''
      };
    } else if (broadcastType === 'video' && ctx.message.video) {
      broadcastContent = {
        type: 'video',
        fileId: ctx.message.video.file_id,
        caption: ctx.message.caption || ''
      };
    } else {
      return sendNotification(ctx, 'Invalid content for this broadcast type.', 'error');
    }
    
    // Save broadcast content
    await users.set(userId, {
      broadcast: broadcastContent
    });
    
    // Show preview
    await previewBroadcast(ctx);
  } catch (error) {
    logError('Error processing broadcast input', error);
    await sendNotification(ctx, 'Error processing your broadcast. Please try again.', 'error');
  }
}

/**
 * Preview broadcast
 * @param {Object} ctx - Telegraf context
 */
async function previewBroadcast(ctx) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    
    if (!user || !user.broadcast) {
      return sendNotification(ctx, 'No broadcast content found.', 'error');
    }
    
    // Send preview based on type
    const { type, text, fileId, caption } = user.broadcast;
    
    // Send confirmation message
    const confirmMessage = `
📢 *Broadcast Preview*

Type: ${getTypeEmoji(type)} ${type.charAt(0).toUpperCase() + type.slice(1)}
${type === 'text' ? `\n${text}` : type === 'photo' || type === 'video' ? `\nCaption: ${caption || 'No caption'}` : ''}

*Confirm sending this broadcast to all users?*
`;

    await sendNotification(ctx, 'Preview of your broadcast:', 'info');
    
    // Send actual preview
    let previewMessage;
    if (type === 'text') {
      previewMessage = await ctx.reply(text, { parse_mode: 'Markdown' });
    } else if (type === 'photo') {
      previewMessage = await ctx.replyWithPhoto(fileId, {
        caption,
        parse_mode: 'Markdown'
      });
    } else if (type === 'video') {
      previewMessage = await ctx.replyWithVideo(fileId, {
        caption,
        parse_mode: 'Markdown'
      });
    }
    
    // Send confirmation request
    await ctx.reply(confirmMessage, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(
        row(
          confirmButton('Confirm & Send', 'broadcast:confirm'),
          cancelButton('Cancel', 'broadcast:cancel')
        )
      )
    });
  } catch (error) {
    logError('Error previewing broadcast', error);
    await sendNotification(ctx, 'Error generating preview. Please try again.', 'error');
  }
}

/**
 * Confirm and send broadcast
 * @param {Object} ctx - Telegraf context
 */
async function confirmBroadcast(ctx) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    
    if (!user || !user.broadcast) {
      return sendNotification(ctx, 'No broadcast content found.', 'error');
    }
    
    // Get all users
    const allUsers = users.getAll();
    const userCount = Object.keys(allUsers).length;
    
    await sendNotification(ctx, `Broadcasting message to ${userCount} users...`, 'info');
    
    // Start broadcast
    const result = await sendBroadcastToAll(ctx, user.broadcast, allUsers);
    
    // Clear broadcast data and state
    await users.set(userId, {
      state: null,
      broadcast: null
    });
    
    // Show results
    await ctx.reply(
      `📣 *Broadcast Completed*\n\nSent to ${result.success} out of ${result.total} users.\n${result.failed > 0 ? `Failed: ${result.failed}` : 'All messages sent successfully!'}`,
      {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [menuButton('Back to Broadcast Menu', 'broadcast:menu')]
        )
      }
    );
  } catch (error) {
    logError('Error confirming broadcast', error);
    await sendNotification(ctx, 'Error sending broadcast. Please try again later.', 'error');
  }
}

/**
 * Cancel broadcast
 * @param {Object} ctx - Telegraf context
 */
async function cancelBroadcast(ctx) {
  try {
    const userId = ctx.from.id.toString();
    
    // Clear broadcast data and state
    await users.set(userId, {
      state: null,
      broadcast: null
    });
    
    await sendNotification(ctx, 'Broadcast cancelled.', 'info');
    await showBroadcastMenu(ctx);
  } catch (error) {
    logError('Error cancelling broadcast', error);
    await sendNotification(ctx, 'Error cancelling broadcast. Please try again later.', 'error');
  }
}

/**
 * Send broadcast to all users
 * @param {Object} ctx - Telegraf context
 * @param {Object} broadcast - Broadcast content
 * @param {Object} allUsers - All users
 * @returns {Promise<Object>} - Broadcast results
 */
async function sendBroadcastToAll(ctx, broadcast, allUsers) {
  const result = {
    total: Object.keys(allUsers).length,
    success: 0,
    failed: 0
  };
  
  const { type, text, fileId, caption } = broadcast;
  
  // Send messages with a delay to avoid hitting rate limits
  for (const [userId, userData] of Object.entries(allUsers)) {
    try {
      // Skip banned users
      if (userData.role === 'banned') {
        result.total--;
        continue;
      }
      
      // Send message based on type
      if (type === 'text') {
        await ctx.telegram.sendMessage(userId, text, { parse_mode: 'Markdown' });
      } else if (type === 'photo') {
        await ctx.telegram.sendPhoto(userId, fileId, {
          caption,
          parse_mode: 'Markdown'
        });
      } else if (type === 'video') {
        await ctx.telegram.sendVideo(userId, fileId, {
          caption,
          parse_mode: 'Markdown'
        });
      }
      
      result.success++;
    } catch (error) {
      logError(`Failed to send broadcast to user ${userId}`, error);
      result.failed++;
    }
    
    // Small delay between messages to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  
  return result;
}

/**
 * Get emoji for broadcast type
 * @param {string} type - Broadcast type
 * @returns {string} - Emoji
 */
function getTypeEmoji(type) {
  switch (type) {
    case 'text': return '📝';
    case 'photo': return '📷';
    case 'video': return '🎬';
    default: return '📣';
  }
}

module.exports = {
  init,
  showBroadcastMenu
};
