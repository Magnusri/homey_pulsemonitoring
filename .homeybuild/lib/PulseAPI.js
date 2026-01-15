'use strict';

const http = require('http');
const https = require('https');

/**
 * PulseAPI Client
 * Handles communication with the Pulse Monitoring API
 */
class PulseAPI {
  
  /**
   * Create a new PulseAPI client
   * @param {string} host - Pulse server hostname or IP
   * @param {number} port - Pulse server port (default: 7655)
   * @param {string} token - API authentication token
   * @param {boolean} useHttps - Use HTTPS instead of HTTP (default: false)
   */
  constructor(host, port = 7655, token = '', useHttps = false) {
    this.host = host;
    this.port = port;
    this.token = token;
    this.useHttps = useHttps;
    this.baseUrl = `${useHttps ? 'https' : 'http'}://${host}:${port}`;
  }

  /**
   * Make an HTTP request to the Pulse API
   * @param {string} endpoint - API endpoint path
   * @param {object} options - Additional request options
   * @returns {Promise<object>} Response data
   */
  async request(endpoint, options = {}) {
    return new Promise((resolve, reject) => {
      const url = `${this.baseUrl}${endpoint}`;
      const parsedUrl = new URL(url);
      
      const requestOptions = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || this.port,
        path: parsedUrl.pathname + parsedUrl.search,
        method: options.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Token': this.token,
          ...options.headers
        },
        timeout: options.timeout || 10000
      };

      const client = this.useHttps ? https : http;
      
      const req = client.request(requestOptions, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              // Try to parse JSON, return raw data if it fails
              try {
                const jsonData = JSON.parse(data);
                resolve(jsonData);
              } catch (e) {
                resolve(data);
              }
            } else {
              reject(new Error(`HTTP ${res.statusCode}: ${data}`));
            }
          } catch (error) {
            reject(error);
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });

      if (options.body) {
        req.write(JSON.stringify(options.body));
      }

      req.end();
    });
  }

  /**
   * Check if Pulse server is healthy
   * @returns {Promise<object>} Health status
   */
  async getHealth() {
    return await this.request('/api/health');
  }

  /**
   * Get complete infrastructure state
   * @returns {Promise<object>} Full state data
   */
  async getState() {
    return await this.request('/api/state');
  }

  /**
   * Get Pulse version information
   * @returns {Promise<object>} Version data
   */
  async getVersion() {
    return await this.request('/api/version');
  }

  /**
   * Get time-series chart data
   * @param {string} range - Time range (e.g., '1h', '24h', '7d')
   * @returns {Promise<object>} Chart data
   */
  async getCharts(range = '1h') {
    return await this.request(`/api/charts?range=${range}`);
  }

  /**
   * Get detailed storage information
   * @returns {Promise<object>} Storage data
   */
  async getStorage() {
    return await this.request('/api/storage/');
  }

  /**
   * Get list of configured nodes
   * @returns {Promise<object>} Node configuration data
   */
  async getNodes() {
    return await this.request('/api/config/nodes');
  }

  /**
   * Get list of API tokens
   * @returns {Promise<object>} Token list
   */
  async getTokens() {
    return await this.request('/api/security/tokens');
  }

  /**
   * Create a new API token
   * @param {string} name - Token name
   * @param {string} description - Token description
   * @returns {Promise<object>} New token data
   */
  async createToken(name, description = '') {
    return await this.request('/api/security/tokens', {
      method: 'POST',
      body: { name, description }
    });
  }

  /**
   * Test connection to Pulse server
   * @returns {Promise<boolean>} True if connection is successful
   */
  async testConnection() {
    try {
      const health = await this.getHealth();
      const state = await this.getState();
      return health && state;
    } catch (error) {
      return false;
    }
  }

}

module.exports = PulseAPI;
