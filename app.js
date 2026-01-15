'use strict';

const Homey = require('homey');

class PulseMonitoringApp extends Homey.App {

  /**
   * onInit is called when the app is initialized.
   */
  async onInit() {
    this.log('PulseMonitoringApp has been initialized');

    // Register flow card listeners
    this._registerFlowCards();
  }

  /**
   * Register all flow card listeners
   */
  _registerFlowCards() {
    // Conditions
    const isHealthyCondition = this.homey.flow.getConditionCard('is_healthy');
    isHealthyCondition.registerRunListener(async (args, state) => {
      return args.device.getCapabilityValue('measure_health') === 'healthy';
    });

    const hasAlertsCondition = this.homey.flow.getConditionCard('has_alerts');
    hasAlertsCondition.registerRunListener(async (args, state) => {
      const alerts = args.device.getCapabilityValue('meter_alerts');
      return alerts > 0;
    });

    const cpuAboveCondition = this.homey.flow.getConditionCard('cpu_above');
    cpuAboveCondition.registerRunListener(async (args, state) => {
      const cpuUsage = args.device.getCapabilityValue('measure_cpu');
      return cpuUsage > args.threshold;
    });

    const memoryAboveCondition = this.homey.flow.getConditionCard('memory_above');
    memoryAboveCondition.registerRunListener(async (args, state) => {
      const memoryUsage = args.device.getCapabilityValue('measure_memory');
      return memoryUsage > args.threshold;
    });

    // Actions
    const refreshStateAction = this.homey.flow.getActionCard('refresh_state');
    refreshStateAction.registerRunListener(async (args, state) => {
      await args.device.syncWithPulse();
      return true;
    });

    const getStatusAction = this.homey.flow.getActionCard('get_status');
    getStatusAction.registerRunListener(async (args, state) => {
      const health = args.device.getCapabilityValue('measure_health');
      const alerts = args.device.getCapabilityValue('meter_alerts');
      const nodes = args.device.getCapabilityValue('meter_nodes');
      const vms = args.device.getCapabilityValue('meter_vms');
      const containers = args.device.getCapabilityValue('meter_containers');
      
      const statusText = `System Health: ${health}, Active Alerts: ${alerts}, Nodes: ${nodes}, VMs: ${vms}, Containers: ${containers}`;
      
      return { status_text: statusText };
    });
  }

}

module.exports = PulseMonitoringApp;
