'use strict';

const Homey = require('homey');
const PulseAPI = require('../../lib/PulseAPI');

class PulseServerDriver extends Homey.Driver {

  /**
   * onInit is called when the driver is initialized.
   */
  async onInit() {
    this.log('PulseServerDriver has been initialized');
  }

  /**
   * onPair is called when a user starts pairing a new device
   */
  async onPair(session) {
    let discoveredDevices = [];
    let tempConfig = {};

    session.setHandler('showView', async (viewId) => {
      this.log('showView:', viewId);
    });

    session.setHandler('list_devices', async () => {
      return discoveredDevices;
    });

    session.setHandler('get_devices', async () => {
      return discoveredDevices;
    });

    session.setHandler('add_device', async (device) => {
      this.log('Device added:', device);
      return true;
    });

    // Custom pairing handler
    session.setHandler('test_connection', async (data) => {
      try {
        const { host, port, token } = data;
        
        if (!host || !token) {
          throw new Error('Host and API token are required');
        }

        const api = new PulseAPI(host, port || 7655, token);
        
        // Test connection
        const isConnected = await api.testConnection();
        
        if (!isConnected) {
          throw new Error('Failed to connect to Pulse server');
        }

        // Get initial state
        const state = await api.getState();
        
        // Store config temporarily
        tempConfig = {
          host,
          port: port || 7655,
          token
        };

        // Create device data
        const device = {
          name: `Pulse Server (${host})`,
          data: {
            id: `pulse-server-${host}-${port || 7655}`
          },
          settings: {
            host,
            port: port || 7655,
            token,
            poll_interval: 60
          }
        };

        discoveredDevices = [device];

        return {
          success: true,
          state: state
        };

      } catch (error) {
        this.error('Connection test failed:', error);
        throw new Error(`Connection failed: ${error.message}`);
      }
    });
  }

  /**
   * onPairListDevices is called when a user is adding a device
   * and the 'list_devices' view is called.
   */
  async onPairListDevices() {
    return [];
  }

}

module.exports = PulseServerDriver;
