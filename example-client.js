// Example client showing how to use the Proxmox MCP Server

async function exampleClient() {
  console.log('Example client for Proxmox MCP Server');
  console.log('=====================================');
  
  // This is pseudocode showing how a client would interact with the server
  console.log(`
// Client configuration
const config = {
  "mcpServers": {
    "proxmox": {
      "command": "npx",
      "args": [
        "-y",
        "@example/proxmox-mcp-server"
      ],
      "env": {
        "PROXMOX_HOST": "192.168.254.10",
        "PROXMOX_API_TOKEN": "your-api-token-here"
      }
    }
  }
};

// Client usage example
const client = new MCPClient(config);

// List all VMs
const vms = await client.callTool('list_vms');
console.log('VMs:', vms);

// Get status of a specific VM
const status = await client.callTool('get_vm_status', { vmid: 100 });
console.log('VM 100 status:', status);

// Get system information
const systemInfo = await client.callTool('get_system_info');
console.log('System info:', systemInfo);
`);
  
  console.log('\nThis demonstrates the standard MCP pattern where:');
  console.log('- Tools are registered by the server');
  console.log('- Clients call tools through the MCP protocol');
  console.log('- Responses are structured and standardized');
  console.log('- Error handling is built into the protocol');
}

exampleClient();