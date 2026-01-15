'use strict';

const Homey = require('homey');

class PulseNodeDevice extends Homey.Device {

  /**
   * onInit is called when the device is initialized.
   */
  async onInit() {
    this.log('PulseNodeDevice has been initialized');

    const settings = this.getSettings();
    const store = this.getStore();
    
    this.nodeName = settings.node_name || store.node_name;
    this.serverId = settings.server_id || store.server_id;

    // Get parent server device
    this.serverDevice = await this.getServerDevice();

    if (!this.serverDevice) {
      this.error('Parent Pulse Server device not found');
      await this.setUnavailable('Parent Pulse Server not found');
      return;
    }

    // Start polling
    this.pollInterval = null;
    this.startPolling();

    // Initial sync
    await this.syncWithPulse();
  }

  /**
   * Get the parent Pulse Server device
   */
  async getServerDevice() {
    try {
      const serverDriver = this.homey.drivers.getDriver('pulse-server');
      const serverDevices = serverDriver.getDevices();
      
      return serverDevices.find(device => device.getData().id === this.serverId);
    } catch (error) {
      this.error('Failed to get server device:', error);
      return null;
    }
  }

  /**
   * onAdded is called when the user adds the device
   */
  async onAdded() {
    this.log('PulseNodeDevice has been added');
  }

  /**
   * onSettings is called when the user updates the device's settings
   */
  async onSettings({ oldSettings, newSettings, changedKeys }) {
    this.log('PulseNodeDevice settings were changed');
  }

  /**
   * onRenamed is called when the user updates the device's name
   */
  async onRenamed(name) {
    this.log('PulseNodeDevice was renamed to', name);
  }

  /**
   * onDeleted is called when the user deleted the device
   */
  async onDeleted() {
    this.log('PulseNodeDevice has been deleted');
    this.stopPolling();
  }

  /**
   * Start polling
   */
  startPolling() {
    this.stopPolling();
    
    const pollInterval = 60; // Use same interval as server
    this.log(`Starting polling every ${pollInterval} seconds`);
    
    this.pollInterval = this.homey.setInterval(async () => {
      try {
        await this.syncWithPulse();
      } catch (error) {
        this.error('Polling error:', error);
      }
    }, pollInterval * 1000);
  }

  /**
   * Stop polling
   */
  stopPolling() {
    if (this.pollInterval) {
      this.homey.clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }

  /**
   * Sync device state with Pulse API
   */
  async syncWithPulse() {
    try {
      if (!this.serverDevice) {
        this.serverDevice = await this.getServerDevice();
        if (!this.serverDevice) {
          throw new Error('Parent server device not found');
        }
      }

      this.log('Syncing node with Pulse...');

      // Get state from server
      const state = await this.serverDevice.api.getState();
      
      if (!state || !state.nodes) {
        throw new Error('No state data received');
      }

      // Find this node's data
      const nodeData = state.nodes[this.nodeName];
      
      if (!nodeData) {
        throw new Error(`Node ${this.nodeName} not found in state`);
      }

      // Update CPU usage
      if (nodeData.cpu !== undefined) {
        const cpuUsage = typeof nodeData.cpu === 'number' ? nodeData.cpu : parseFloat(nodeData.cpu) || 0;
        await this.setCapabilityValue('measure_cpu', Math.round(cpuUsage * 10) / 10);
        
        // Trigger high CPU flow if threshold exceeded
        const oldCpu = this.getCapabilityValue('measure_cpu') || 0;
        if (cpuUsage > 80 && oldCpu !== null && oldCpu <= 80) {
          await this.homey.flow.getDeviceTriggerCard('high_cpu')
            .trigger(this, { cpu_usage: cpuUsage }, { threshold: 80 })
            .catch(err => this.error('Error triggering high_cpu:', err));
        }
      }

      // Update Memory usage
      if (nodeData.memory !== undefined) {
        const memoryUsage = typeof nodeData.memory === 'number' ? nodeData.memory : parseFloat(nodeData.memory) || 0;
        await this.setCapabilityValue('measure_memory', Math.round(memoryUsage * 10) / 10);
        
        // Trigger high memory flow if threshold exceeded
        const oldMemory = this.getCapabilityValue('measure_memory') || 0;
        if (memoryUsage > 80 && oldMemory !== null && oldMemory <= 80) {
          await this.homey.flow.getDeviceTriggerCard('high_memory')
            .trigger(this, { memory_usage: memoryUsage }, { threshold: 80 })
            .catch(err => this.error('Error triggering high_memory:', err));
        }
      }

      // Update Storage usage
      if (nodeData.storage !== undefined) {
        const storageUsage = typeof nodeData.storage === 'number' ? nodeData.storage : parseFloat(nodeData.storage) || 0;
        await this.setCapabilityValue('measure_storage', Math.round(storageUsage * 10) / 10);
        
        // Trigger high storage flow if threshold exceeded
        const oldStorage = this.getCapabilityValue('measure_storage') || 0;
        if (storageUsage > 80 && oldStorage !== null && oldStorage <= 80) {
          await this.homey.flow.getDeviceTriggerCard('high_storage')
            .trigger(this, { storage_usage: storageUsage }, { threshold: 80 })
            .catch(err => this.error('Error triggering high_storage:', err));
        }
      }

      // Count VMs and containers for this node
      const vmCount = nodeData.vms ? Object.keys(nodeData.vms).length : 0;
      const containerCount = nodeData.containers ? Object.keys(nodeData.containers).length : 0;
      
      await this.setCapabilityValue('meter_vms', vmCount);
      await this.setCapabilityValue('meter_containers', containerCount);

      // Update alarm status based on node status
      const hasAlerts = nodeData.status !== 'online';
      await this.setCapabilityValue('alarm_generic', hasAlerts);

      // Trigger node status change flow
      const oldStatus = this.getStoreValue('last_status');
      if (oldStatus && oldStatus !== nodeData.status) {
        await this.homey.flow.getDeviceTriggerCard('node_status_changed')
          .trigger(this, { 
            node_name: this.nodeName,
            status: nodeData.status || 'unknown'
          })
          .catch(err => this.error('Error triggering node_status_changed:', err));
      }
      
      await this.setStoreValue('last_status', nodeData.status || 'unknown');

      await this.setAvailable();
      this.log('Node sync completed successfully');

    } catch (error) {
      this.error('Failed to sync node with Pulse:', error);
      await this.setUnavailable(`Failed to sync: ${error.message}`);
    }
  }

}

module.exports = PulseNodeDevice;
