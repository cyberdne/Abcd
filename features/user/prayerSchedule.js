/**
 * Prayer schedule feature for the Advanced Telegram Bot
 * Provides prayer times and related functionality
 */

const { logInfo, logError } = require('../../core/logger');
const { inlineKeyboard, menuButton, backButton, row } = require('../../utils/buttons');
const { users, settings } = require('../../core/database');
const { sendNotification } = require('../../utils/notifications');
const { formatDate, objectToQueryString } = require('../../utils/helpers');
const axios = require('axios');
const config = require('../../config/config');

// In-memory cache for prayer times
const prayerCache = new Map();

/**
 * Initialize the prayer schedule feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing prayer schedule feature');
    
    // Prayer command
    bot.command('prayer', async (ctx) => {
      await showPrayerMenu(ctx);
    });
    
    // Location command
    bot.command('setlocation', async (ctx) => {
      await showLocationSetting(ctx);
    });
    
    // Handle prayer callback queries
    bot.action(/^prayer(?::(.+))?$/, async (ctx) => {
      const action = ctx.match[1];
      
      if (!action) {
        await showPrayerMenu(ctx);
      } else if (action === 'today') {
        await showTodayPrayers(ctx);
      } else if (action === 'location') {
        await showLocationSetting(ctx);
      } else if (action === 'notifications') {
        await showNotificationSettings(ctx);
      } else if (action === 'settings' && ctx.hasPermission('configurePrayers')) {
        await showPrayerSettings(ctx);
      } else if (action.startsWith('method:') && ctx.hasPermission('configurePrayers')) {
        await setCalculationMethod(ctx, action.split(':')[1]);
      }
      
      await ctx.answerCbQuery();
    });
    
    // Handle location message
    bot.on('location', async (ctx) => {
      await handleLocationMessage(ctx);
    });
    
    // Set up daily prayer notifications
    setupPrayerNotifications(bot);
    
    logInfo('Prayer schedule feature initialized');
  } catch (error) {
    logError('Failed to initialize prayer schedule feature', error);
  }
}

/**
 * Show prayer menu
 * @param {Object} ctx - Telegraf context
 */
async function showPrayerMenu(ctx) {
  try {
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
    buttons.push([backButton('Back to Main Menu', 'menu')]);
    
    const message = `
🕌 *Prayer Times*

Access prayer times and related settings:

• View today's prayer schedule
• Set your location for accurate times
• Configure prayer notifications
`;

    if (ctx.callbackQuery) {
      await ctx.editMessageText(message, {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(...buttons)
      });
    } else {
      await ctx.reply(message, {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(...buttons)
      });
    }
  } catch (error) {
    logError('Error showing prayer menu', error);
    await sendNotification(ctx, 'Error showing prayer menu. Please try again later.', 'error');
  }
}

/**
 * Show today's prayer times
 * @param {Object} ctx - Telegraf context
 */
async function showTodayPrayers(ctx) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    
    // Check if user has location set
    if (!user || !user.location) {
      return await ctx.editMessageText(
        '📍 *Location Not Set*\n\nPlease set your location first to get accurate prayer times.',
        {
          parse_mode: 'Markdown',
          reply_markup: inlineKeyboard(
            [menuButton('📍 Set Location', 'prayer:location')],
            [backButton('Back', 'prayer')]
          )
        }
      );
    }
    
    // Get prayer times
    const prayerTimes = await getPrayerTimes(user.location.latitude, user.location.longitude);
    
    if (!prayerTimes) {
      return await sendNotification(ctx, 'Error fetching prayer times. Please try again later.', 'error');
    }
    
    // Format prayer times
    const today = new Date();
    const dateStr = formatDate(today, 'DD-MM-YYYY');
    
    let prayerMessage = `
📅 *Prayer Times for ${dateStr}*
📍 Location: ${user.location.name || 'Custom Location'}

`;

    const prayers = [
      { name: 'Fajr', emoji: '🌅' },
      { name: 'Dhuhr', emoji: '☀️' },
      { name: 'Asr', emoji: '🌇' },
      { name: 'Maghrib', emoji: '🌆' },
      { name: 'Isha', emoji: '🌙' }
    ];
    
    for (const prayer of prayers) {
      const time = prayerTimes[prayer.name.toLowerCase()];
      prayerMessage += `${prayer.emoji} *${prayer.name}:* ${time}\n`;
    }
    
    // Add calculation method info
    const methodName = getCalculationMethodName(getPrayerSettings().method);
    prayerMessage += `\n⚙️ Calculation Method: ${methodName}`;
    
    await ctx.editMessageText(prayerMessage, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(
        [backButton('Back', 'prayer')]
      )
    });
  } catch (error) {
    logError('Error showing prayer times', error);
    await sendNotification(ctx, 'Error showing prayer times. Please try again later.', 'error');
  }
}

/**
 * Show location setting
 * @param {Object} ctx - Telegraf context
 */
async function showLocationSetting(ctx) {
  try {
    const message = `
📍 *Set Your Location*

Please share your location to get accurate prayer times.

1. Tap the 📎 (attachment) button
2. Select "Location"
3. Share your current location or choose a location on the map

You can also send a location you've saved.
`;

    if (ctx.callbackQuery) {
      await ctx.editMessageText(message, {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [backButton('Back', 'prayer')]
        )
      });
    } else {
      await ctx.reply(message, {
        parse_mode: 'Markdown',
        reply_markup: inlineKeyboard(
          [backButton('Back', 'prayer')]
        )
      });
    }
  } catch (error) {
    logError('Error showing location setting', error);
    await sendNotification(ctx, 'Error showing location setting. Please try again later.', 'error');
  }
}

/**
 * Handle location message
 * @param {Object} ctx - Telegraf context
 */
async function handleLocationMessage(ctx) {
  try {
    const userId = ctx.from.id.toString();
    const location = ctx.message.location;
    
    // Get location name using reverse geocoding
    const locationName = await getLocationName(location.latitude, location.longitude);
    
    // Save location to user profile
    await users.set(userId, {
      location: {
        latitude: location.latitude,
        longitude: location.longitude,
        name: locationName,
        updatedAt: new Date().toISOString()
      }
    });
    
    await sendNotification(
      ctx, 
      `Location set to: ${locationName || 'Custom Location'}`,
      'success'
    );
    
    // Show prayer times for new location
    await showTodayPrayers(ctx);
  } catch (error) {
    logError('Error handling location message', error);
    await sendNotification(ctx, 'Error setting location. Please try again later.', 'error');
  }
}

/**
 * Show notification settings
 * @param {Object} ctx - Telegraf context
 */
async function showNotificationSettings(ctx) {
  try {
    const userId = ctx.from.id.toString();
    const user = users.get(userId);
    
    const notificationSettings = user.prayerNotifications || {
      enabled: false,
      prayers: {
        fajr: true,
        dhuhr: true,
        asr: true,
        maghrib: true,
        isha: true
      },
      notifyBefore: 15 // minutes
    };
    
    const message = `
🔔 *Prayer Notifications*

Configure when you receive prayer time notifications.

*Status:* ${notificationSettings.enabled ? '✅ Enabled' : '❌ Disabled'}
*Notify Before:* ${notificationSettings.notifyBefore} minutes

*Selected Prayers:*
${Object.entries(notificationSettings.prayers)
  .map(([prayer, enabled]) => `${enabled ? '✅' : '❌'} ${prayer.charAt(0).toUpperCase() + prayer.slice(1)}`)
  .join('\n')}
`;

    // Create notification settings buttons
    const toggleButton = menuButton(
      notificationSettings.enabled ? '❌ Disable Notifications' : '✅ Enable Notifications',
      `prayer:notify:toggle`
    );
    
    const timeButtons = [
      menuButton('5 min', `prayer:notify:time:5`),
      menuButton('10 min', `prayer:notify:time:10`),
      menuButton('15 min', `prayer:notify:time:15`),
      menuButton('30 min', `prayer:notify:time:30`)
    ];
    
    const prayerToggles = Object.entries(notificationSettings.prayers).map(([prayer, enabled]) => {
      return menuButton(
        `${enabled ? '✅' : '❌'} ${prayer.charAt(0).toUpperCase() + prayer.slice(1)}`,
        `prayer:notify:prayer:${prayer}`
      );
    });
    
    await ctx.editMessageText(message, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(
        [toggleButton],
        [row(timeButtons[0], timeButtons[1])],
        [row(timeButtons[2], timeButtons[3])],
        prayerToggles.map(button => [button]),
        [backButton('Back', 'prayer')]
      )
    });
  } catch (error) {
    logError('Error showing notification settings', error);
    await sendNotification(ctx, 'Error showing notification settings. Please try again later.', 'error');
  }
}

/**
 * Show prayer settings (admin only)
 * @param {Object} ctx - Telegraf context
 */
async function showPrayerSettings(ctx) {
  try {
    const prayerSettings = getPrayerSettings();
    
    const message = `
⚙️ *Prayer Settings*

Configure global prayer settings for all users.

*Current Calculation Method:* ${getCalculationMethodName(prayerSettings.method)}
`;

    const methodButtons = [
      [menuButton('Muslim World League', 'prayer:method:MWL')],
      [menuButton('Egyptian General Authority', 'prayer:method:Egypt')],
      [menuButton('University of Islamic Sciences, Karachi', 'prayer:method:Karachi')],
      [menuButton('Umm al-Qura University, Makkah', 'prayer:method:Makkah')],
      [menuButton('Islamic Society of North America', 'prayer:method:ISNA')],
      [menuButton('Union des Organisations Islamiques de France', 'prayer:method:France')],
      [menuButton('Dubai', 'prayer:method:Dubai')]
    ];
    
    await ctx.editMessageText(message, {
      parse_mode: 'Markdown',
      reply_markup: inlineKeyboard(
        ...methodButtons,
        [backButton('Back', 'prayer')]
      )
    });
  } catch (error) {
    logError('Error showing prayer settings', error);
    await sendNotification(ctx, 'Error showing prayer settings. Please try again later.', 'error');
  }
}

/**
 * Set calculation method (admin only)
 * @param {Object} ctx - Telegraf context
 * @param {string} method - Calculation method
 */
async function setCalculationMethod(ctx, method) {
  try {
    // Validate method
    const validMethods = ['MWL', 'Egypt', 'Karachi', 'Makkah', 'ISNA', 'France', 'Dubai'];
    if (!validMethods.includes(method)) {
      return await sendNotification(ctx, 'Invalid calculation method.', 'error');
    }
    
    // Update settings
    const prayerSettings = getPrayerSettings();
    prayerSettings.method = method;
    
    await settings.set('prayerSchedule', prayerSettings);
    
    // Clear cache
    prayerCache.clear();
    
    await sendNotification(
      ctx,
      `Calculation method set to: ${getCalculationMethodName(method)}`,
      'success'
    );
    
    // Show updated settings
    await showPrayerSettings(ctx);
  } catch (error) {
    logError(`Error setting calculation method to ${method}`, error);
    await sendNotification(ctx, 'Error updating calculation method. Please try again later.', 'error');
  }
}

/**
 * Get prayer times for a location
 * @param {number} latitude - Latitude
 * @param {number} longitude - Longitude
 * @returns {Promise<Object>} - Prayer times
 */
async function getPrayerTimes(latitude, longitude) {
  try {
    const today = new Date();
    const dateStr = formatDate(today, 'YYYY-MM-DD');
    const cacheKey = `${latitude},${longitude},${dateStr}`;
    
    // Check cache
    if (prayerCache.has(cacheKey)) {
      return prayerCache.get(cacheKey);
    }
    
    // Get prayer settings
    const prayerSettings = getPrayerSettings();
    
    // Prepare query parameters
    const params = {
      latitude,
      longitude,
      method: prayerSettings.method,
      date: dateStr
    };
    
    // Call prayer times API
    const response = await axios.get(
      `http://api.aladhan.com/v1/timings?${objectToQueryString(params)}`
    );
    
    if (response.data && response.data.code === 200 && response.data.data) {
      const times = response.data.data.timings;
      
      // Format times to 12-hour format
      const formattedTimes = {
        fajr: formatTime(times.Fajr),
        dhuhr: formatTime(times.Dhuhr),
        asr: formatTime(times.Asr),
        maghrib: formatTime(times.Maghrib),
        isha: formatTime(times.Isha)
      };
      
      // Cache the result
      prayerCache.set(cacheKey, formattedTimes);
      
      return formattedTimes;
    }
    
    throw new Error('Invalid response from prayer times API');
  } catch (error) {
    logError('Error fetching prayer times', error);
    return null;
  }
}

/**
 * Get location name using reverse geocoding
 * @param {number} latitude - Latitude
 * @param {number} longitude - Longitude
 * @returns {Promise<string>} - Location name
 */
async function getLocationName(latitude, longitude) {
  try {
    // Use OpenStreetMap Nominatim for reverse geocoding
    const response = await axios.get(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`
    );
    
    if (response.data && response.data.display_name) {
      // Extract city or district
      const address = response.data.address;
      return address.city || address.town || address.village || 
             address.district || address.suburb || response.data.display_name.split(',')[0];
    }
    
    return 'Custom Location';
  } catch (error) {
    logError('Error getting location name', error);
    return 'Custom Location';
  }
}

/**
 * Format time from 24-hour to 12-hour format
 * @param {string} time - Time in 24-hour format (HH:MM)
 * @returns {string} - Time in 12-hour format (HH:MM AM/PM)
 */
function formatTime(time) {
  const [hour, minute] = time.split(':');
  const hourNum = parseInt(hour, 10);
  const ampm = hourNum >= 12 ? 'PM' : 'AM';
  const hour12 = hourNum % 12 || 12;
  return `${hour12}:${minute} ${ampm}`;
}

/**
 * Get prayer settings
 * @returns {Object} - Prayer settings
 */
function getPrayerSettings() {
  const defaultSettings = {
    method: config.prayerSchedule.defaultMethod,
    notificationTime: config.prayerSchedule.notificationTime
  };
  
  return settings.get('prayerSchedule') || defaultSettings;
}

/**
 * Get calculation method name
 * @param {string} methodCode - Method code
 * @returns {string} - Method name
 */
function getCalculationMethodName(methodCode) {
  const methods = {
    'MWL': 'Muslim World League',
    'Egypt': 'Egyptian General Authority',
    'Karachi': 'University of Islamic Sciences, Karachi',
    'Makkah': 'Umm al-Qura University, Makkah',
    'ISNA': 'Islamic Society of North America',
    'France': 'Union des Organisations Islamiques de France',
    'Dubai': 'Dubai'
  };
  
  return methods[methodCode] || methodCode;
}

/**
 * Set up prayer notifications
 * @param {Object} bot - Telegraf bot instance
 */
function setupPrayerNotifications(bot) {
  // Check for prayer times every minute
  setInterval(() => {
    checkAndSendPrayerNotifications(bot);
  }, 60000);
  
  logInfo('Prayer notifications scheduler set up');
}

/**
 * Check and send prayer notifications
 * @param {Object} bot - Telegraf bot instance
 */
async function checkAndSendPrayerNotifications(bot) {
  try {
    const now = new Date();
    const allUsers = users.getAll();
    
    for (const [userId, user] of Object.entries(allUsers)) {
      // Skip users without location or notifications
      if (!user.location || !user.prayerNotifications || !user.prayerNotifications.enabled) {
        continue;
      }
      
      // Get prayer times for user's location
      const prayerTimes = await getPrayerTimes(user.location.latitude, user.location.longitude);
      if (!prayerTimes) continue;
      
      // Check each prayer
      for (const [prayer, enabled] of Object.entries(user.prayerNotifications.prayers)) {
        if (!enabled) continue;
        
        const prayerTime = prayerTimes[prayer];
        if (!prayerTime) continue;
        
        // Convert prayer time to Date object
        const prayerDate = parsePrayerTime(prayerTime, now);
        
        // Calculate notification time (X minutes before prayer)
        const notifyBefore = user.prayerNotifications.notifyBefore || 15; // Default 15 minutes
        const notificationTime = new Date(prayerDate.getTime() - notifyBefore * 60000);
        
        // Check if it's time to send notification
        // (within the last minute)
        const diffMinutes = (notificationTime.getTime() - now.getTime()) / 60000;
        
        if (diffMinutes >= 0 && diffMinutes < 1) {
          // Send notification
          sendPrayerNotification(bot, userId, prayer, prayerTime, notifyBefore);
        }
      }
    }
  } catch (error) {
    logError('Error in prayer notification scheduler', error);
  }
}

/**
 * Parse prayer time string to Date object
 * @param {string} timeStr - Time string (HH:MM AM/PM)
 * @param {Date} baseDate - Base date
 * @returns {Date} - Date object
 */
function parsePrayerTime(timeStr, baseDate) {
  const [timePart, ampm] = timeStr.split(' ');
  const [hourStr, minuteStr] = timePart.split(':');
  
  let hour = parseInt(hourStr, 10);
  const minute = parseInt(minuteStr, 10);
  
  // Convert to 24-hour format
  if (ampm === 'PM' && hour < 12) {
    hour += 12;
  } else if (ampm === 'AM' && hour === 12) {
    hour = 0;
  }
  
  const date = new Date(baseDate);
  date.setHours(hour, minute, 0, 0);
  
  return date;
}

/**
 * Send prayer notification
 * @param {Object} bot - Telegraf bot instance
 * @param {string} userId - User ID
 * @param {string} prayer - Prayer name
 * @param {string} time - Prayer time
 * @param {number} notifyBefore - Minutes before prayer
 */
async function sendPrayerNotification(bot, userId, prayer, time, notifyBefore) {
  try {
    const prayerEmojis = {
      'fajr': '🌅',
      'dhuhr': '☀️',
      'asr': '🌇',
      'maghrib': '🌆',
      'isha': '🌙'
    };
    
    const emoji = prayerEmojis[prayer] || '🕌';
    const prayerName = prayer.charAt(0).toUpperCase() + prayer.slice(1);
    
    const message = `
${emoji} *${prayerName} Prayer Reminder*

${prayerName} prayer time is approaching:
⏰ *${time}* (in ${notifyBefore} minutes)

May Allah accept your prayers.
`;

    await bot.telegram.sendMessage(userId, message, {
      parse_mode: 'Markdown'
    });
    
    logInfo(`Sent ${prayer} prayer notification to user ${userId}`);
  } catch (error) {
    logError(`Error sending prayer notification to user ${userId}`, error);
  }
}

module.exports = {
  init,
  getPrayerTimes,
  showPrayerMenu,
  showTodayPrayers
};
