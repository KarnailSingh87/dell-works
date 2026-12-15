const logger = require('./logger');

/**
 * Executes a function with exponential backoff retry logic
 * @param {Function} fn - The function to execute
 * @param {Object} options - Retry options
 * @param {number} options.maxRetries - Maximum number of retries
 * @param {number} options.initialDelay - Initial delay in ms
 * @param {string} options.taskName - Name of the task for logging
 * @returns {Promise<any>} Result of the function
 */
const withRetry = async (fn, { maxRetries = 3, initialDelay = 1000, taskName = 'Task' } = {}) => {
  let lastError;
  let delay = initialDelay;

  for (let i = 0; i <= maxRetries; i++) {
    try {
      if (i > 0) {
        logger.info(`Retrying ${taskName} (Attempt ${i}/${maxRetries}) after ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2; // Exponential backoff
      }
      return await fn();
    } catch (error) {
      lastError = error;
      logger.error(`${taskName} failed (Attempt ${i + 1}/${maxRetries + 1}): ${error.message}`);
      
      // If it's a rate limit error (often 429), we might want to wait longer
      if (error.response && error.response.status === 429) {
        delay *= 1.5; 
      }
    }
  }

  throw lastError;
};

module.exports = withRetry;
