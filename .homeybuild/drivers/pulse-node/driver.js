'use strict';

const Homey = require('homey');

class PulseNodeDriver extends Homey.Driver {

  /**
   * onInit is called when the driver is initialized.
   */
  async onInit() {
    this.log('PulseNodeDriver has been initialized');
  }

  /**
   * onPair is called when a user starts pairing a new device
   */
  async onPair(session) {
    let discoveredDevices = [];
    let selectedServerId = null;

    session.setHandler('list_devices', async () => {
      this.log('Listing available nodes from Pulse servers...');
      
      // Get all pulse-server devices
      const serverDriver = this.homey.drivers.getDriver('pulse-server');
      const serverDevices = serverDriver.getDevices();

      if (serverDevices.length === 0) {
        throw new Error('No Pulse Server devices found. Please add a Pulse Server first.');
      }

      const devices = [];

      // Get nodes from each server
      for (const server of serverDevices) {
        try {
          const state = await server.api.getState();
          
          if (state && state.nodes) {
            for (const [nodeName, nodeData] of Object.entries(state.nodes)) {
              devices.push({
                name: `${nodeName}`,
                data: {
                  id: `pulse-node-${server.getData().id}-${nodeName}`,
                  node_name: nodeName,
                  server_id: server.getData().id
                },
                settings: {
                  node_name: nodeName,
                  server_id: server.getData().id
                },
                store: {
                  server_id: server.getData().id
                }
              });
            }
          }
        } catch (error) {
          this.error(`Failed to get nodes from server ${server.getName()}:`, error);
        }
      }

      discoveredDevices = devices;
      return devices;
    });

    session.setHandler('list_devices_selection', async (selectedDevices) => {
      this.log('Devices selected:', selectedDevices);
      return true;
    });
  }

  /**
   * onPairListDevices is called when a user is adding a device
   */
  async onPairListDevices() {
    return [];
  }

}

module.exports = PulseNodeDriver;
