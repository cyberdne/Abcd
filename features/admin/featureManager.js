/**
 * Feature manager for the Advanced Telegram Bot
 * Allows administrators to add, edit, and remove custom features
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, menuButton, backButton, dangerButton } = require('../../utils/buttons');
const { requirePermission } = require('../../middleware/auth');
const { sendNotification, sendConfirmationNotification } = require('../../utils/notifications');
const { features } = require('../../core/database');
const { addCustomFeature, removeCustomFeature, toggleCustomFeature, getLoadedFeatures } = require('../../core/featureLoader');
const { users } = require('../../core/database');
const { generateFeatureCode, fixGeneratedCode, analyzeGeneratedCode } = require('../../utils/aiIntegration');
const { formatDate } = require('../../utils/helpers');

/**
 * Initialize the feature manager
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing feature manager');
    
    // Features command
    bot.command('features', requirePermission('manageFeatures'), async (ctx) => {
      await showFeatureManager(ctx);
    });
    
    // Handle feature manager callback queries
    bot.action(/^feature(?::(.+))?$/, requirePermission('manageFeatures'), async (ctx) => {
      const action = ctx.match[1];
      
      if (!action || action === 'manage') {
        await showFeatureManager(ctx);
      } else if (action === 'list') {
        await listFeatures(ctx);
      } else if (action === 'add') {
        await startAddFeature(ctx);
      } else if (action === 'addai') {
        await startAddFeatureWithAI(ctx);
      } else if (action.startsWith('view:')) {
        await viewFeature(ctx, action.split(':')[1]);
      } else if (action.startsWith('toggle:')) {
        await toggleFeature(ctx, action.split(':')[1]);
      } else if (action.startsWith('delete:')) {
        await confirmDeleteFeature(ctx, action.split(':')[1]);
      } else if (action.startsWith('confirmdelete:')) {
        await deleteFeature(ctx, action.split(':')[1]);
      } else if (action.startsWith('page:')) {
        await listFeatures(ctx, parseInt(action.split(':')[1]));
      }
      
      await ctx.answerCbQuery();
    });
    
    // Handle feature add/edit state
    bot.on('text', async (ctx, next) => {
      const userId = ctx.from.id.toString();
      const user = users.get(userId);
      
      if (user && user.state && user.state.startsWith('feature:')) {
        if (user.state === 'feature:add:name') {
          await processFeatureName(ctx, ctx.message.text);
        } else if (user.state === 'feature:add:description') {
          await processFeatureDescription(ctx, ctx.message.text);
        } else if (user.state === 'feature:add:code') {
          await processFeatureCode(ctx, ctx.message.text);
        } else if (user.state === 'feature:addai:name') {
          await processFeatureAIName(ctx, ctx.message.text);
        } else if (user.state === 'feature:addai:description') {
          await processFeatureAIDescription(ctx, ctx.message.text);
        }
        return;
      }
      
      return next();
    });
    
    logInfo('Feature manager initialized');
  } catch (error) {
    logError('Failed to initialize feature manager', error);
  }
}

/**
 * Show feature manager
 * @param {Object} ctx - Telegraf context
 */
async function showFeatureManager(ctx) {
  try {
    const loadedFeatures = getLoadedFeatures();
    const customFeatures = features.getAll();
    const customFeatureCount = Object.keys(customFeatures).length;
    
    const message = `
🔧 *Feature Manager*

Manage bot features and add new functionality.

*Features Overview:*
• Core: ${loadedFeatures.core.length} features
• Admin: ${loadedFeatures.admin.length} features
• User: ${loadedFeatures.user.length} features
• Custom: ${customFeatureCount} features (${loadedFeatures.custom.length} loaded)

*Actions:*
• List Features - View and manage all custom features
• Add Feature - Create a new feature manually
• Add with AI - Generate a new feature using AI
`;

    const featureMenu = inlineKeyboard(
      [menuButton('📋 List Features', 'feature:list')],
      [menuButton('➕ Add Feature', 'feature:add')],
      [menuButton('🧠 Add with AI', 'feature:addai')],
      [backButton('Back to Admin Panel', 'menu:admin')]
    );
    
    if (ctx.callbackQuery) {
      await ctx.editMessageText(message, {
        parse_mode: 'Markdown',
        reply_markup: featureMenu
      });
    } else {
      await ctx.reply(message, {
        parse_mode: 'Markdown',
        reply_markup: featureMenu
      });
    }
  } catch (error) {
    logError('Error showing feature manager', error);
    await sendNotification(ctx, 'Error showing feature manager. Please try again later.', 'error');
  }
}

/**
 * List all features
 * @param {Object} ctx - Telegraf context
 * @param {number} page - Page number (0-based)
 */
async function listFeatures(ctx, page = 0) {
  try {
    const customFeatures = features.getAll();
    const featureArray = Object.entries(customFeatures).map(([name, feature]) => ({
      name,
      ...feature
    }));
    
    // Sort by creation date (newest first)
    featureArray.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    // Pagination
    const pageSize = 5;
    const totalPages = Math.ceil(featureArray.length / pageSize) || 1;
    const currentPage = Math.min(page, totalPages - 1);
    const startIndex = currentPage * pageSize;
    const pageFeatures = featureArray.slice(startIndex, startIndex + pageSize);
    
    // Create feature list
    let featureList = `
🔧 *Custom Features* (${featureArray.length} total)

Page ${currentPage + 1} of ${totalPages}
`;

    if (featureArray.length === 0) {
      featureList += '\n\nNo custom features found. Add your first feature using "Add Feature" button.';
    } else {
      featureList += '\n';
      
      pageFeatures.forEach((feature) => {
        const statusEmoji = feature.enabled ? '✅' : '❌';
        featureList += `\n${statusEmoji} *${feature.name}*\n`;
        featureList += `${feature.description.substring(0, 50)}${feature.description.length > 50 ? '...' : ''}\n`;
        featureList += `Added: ${formatDate(feature.createdAt, 'DD-MM-YYYY')}\n`;
      });
    }
    
    // Create navigation buttons
    const buttons = [];
    
    // Feature action buttons
    pageFeatures.forEach(feature => {
      buttons.push([menuButton(`👁️ ${feature.name}`, `feature:view:${feature.name}`)]);
    });
    
    // Pagination buttons
    const navButtons = [];
    
    if (currentPage > 0) {
      navButtons.push(menuButton('⬅️ Previous', `feature:page:${currentPage - 1}`));
    }
    
    navButtons.push(menuButton(`📄 ${currentPage + 1}/${totalPages}`, `feature:manage`));
    
    if (currentPage < totalPages - 1) {
      navButtons.push(menuButton('Next ➡️', `feature:page:${currentPage + 1}`));
    }
    
    if (navButtons.length > 0) {
      buttons.push(navButtons);
    }
    
    // Add Feature button
    buttons.push([menuButton('➕ Add Feature', 'feature:add')]);
    
    // Back button
    buttons.push([backButton('Back', 'feature:manage')]);
    
    await ctx.editMessageText(featureList, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(...buttons)
    });
  } catch (error) {
    logError('Error listing features', error);
    await sendNotification(ctx, 'Error listing features. Please try again later.', 'error');
  }
}

/**
 * Start adding a feature
 * @param {Object} ctx - Telegraf context
 */
async function startAddFeature(ctx) {
  try {
    const userId = ctx.from.id.toString();
    
    // Update user state
    await users.set(userId, {
      state: 'feature:add:name',
      featureData: {}
    });
    
    await ctx.editMessageText(
      '➕ *Add New Feature*\n\nPlease enter a name for the feature (letters, numbers, and underscores only):',
      {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [backButton('Cancel', 'feature:manage')]
        )
      }
    );
  } catch (error) {
    logError('Error starting add feature', error);
    await sendNotification(ctx, 'Error starting feature creation. Please try again later.', 'error');
  }
}

/**
 * Process feature name
 * @param {Object} ctx - Telegraf context
 * @param {string} name - Feature name
 */
async function processFeatureName(ctx, name) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    
    // Validate name
    if (!/^[a-zA-Z0-9_]+$/.test(name)) {
      await sendNotification(
        ctx,
        'Invalid feature name. Use only letters, numbers, and underscores.',
        'error'
      );
      return;
    }
    
    // Check if feature already exists
    if (features.get(name)) {
      await sendNotification(
        ctx,
        `Feature "${name}" already exists.`,
        'error'
      );
      return;
    }
    
    // Save feature name
    const featureData = {
      ...user.featureData,
      name
    };
    
    // Update user state
    await users.set(userId, {
      state: 'feature:add:description',
      featureData
    });
    
    await ctx.reply(
      `✅ Feature name set to: ${name}\n\nNow, please enter a description for the feature:`,
      {
        reply_markup: inlineKeyboard(
          [backButton('Cancel', 'feature:manage')]
        )
      }
    );
  } catch (error) {
    logError('Error processing feature name', error);
    await sendNotification(ctx, 'Error processing feature name. Please try again later.', 'error');
  }
}

/**
 * Process feature description
 * @param {Object} ctx - Telegraf context
 * @param {string} description - Feature description
 */
async function processFeatureDescription(ctx, description) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    
    // Save feature description
    const featureData = {
      ...user.featureData,
      description
    };
    
    // Update user state
    await users.set(userId, {
      state: 'feature:add:code',
      featureData
    });
    
    await ctx.reply(
      `✅ Description saved.\n\nFinally, please enter the JavaScript code for the feature.\nThe code must include an \`init\` function that takes a bot parameter and sets up the feature.`,
      {
        reply_markup: inlineKeyboard(
          [backButton('Cancel', 'feature:manage')]
        )
      }
    );
  } catch (error) {
    logError('Error processing feature description', error);
    await sendNotification(ctx, 'Error processing feature description. Please try again later.', 'error');
  }
}

/**
 * Process feature code
 * @param {Object} ctx - Telegraf context
 * @param {string} code - Feature code
 */
async function processFeatureCode(ctx, code) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    const bot = ctx.telegram.bot;
    
    // Reset user state
    await users.set(userId, {
      state: null,
      featureData: null
    });
    
    // Add the feature
    try {
      const result = await addCustomFeature(
        bot,
        user.featureData.name,
        code,
        user.featureData.description
      );
      
      await sendNotification(
        ctx,
        `Feature "${result.name}" has been added and loaded successfully!`,
        'success'
      );
      
      // View the added feature
      await viewFeature(ctx, result.name);
    } catch (error) {
      await sendNotification(
        ctx,
        `Error adding feature: ${error.message}`,
        'error'
      );
      
      // Go back to feature manager
      await showFeatureManager(ctx);
    }
  } catch (error) {
    logError('Error processing feature code', error);
    await sendNotification(ctx, 'Error processing feature code. Please try again later.', 'error');
  }
}

/**
 * View feature details
 * @param {Object} ctx - Telegraf context
 * @param {string} name - Feature name
 */
async function viewFeature(ctx, name) {
  try {
    const feature = features.get(name);
    
    if (!feature) {
      return sendNotification(ctx, 'Feature not found.', 'error');
    }
    
    // Format feature details
    const createdAt = formatDate(feature.createdAt, 'DD-MM-YYYY HH:mm');
    const updatedAt = formatDate(feature.updatedAt, 'DD-MM-YYYY HH:mm');
    
    const featureDetails = `
🔧 *Feature: ${name}*

*Status:* ${feature.enabled ? '✅ Enabled' : '❌ Disabled'}
*Description:* ${feature.description}

*Created:* ${createdAt}
*Updated:* ${updatedAt}

*Code Preview (first 200 chars):*
\`\`\`
${feature.code.substring(0, 200)}...
\`\`\`
`;

    // Create action buttons
    const actionButtons = [
      [menuButton(
        feature.enabled ? '❌ Disable Feature' : '✅ Enable Feature', 
        `feature:toggle:${name}`
      )],
      [dangerButton('🗑️ Delete Feature', `feature:delete:${name}`)],
      [backButton('Back to Feature List', 'feature:list')]
    ];
    
    await ctx.editMessageText(featureDetails, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(...actionButtons)
    });
  } catch (error) {
    logError(`Error viewing feature ${name}`, error);
    await sendNotification(ctx, 'Error viewing feature details. Please try again later.', 'error');
  }
}

/**
 * Toggle feature enabled status
 * @param {Object} ctx - Telegraf context
 * @param {string} name - Feature name
 */
async function toggleFeature(ctx, name) {
  try {
    const feature = features.get(name);
    
    if (!feature) {
      return sendNotification(ctx, 'Feature not found.', 'error');
    }
    
    const bot = ctx.telegram.bot;
    
    // Toggle feature
    await toggleCustomFeature(bot, name, !feature.enabled);
    
    await sendNotification(
      ctx,
      `Feature "${name}" has been ${feature.enabled ? 'disabled' : 'enabled'}.`,
      'success'
    );
    
    // Show updated feature
    await viewFeature(ctx, name);
  } catch (error) {
    logError(`Error toggling feature ${name}`, error);
    await sendNotification(ctx, 'Error toggling feature. Please try again later.', 'error');
  }
}

/**
 * Confirm feature deletion
 * @param {Object} ctx - Telegraf context
 * @param {string} name - Feature name
 */
async function confirmDeleteFeature(ctx, name) {
  try {
    const feature = features.get(name);
    
    if (!feature) {
      return sendNotification(ctx, 'Feature not found.', 'error');
    }
    
    // Send confirmation
    await sendConfirmationNotification(
      ctx,
      `Are you sure you want to delete feature "${name}"? This action cannot be undone.`,
      `feature:confirmdelete:${name}`,
      `feature:view:${name}`,
      'warning'
    );
  } catch (error) {
    logError(`Error confirming feature deletion ${name}`, error);
    await sendNotification(ctx, 'Error processing deletion request. Please try again later.', 'error');
  }
}

/**
 * Delete feature
 * @param {Object} ctx - Telegraf context
 * @param {string} name - Feature name
 */
async function deleteFeature(ctx, name) {
  try {
    const feature = features.get(name);
    
    if (!feature) {
      return sendNotification(ctx, 'Feature not found.', 'error');
    }
    
    // Delete feature
    const result = await removeCustomFeature(name);
    
    if (result) {
      await sendNotification(ctx, `Feature "${name}" has been deleted.`, 'success');
      
      // Go back to feature list
      await listFeatures(ctx);
    } else {
      await sendNotification(ctx, 'Failed to delete feature. Please try again.', 'error');
      await viewFeature(ctx, name);
    }
  } catch (error) {
    logError(`Error deleting feature ${name}`, error);
    await sendNotification(ctx, 'Error deleting feature. Please try again later.', 'error');
  }
}

/**
 * Start adding a feature with AI
 * @param {Object} ctx - Telegraf context
 */
async function startAddFeatureWithAI(ctx) {
  try {
    const userId = ctx.from.id.toString();
    
    // Update user state
    await users.set(userId, {
      state: 'feature:addai:name',
      featureData: {}
    });
    
    await ctx.editMessageText(
      '🧠 *Add Feature with AI*\n\nPlease enter a name for the feature (letters, numbers, and underscores only):',
      {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [backButton('Cancel', 'feature:manage')]
        )
      }
    );
  } catch (error) {
    logError('Error starting add feature with AI', error);
    await sendNotification(ctx, 'Error starting AI feature creation. Please try again later.', 'error');
  }
}

/**
 * Process feature AI name
 * @param {Object} ctx - Telegraf context
 * @param {string} name - Feature name
 */
async function processFeatureAIName(ctx, name) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    
    // Validate name
    if (!/^[a-zA-Z0-9_]+$/.test(name)) {
      await sendNotification(
        ctx,
        'Invalid feature name. Use only letters, numbers, and underscores.',
        'error'
      );
      return;
    }
    
    // Check if feature already exists
    if (features.get(name)) {
      await sendNotification(
        ctx,
        `Feature "${name}" already exists.`,
        'error'
      );
      return;
    }
    
    // Save feature name
    const featureData = {
      ...user.featureData,
      name
    };
    
    // Update user state
    await users.set(userId, {
      state: 'feature:addai:description',
      featureData
    });
    
    await ctx.reply(
      `✅ Feature name set to: ${name}\n\nNow, please enter a detailed description of what the feature should do. The more specific you are, the better the AI can generate appropriate code:`,
      {
        reply_markup: inlineKeyboard(
          [backButton('Cancel', 'feature:manage')]
        )
      }
    );
  } catch (error) {
    logError('Error processing AI feature name', error);
    await sendNotification(ctx, 'Error processing feature name. Please try again later.', 'error');
  }
}

/**
 * Process feature AI description
 * @param {Object} ctx - Telegraf context
 * @param {string} description - Feature description
 */
async function processFeatureAIDescription(ctx, description) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    const bot = ctx.telegram.bot;
    
    // Save feature description
    const featureData = {
      ...user.featureData,
      description
    };
    
    // Reset user state
    await users.set(userId, {
      state: null,
      featureData: null
    });
    
    // Show loading message
    const loadingMessage = await ctx.reply('🧠 Generating feature code with AI. This may take a moment...');
    
    try {
      // Generate code using AI
      let generatedCode = await generateFeatureCode(featureData.name, description);
      
      // Fix any issues with the generated code
      generatedCode = fixGeneratedCode(generatedCode);
      
      // Analyze the generated code for suggestions
      const suggestions = analyzeGeneratedCode(generatedCode);
      
      // Add the feature
      const result = await addCustomFeature(
        bot,
        featureData.name,
        generatedCode,
        featureData.description
      );
      
      // Delete loading message
      await ctx.telegram.deleteMessage(ctx.chat.id, loadingMessage.message_id);
      
      await sendNotification(
        ctx,
        `Feature "${result.name}" has been generated and loaded successfully!`,
        'success'
      );
      
      // Show suggestions if any
      if (suggestions.length > 0) {
        await ctx.reply(
          `📝 *Suggestions for Improvement:*\n\n${suggestions.map(s => `• ${s}`).join('\n')}`,
          { parse_mode: 'Markdown' }
        );
      }
      
      // View the added feature
      await viewFeature(ctx, result.name);
    } catch (error) {
      // Delete loading message
      await ctx.telegram.deleteMessage(ctx.chat.id, loadingMessage.message_id);
      
      await sendNotification(
        ctx,
        `Error generating feature: ${error.message}`,
        'error'
      );
      
      // Go back to feature manager
      await showFeatureManager(ctx);
    }
  } catch (error) {
    logError('Error processing AI feature description', error);
    await sendNotification(ctx, 'Error generating feature. Please try again later.', 'error');
  }
}

module.exports = {
  init,
  showFeatureManager
};
