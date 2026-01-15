'use strict';

const Homey = require('homey');
const PulseAPI = require('../../lib/PulseAPI');

class PulseServerDevice extends Homey.Device {

  /**
   * onInit is called when the device is initialized.
   */
  async onInit() {
    this.log('PulseServerDevice has been initialized');

    // Get settings
    const settings = this.getSettings();
    
    // Initialize API client
    this.api = new PulseAPI(settings.host, settings.port, settings.token);

    // Initialize polling
    this.pollInterval = null;
    this.startPolling(settings.poll_interval || 60);

    // Register capability listeners
    this.registerCapabilityListener('alarm_generic', async (value) => {
      // This is read-only, but we need to handle it
      return value;
    });

    // Initial sync
    await this.syncWithPulse();
  }

  /**
   * onAdded is called when the user adds the device, called just after pairing.
   */
  async onAdded() {
    this.log('PulseServerDevice has been added');
  }

  /**
   * onSettings is called when the user updates the device's settings.
   */
  async onSettings({ oldSettings, newSettings, changedKeys }) {
    this.log('PulseServerDevice settings were changed');

    // Update API client if connection settings changed
    if (changedKeys.includes('host') || changedKeys.includes('port') || changedKeys.includes('token')) {
      this.api = new PulseAPI(newSettings.host, newSettings.port, newSettings.token);
      
      // Test new connection
      const isConnected = await this.api.testConnection();
      if (!isConnected) {
        throw new Error('Failed to connect with new settings');
      }
    }

    // Update poll interval if changed
    if (changedKeys.includes('poll_interval')) {
      this.startPolling(newSettings.poll_interval);
    }

    // Sync with new settings
    await this.syncWithPulse();
  }

  /**
   * onRenamed is called when the user updates the device's name.
   */
  async onRenamed(name) {
    this.log('PulseServerDevice was renamed to', name);
  }

  /**
   * onDeleted is called when the user deleted the device.
   */
  async onDeleted() {
    this.log('PulseServerDevice has been deleted');
    this.stopPolling();
  }

  /**
   * Start polling the Pulse API
   */
  startPolling(intervalSeconds) {
    this.stopPolling();
    
    this.log(`Starting polling every ${intervalSeconds} seconds`);
    
    this.pollInterval = this.homey.setInterval(async () => {
      try {
        await this.syncWithPulse();
      } catch (error) {
        this.error('Polling error:', error);
      }
    }, intervalSeconds * 1000);
  }

  /**
   * Stop polling the Pulse API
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
      this.log('Syncing with Pulse...');

      // Get current state
      const state = await this.api.getState();
      
      if (!state) {
        throw new Error('No state data received');
      }

      // Update health status
      const health = this.determineHealth(state);
      await this.setCapabilityValue('measure_health', health);

      // Count alerts
      const alertCount = this.countAlerts(state);
      await this.setCapabilityValue('meter_alerts', alertCount);
      await this.setCapabilityValue('alarm_generic', alertCount > 0);

      // Trigger alert flow if alerts changed
      const oldAlertCount = this.getCapabilityValue('meter_alerts') || 0;
      if (alertCount > oldAlertCount && oldAlertCount > 0) {
        await this.homey.flow.getDeviceTriggerCard('alert_triggered')
          .trigger(this, { alert_count: alertCount })
          .catch(err => this.error('Error triggering alert:', err));
      }

      // Count nodes
      const nodeCount = state.nodes ? Object.keys(state.nodes).length : 0;
      await this.setCapabilityValue('meter_nodes', nodeCount);

      // Count VMs and containers
      let vmCount = 0;
      let containerCount = 0;
      
      if (state.nodes) {
        Object.values(state.nodes).forEach(node => {
          if (node.vms) vmCount += Object.keys(node.vms).length;
          if (node.containers) containerCount += Object.keys(node.containers).length;
        });
      }

      await this.setCapabilityValue('meter_vms', vmCount);
      await this.setCapabilityValue('meter_containers', containerCount);

      // Calculate uptime (if available)
      if (state.uptime) {
        const uptimeHours = Math.floor(state.uptime / 3600);
        await this.setCapabilityValue('measure_uptime', uptimeHours);
      }

      // Trigger health change flow
      const oldHealth = this.getCapabilityValue('measure_health');
      if (oldHealth && oldHealth !== health) {
        await this.homey.flow.getDeviceTriggerCard('health_changed')
          .trigger(this, { health: health })
          .catch(err => this.error('Error triggering health change:', err));
      }

      await this.setAvailable();
      this.log('Sync completed successfully');

    } catch (error) {
      this.error('Failed to sync with Pulse:', error);
      await this.setUnavailable(`Failed to connect: ${error.message}`);
    }
  }

  /**
   * Determine overall health status from state
   */
  determineHealth(state) {
    if (!state) return 'unhealthy';
    
    // Check if there are any alerts
    const alertCount = this.countAlerts(state);
    if (alertCount > 0) return 'degraded';
    
    // Check node statuses
    if (state.nodes) {
      for (const node of Object.values(state.nodes)) {
        if (node.status !== 'online') {
          return 'degraded';
        }
      }
    }
    
    return 'healthy';
  }

  /**
   * Count total alerts from state
   */
  countAlerts(state) {
    let count = 0;
    
    if (state.alerts && Array.isArray(state.alerts)) {
      count += state.alerts.length;
    }
    
    return count;
  }

}

module.exports = PulseServerDevice;
