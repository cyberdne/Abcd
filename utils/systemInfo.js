/**
 * System information utilities for the Advanced Telegram Bot
 * Provides functions to get system information and status
 */

const os = require('os');
const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);
const { logError } = require('../core/logger');
const { users } = require('../core/database');
const { getLoadedFeatures } = require('../core/featureLoader');

// Bot start time for uptime calculation
const startTime = Date.now();

/**
 * Get system information
 * @returns {Promise<Object>} - System information
 */
async function getSystemInfo() {
  try {
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;
    const memoryUsagePercent = Math.round((usedMemory / totalMemory) * 100);
    
    // Get CPU usage using 'top' on Termux
    let cpuUsage = 'N/A';
    try {
      // Try to get CPU usage from 'top' command, specific for Termux
      const { stdout } = await execAsync("top -n 1 | grep CPU | awk '{print $2}'");
      cpuUsage = stdout.trim();
    } catch (err) {
      // Fall back to estimating CPU usage based on load average
      const loadavg = os.loadavg()[0];
      const cpuCount = os.cpus().length;
      cpuUsage = Math.round((loadavg / cpuCount) * 100) + '%';
    }
    
    // Get disk usage
    let diskInfo = { free: 'N/A', total: 'N/A', used: 'N/A', percent: 'N/A' };
    try {
      const { stdout } = await execAsync("df -h /storage/emulated/0 | tail -1 | awk '{print $2,$3,$4,$5}'");
      const [total, used, free, percent] = stdout.trim().split(' ');
      diskInfo = { total, used, free, percent };
    } catch (err) {
      // Disk info is not available, leave as N/A
    }
    
    // Get node version
    const nodeVersion = process.version;
    
    // Get npm packages
    let packageCount = 'N/A';
    try {
      const { stdout } = await execAsync("ls node_modules | wc -l");
      packageCount = stdout.trim();
    } catch (err) {
      // Package count is not available
    }
    
    // Get uptime
    const uptime = formatUptime(Date.now() - startTime);
    
    // Get user count
    const userCount = users.count();
    
    // Get loaded features
    const features = getLoadedFeatures();
    const featureCounts = {
      core: features.core.length,
      admin: features.admin.length,
      user: features.user.length,
      custom: features.custom.length,
      total: features.core.length + features.admin.length + 
             features.user.length + features.custom.length
    };
    
    return {
      platform: `Termux on Android ${os.release()}`,
      architecture: os.arch(),
      nodeVersion,
      packageCount,
      cpuUsage,
      memory: {
        total: formatBytes(totalMemory),
        used: formatBytes(usedMemory),
        free: formatBytes(freeMemory),
        percent: memoryUsagePercent
      },
      disk: diskInfo,
      uptime,
      userCount,
      features: featureCounts,
      hostname: os.hostname(),
      network: getNetworkInterfaces()
    };
  } catch (error) {
    logError('Error getting system information', error);
    throw error;
  }
}

/**
 * Get network interfaces
 * @returns {Object} - Network interfaces
 */
function getNetworkInterfaces() {
  const interfaces = os.networkInterfaces();
  const result = {};
  
  for (const [name, addresses] of Object.entries(interfaces)) {
    result[name] = addresses
      .filter(addr => addr.family === 'IPv4')
      .map(addr => addr.address);
  }
  
  return result;
}

/**
 * Format uptime to a human-readable string
 * @param {number} ms - Uptime in milliseconds
 * @returns {string} - Formatted uptime
 */
function formatUptime(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  return `${days}d ${hours % 24}h ${minutes % 60}m ${seconds % 60}s`;
}

/**
 * Format bytes to a human-readable string
 * @param {number} bytes - Bytes
 * @returns {string} - Formatted bytes
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  
  return `${parseFloat((bytes / Math.pow(1024, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * Generate a system health report
 * @returns {Promise<string>} - System health report
 */
async function generateHealthReport() {
  try {
    const info = await getSystemInfo();
    
    // Determine overall health
    const memoryHealth = info.memory.percent < 80 ? 'Good' : 'Warning';
    
    // Convert disk percent to number
    const diskPercent = parseInt(info.disk.percent, 10) || 0;
    const diskHealth = diskPercent < 80 ? 'Good' : 'Warning';
    
    // Determine overall health
    const overallHealth = memoryHealth === 'Good' && diskHealth === 'Good' 
      ? 'Good' 
      : 'Needs Attention';
    
    return `
🏥 *System Health Report*

*Overall Health:* ${overallHealth === 'Good' ? '✅ Good' : '⚠️ Needs Attention'}

*Resources:*
- Memory: ${memoryHealth === 'Good' ? '✅' : '⚠️'} ${info.memory.used} / ${info.memory.total} (${info.memory.percent}%)
- Disk: ${diskHealth === 'Good' ? '✅' : '⚠️'} ${info.disk.used} / ${info.disk.total} (${info.disk.percent})
- CPU: ${info.cpuUsage}

*Services:*
- Users: ${info.userCount}
- Features: ${info.features.total} loaded
- Uptime: ${info.uptime}

*Recommendations:*
${getHealthRecommendations(info)}
`;
  } catch (error) {
    logError('Error generating health report', error);
    return '❌ Error generating health report: ' + error.message;
  }
}

/**
 * Get health recommendations based on system information
 * @param {Object} info - System information
 * @returns {string} - Health recommendations
 */
function getHealthRecommendations(info) {
  const recommendations = [];
  
  if (info.memory.percent > 80) {
    recommendations.push('- ⚠️ Memory usage is high. Consider restarting the bot or limiting resource usage.');
  }
  
  const diskPercent = parseInt(info.disk.percent, 10) || 0;
  if (diskPercent > 80) {
    recommendations.push('- ⚠️ Disk usage is high. Free up space by removing unused files or logs.');
  }
  
  if (recommendations.length === 0) {
    recommendations.push('- ✅ All systems are running optimally. No action needed.');
  }
  
  return recommendations.join('\n');
}

module.exports = {
  getSystemInfo,
  generateHealthReport,
  formatUptime,
  formatBytes
};
