// Test script for the Proxmox MCP Server authentication methods

console.log('Testing Proxmox MCP Server Authentication Methods');
console.log('==============================================');

console.log(`
Authentication Method Examples:

1. API Token Authentication:
   PROXMOX_HOST=192.168.254.10
   PROXMOX_API_TOKEN=your-token-here
   PROXMOX_USER=root@pam
   npx @example/proxmox-mcp-server

2. Username/Password Authentication:
   PROXMOX_HOST=192.168.254.10
   PROXMOX_USER=root@pam
   PROXMOX_PASSWORD=your-password-here
   npx @example/proxmox-mcp-server

Security Comparison:

API Token Authentication:
- Pros:
  * More secure (tokens can be restricted to specific permissions)
  * Tokens can be easily revoked without changing user passwords
  * Tokens can have expiration dates
  * No password storage required
- Cons:
  * Requires initial setup in Proxmox web interface

Username/Password Authentication:
- Pros:
  * Simpler initial setup
  * No need to create API tokens
- Cons:
  * Less secure (requires storing passwords)
  * Password compromise affects all systems using that password
  * No fine-grained permission control like API tokens

Best Practices:
1. Use API token authentication in production environments
2. Use username/password authentication only for testing/development
3. Always use HTTPS connections to Proxmox
4. Restrict network access to the Proxmox API
5. Use the principle of least privilege for both authentication methods
`);