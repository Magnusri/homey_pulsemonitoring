# Homey Pulse Monitoring

Homey App for integrating Pulse Monitoring to monitor your Proxmox infrastructure devices.

## Description

This Homey app integrates with [Pulse Monitoring](https://github.com/rcourtman/Pulse) to provide real-time monitoring of your Proxmox infrastructure directly in Homey. Monitor nodes, VMs, containers, and receive alerts when issues arise.

## Features

- **Monitor Pulse Server**: Track overall system health, alerts, and resource counts
- **Monitor Individual Nodes**: Get detailed metrics for each Proxmox node
- **Real-time Metrics**: CPU, memory, and storage usage tracking
- **Alert Notifications**: Get notified when alerts are triggered
- **Flow Integration**: Create automations based on infrastructure status
- **Configurable Polling**: Set custom polling intervals (30-300 seconds)

## Requirements

- Homey Pro (Local)
- Pulse Monitoring server running on your network
- API token from Pulse server

## Installation

1. Install the app from the Homey App Store (or install via CLI during development)
2. Add a Pulse Server device:
   - Go to Devices → Add Device → Pulse Monitoring → Pulse Server
   - Enter your Pulse server IP/hostname
   - Enter the port (default: 7655)
   - Enter your API token
   - Test the connection
3. Add Node devices (optional):
   - Go to Devices → Add Device → Pulse Monitoring → Pulse Node
   - Select nodes you want to monitor individually

## Getting an API Token

To get an API token from your Pulse server:

1. Access your Pulse web interface
2. Go to Settings → Security → API Tokens
3. Create a new token with a descriptive name
4. Copy the token and use it when pairing the Pulse Server device in Homey

## Supported Devices

### Pulse Server

The main device that represents your Pulse monitoring server.

**Capabilities:**
- Health Status (healthy/degraded/unhealthy)
- Active Alerts count
- System uptime (hours)
- Number of nodes
- Number of VMs
- Number of containers
- Alert alarm (on/off)

**Settings:**
- Server host
- Port
- API token
- Poll interval

### Pulse Node

Represents individual Proxmox nodes in your infrastructure.

**Capabilities:**
- CPU usage (%)
- Memory usage (%)
- Storage usage (%)
- Number of VMs on node
- Number of containers on node
- Alert status (on/off)

## Flow Cards

### Triggers

- **Health status changed**: When system health changes
- **New alert triggered**: When a new alert appears
- **Node status changed**: When a node status changes
- **CPU usage is high**: When CPU exceeds threshold
- **Memory usage is high**: When memory exceeds threshold
- **Storage usage is high**: When storage exceeds threshold

### Conditions

- **System is healthy**: Check if Pulse system is healthy
- **Has active alerts**: Check if there are active alerts
- **CPU usage above threshold**: Check CPU usage level
- **Memory usage above threshold**: Check memory usage level

### Actions

- **Refresh device state**: Force refresh from Pulse API
- **Get system status**: Get current status as text

## Example Flows

### High CPU Alert

**When**: CPU usage is high (threshold: 80%)  
**And**: Node is "pve-node-1"  
**Then**: Send notification "High CPU usage on node 1"

### System Unhealthy

**When**: Health status changed  
**And**: System is unhealthy  
**Then**: Send notification "Pulse system is unhealthy!"

### Daily Status Report

**When**: Time is 09:00  
**Then**: Get system status → Send notification with status

## Troubleshooting

### Device shows as unavailable

- Check that your Pulse server is running and accessible
- Verify the IP address and port are correct
- Test your API token in the device settings
- Check your network connectivity

### No nodes appear when adding Node device

- Make sure you've added a Pulse Server device first
- Verify that your Pulse server has nodes configured
- Check that the Pulse Server device is available and syncing

### Metrics not updating

- Check the poll interval in device settings
- Verify network connectivity to Pulse server
- Check Homey app logs for errors

## API Documentation

This app uses the Pulse Monitoring API. For more information, see:
https://github.com/rcourtman/Pulse/blob/main/docs/API.md

## Support

For issues, questions, or feature requests, please visit:
https://github.com/Magnusri/homey_pulsemonitoring

## License

MIT License

## Changelog

### 1.0.0 (2024)
- Initial release
- Support for Pulse Server and Node devices
- Real-time monitoring of CPU, memory, and storage
- Flow card integration
- Alert notifications