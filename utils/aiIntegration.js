/**
 * AI integration for the Advanced Telegram Bot
 * Allows generating code for new features using AI
 */

const axios = require('axios');
const config = require('../config/config');
const { logInfo, logError, logWarn } = require('../core/logger');

/**
 * Generate code for a new feature using AI
 * @param {string} featureName - Name of the feature
 * @param {string} description - Description of the feature
 * @returns {Promise<string>} - Generated code
 */
async function generateFeatureCode(featureName, description) {
  try {
    if (!config.aiIntegration.enabled) {
      throw new Error('AI integration is disabled in the configuration');
    }
    
    if (!config.aiIntegration.apiKey) {
      throw new Error('AI API key is not configured');
    }
    
    logInfo(`Generating code for feature: ${featureName}`);
    
    // Create a prompt for the AI
    const prompt = createPrompt(featureName, description);
    
    // Call the appropriate AI provider
    let generatedCode;
    switch (config.aiIntegration.provider) {
      case 'openai':
        generatedCode = await callOpenAI(prompt);
        break;
      case 'huggingface':
        generatedCode = await callHuggingFace(prompt);
        break;
      case 'custom':
        generatedCode = await callCustomAI(prompt);
        break;
      default:
        throw new Error(`Unsupported AI provider: ${config.aiIntegration.provider}`);
    }
    
    // Validate the generated code
    validateGeneratedCode(generatedCode);
    
    logInfo(`Successfully generated code for feature: ${featureName}`);
    return generatedCode;
  } catch (error) {
    logError(`Failed to generate code for feature: ${featureName}`, error);
    throw error;
  }
}

/**
 * Create a prompt for the AI
 * @param {string} featureName - Name of the feature
 * @param {string} description - Description of the feature
 * @returns {string} - AI prompt
 */
function createPrompt(featureName, description) {
  return `
You are tasked with creating a new feature for a Telegram bot. Please generate a Node.js module that follows the structure below:

Feature Name: ${featureName}
Description: ${description}

The code should be structured as a Node.js module using the following template:

\`\`\`javascript
/**
 * ${featureName} feature for the Advanced Telegram Bot
 * ${description}
 */

const { logInfo, logError } = require('../../core/logger');
// Import other required modules

/**
 * Initialize the feature
 * @param {Object} bot - Telegraf bot instance
 */
async function init(bot) {
  try {
    logInfo('Initializing ${featureName} feature');
    
    // Set up command handlers
    
    // Set up callback handlers
    
    logInfo('${featureName} feature initialized');
  } catch (error) {
    logError('Failed to initialize ${featureName} feature', error);
  }
}

// Helper functions for the feature

module.exports = {
  init
};
\`\`\`

Ensure that the code follows these guidelines:
1. Use the Telegraf bot framework API
2. Include proper error handling
3. Add appropriate logging
4. Make the feature modular and maintainable
5. Include helpful comments
6. Avoid hard-coding values
7. Use the provided imports to access other parts of the bot

The feature should be completely functional and ready to be used in the bot. Do not include placeholders or TODOs.
Only respond with the complete JavaScript code for the module, without any explanations or additional text.
`;
}

/**
 * Call OpenAI API to generate code
 * @param {string} prompt - AI prompt
 * @returns {Promise<string>} - Generated code
 */
async function callOpenAI(prompt) {
  try {
    const response = await axios.post(
      config.aiIntegration.endpoint,
      {
        model: config.aiIntegration.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 2000
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.aiIntegration.apiKey}`
        }
      }
    );
    
    if (response.data && response.data.choices && response.data.choices.length > 0) {
      const content = response.data.choices[0].message.content;
      
      // Extract code from the content (in case AI added explanation text)
      const codeMatch = content.match(/```javascript\n([\s\S]*?)```/);
      if (codeMatch && codeMatch[1]) {
        return codeMatch[1].trim();
      }
      
      return content;
    }
    
    throw new Error('Invalid response from OpenAI API');
  } catch (error) {
    if (error.response && error.response.data) {
      throw new Error(`OpenAI API error: ${JSON.stringify(error.response.data)}`);
    }
    throw error;
  }
}

/**
 * Call HuggingFace API to generate code
 * @param {string} prompt - AI prompt
 * @returns {Promise<string>} - Generated code
 */
async function callHuggingFace(prompt) {
  try {
    const response = await axios.post(
      config.aiIntegration.endpoint,
      { inputs: prompt },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.aiIntegration.apiKey}`
        }
      }
    );
    
    if (response.data) {
      if (typeof response.data === 'string') {
        const codeMatch = response.data.match(/```javascript\n([\s\S]*?)```/);
        if (codeMatch && codeMatch[1]) {
          return codeMatch[1].trim();
        }
        return response.data;
      } else if (Array.isArray(response.data) && response.data.length > 0) {
        const content = response.data[0].generated_text;
        const codeMatch = content.match(/```javascript\n([\s\S]*?)```/);
        if (codeMatch && codeMatch[1]) {
          return codeMatch[1].trim();
        }
        return content;
      }
    }
    
    throw new Error('Invalid response from HuggingFace API');
  } catch (error) {
    if (error.response && error.response.data) {
      throw new Error(`HuggingFace API error: ${JSON.stringify(error.response.data)}`);
    }
    throw error;
  }
}

/**
 * Call custom AI API to generate code
 * @param {string} prompt - AI prompt
 * @returns {Promise<string>} - Generated code
 */
async function callCustomAI(prompt) {
  try {
    const response = await axios.post(
      config.aiIntegration.endpoint,
      { prompt },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.aiIntegration.apiKey}`
        }
      }
    );
    
    if (response.data && response.data.code) {
      return response.data.code;
    } else if (response.data && response.data.result) {
      return response.data.result;
    } else if (response.data && typeof response.data === 'string') {
      const codeMatch = response.data.match(/```javascript\n([\s\S]*?)```/);
      if (codeMatch && codeMatch[1]) {
        return codeMatch[1].trim();
      }
      return response.data;
    }
    
    throw new Error('Invalid response from custom AI API');
  } catch (error) {
    if (error.response && error.response.data) {
      throw new Error(`Custom AI API error: ${JSON.stringify(error.response.data)}`);
    }
    throw error;
  }
}

/**
 * Validate the generated code
 * @param {string} code - Generated code
 * @throws {Error} - If code is invalid
 */
function validateGeneratedCode(code) {
  if (!code || code.trim() === '') {
    throw new Error('Generated code is empty');
  }
  
  // Check if code contains required elements
  if (!code.includes('function init(bot)')) {
    throw new Error('Generated code is missing the init function');
  }
  
  if (!code.includes('module.exports')) {
    throw new Error('Generated code is missing module exports');
  }
  
  // Try to parse the code to check for syntax errors
  try {
    new Function(code);
  } catch (error) {
    throw new Error(`Generated code has syntax errors: ${error.message}`);
  }
}

/**
 * Fix common issues in generated code
 * @param {string} code - Generated code
 * @returns {string} - Fixed code
 */
function fixGeneratedCode(code) {
  let fixedCode = code;
  
  // Fix relative imports
  fixedCode = fixedCode.replace(
    /require\(['"]\.\.\/\.\.\/core\/([^'"]+)['"]\)/g,
    "require('../../core/$1')"
  );
  
  // Fix missing async
  if (fixedCode.includes('function init(bot)') && !fixedCode.includes('async function init(bot)')) {
    fixedCode = fixedCode.replace(
      'function init(bot)',
      'async function init(bot)'
    );
  }
  
  // Ensure module.exports includes init
  if (!fixedCode.includes('module.exports') || !fixedCode.includes('module.exports = {')) {
    fixedCode += '\n\nmodule.exports = { init };';
  } else if (fixedCode.includes('module.exports = {') && !fixedCode.includes('init')) {
    fixedCode = fixedCode.replace(
      'module.exports = {',
      'module.exports = { init,'
    );
  }
  
  return fixedCode;
}

/**
 * Analyze the generated code and suggest improvements
 * @param {string} code - Generated code
 * @returns {string[]} - Improvement suggestions
 */
function analyzeGeneratedCode(code) {
  const suggestions = [];
  
  // Check for common issues
  if (!code.includes('try {') || !code.includes('catch (error) {')) {
    suggestions.push('The code is missing proper error handling with try/catch blocks.');
  }
  
  if (!code.includes('logInfo(') || !code.includes('logError(')) {
    suggestions.push('The code should include proper logging using logInfo and logError.');
  }
  
  if (!code.match(/\/\*\*[\s\S]*?\*\//)) {
    suggestions.push('The code is missing JSDoc comments for documentation.');
  }
  
  if (code.includes('TODO') || code.includes('FIXME')) {
    suggestions.push('The code contains TODO or FIXME comments that should be resolved.');
  }
  
  return suggestions;
}

module.exports = {
  generateFeatureCode,
  fixGeneratedCode,
  analyzeGeneratedCode,
  validateGeneratedCode
};
