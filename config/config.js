/**
 * Main configuration file for the Advanced Telegram Bot
 * Contains all configurable parameters and settings
 */

const path = require('path');

// Base configuration
const config = {
  // Bot token - will be loaded from environment or prompted
  token: process.env.BOT_TOKEN || '',
  
  // Bot owner information
  owner: {
    id: process.env.OWNER_ID || '',
    username: process.env.OWNER_USERNAME || '',
    logChannel: process.env.LOG_CHANNEL || '',
  },
  
  // Database configuration
  database: {
    // Using JSON file-based database for Termux compatibility
    type: 'json',
    path: path.join(__dirname, '../data'),
  },
  
  // Feature configuration
  features: {
    // Button style versions (can be changed by admin)
    buttonStyle: {
      current: 'modern', // 'modern', 'classic', 'minimal', 'colorful'
      available: ['modern', 'classic', 'minimal', 'colorful']
    },
    
    // Notification styles (can be changed by admin)
    notificationStyle: {
      current: 'emoji', // 'emoji', 'text', 'minimal', 'detailed'
      available: ['emoji', 'text', 'minimal', 'detailed']
    },
    
    // Menu layout (can be changed by admin)
    menuLayout: {
      current: 'grid', // 'grid', 'list', 'compact', 'extended'
      available: ['grid', 'list', 'compact', 'extended']
    }
  },
  
  // Rate limiting settings
  rateLimit: {
    enabled: true,
    windowMs: 60000, // 1 minute
    max: 20, // 20 requests per minute
    message: '⚠️ Please slow down! Try again after a minute.'
  },
  
  // Language settings
  language: {
    default: 'en',
    available: ['en', 'id', 'ar'],
    autoDetect: true
  },
  
  // Auto update settings
  autoUpdate: {
    enabled: true,
    checkInterval: 3600000, // Check every hour (in ms)
    repositoryUrl: '' // To be set by owner
  },
  
  // AI integration for feature generation
  aiIntegration: {
    enabled: true,
    provider: 'openai', // Can be 'openai', 'huggingface', or 'custom'
    apiKey: process.env.AI_API_KEY || '',
    endpoint: process.env.AI_ENDPOINT || 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4-turbo' // Latest model as of 2025
  },
  
  // Prayer schedule settings
  prayerSchedule: {
    enabled: true,
    defaultMethod: 'MWL', // Muslim World League
    notificationTime: 15, // 15 minutes before prayer
  }
};

module.exports = config;
