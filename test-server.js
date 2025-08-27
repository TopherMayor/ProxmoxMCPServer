// Test script for the Proxmox MCP Server
// This script demonstrates how to interact with the MCP server

import { Client } from '@modelcontextprotocol/sdk';

async function testMcpServer() {
  console.log('Testing Proxmox MCP Server...');
  
  // In a real implementation, we would connect to the MCP server
  // For now, we'll just show what the interaction would look like
  
  console.log(`
MCP Server Interaction Example:

1. Client connects to MCP server
2. Client requests available tools
3. Client calls tools like:
   - list_vms()
   - get_vm_status({ vmid: 100 })
   - get_system_info()
   
Example response from list_vms:
{
  "vms": [
    {
      "vmid": 100,
      "name": "truenas",
      "status": "running",
      "mem": 16384,
      "disk": 20
    },
    {
      "vmid": 102,
      "name": "W11",
      "status": "running",
      "mem": 16384,
      "disk": 500
    }
  ]
}
`);
  
  console.log('Test completed.');
}

testMcpServer().catch(console.error);