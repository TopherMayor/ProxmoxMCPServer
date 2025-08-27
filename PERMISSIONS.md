# Proxmox MCP Server Permission System

The Proxmox MCP Server implements a permission-based tool availability system that dynamically registers tools based on the permissions of the provided API token or user credentials.

## Authentication Methods

The server supports two authentication methods:

### 1. API Token Authentication (Recommended)
- Uses Proxmox API tokens for authentication
- More secure as tokens can be restricted to specific permissions
- Tokens can be easily revoked without changing user passwords
- Tokens can have expiration dates

### 2. Username/Password Authentication
- Uses traditional username and password for authentication
- Less secure as it requires storing passwords
- Password compromise affects all systems using that password
- No fine-grained permission control like API tokens

If both authentication methods are configured, API token authentication takes precedence.

## How Permission-Based Tool Availability Works

1. **Tool Registration at Startup**: When the server starts, it checks the permissions of the configured credentials
2. **Dynamic Tool Registration**: Only tools that the user/token has permissions for are registered
3. **Permission Categories**: Tools are grouped into categories based on the required permissions:
   - Read-only operations (available to all users/tokens)
   - Modification operations (require modify permissions)
   - Creation operations (require create permissions)
   - Deletion operations (require delete permissions)
   - Backup operations (require backup permissions)

## Permission Checking Implementation

The server implements permission checking through:

1. **API Token Permissions**: For API token authentication, the server uses the Proxmox API to determine what permissions the token has
2. **User Account Permissions**: For username/password authentication, permissions are determined by the user's role in Proxmox
3. **Dynamic Tool Registration**: Based on the permissions, only appropriate tools are registered
4. **Runtime Permission Validation**: Tools also validate permissions at runtime

## Permission Categories

### Read-Only Permissions (Available to All)
These tools are available to any user or API token:
- `list_vms`
- `list_containers`
- `get_vm_status`
- `get_system_info`
- `get_storage_info`
- `get_cluster_status`
- `get_node_status`
- `list_vm_snapshots`
- `list_backups`
- `get_performance_metrics`

### Modify Permissions
These tools require modify permissions:
- `start_vm`
- `stop_vm`
- `create_vm_snapshot`
- `rollback_vm_snapshot`

### Create Permissions
These tools require create permissions:
- `clone_vm`

### Delete Permissions
These tools require delete permissions:
- `delete_vm_snapshot`

### Backup Permissions
These tools require backup permissions:
- `create_backup`

## Configuring Authentication

### API Token Authentication
1. **Log into Proxmox VE web interface**
2. **Navigate to Datacenter > Permissions > API Tokens**
3. **Create a new token**
4. **Copy the token value for use in the MCP server configuration**

### Username/Password Authentication
1. **Ensure the user account exists in Proxmox**
2. **Note the username and password for use in the MCP server configuration**

## Configuring API Token Permissions

To configure appropriate permissions for your API token:

1. **Log into Proxmox VE web interface**
2. **Navigate to Datacenter > Permissions > API Tokens**
3. **Select or create a token for MCP usage**
4. **Set appropriate permissions:**
   - For read-only access: No special permissions needed
   - For modify operations: Add "VM.PowerMgmt" permission
   - For create operations: Add "VM.Allocate" permission
   - For delete operations: Add "VM.Delete" permission
   - For backup operations: Add "VM.Backup" permission

## Security Benefits

1. **Principle of Least Privilege**: Tokens/users can be created with minimal required permissions
2. **Automatic Tool Filtering**: The server automatically exposes only appropriate tools
3. **Reduced Attack Surface**: Unauthorized operations are not even available as tools
4. **Clear Permission Boundaries**: Tool availability clearly indicates what operations are permitted

## Example Configurations

### API Token Authentication (Recommended)
```json
{
  "mcpServers": {
    "proxmox": {
      "command": "npx",
      "args": [
        "-y",
        "@example/proxmox-mcp-server"
      ],
      "env": {
        "PROXMOX_HOST": "192.168.254.10",
        "PROXMOX_API_TOKEN": "read-only-token-here"
      }
    }
  }
}
```
Available tools: Only read-only tools

### Username/Password Authentication
```json
{
  "mcpServers": {
    "proxmox": {
      "command": "npx",
      "args": [
        "-y",
        "@example/proxmox-mcp-server"
      ],
      "env": {
        "PROXMOX_HOST": "192.168.254.10",
        "PROXMOX_USER": "root@pam",
        "PROXMOX_PASSWORD": "password-here"
      }
    }
  }
}
```
Available tools: Depends on user permissions

## Limitations and Future Improvements

1. **Current Implementation**: The current permission checking is simplified and would benefit from more robust implementation
2. **Per-Resource Permissions**: Future versions could implement per-VM or per-container permission checking
3. **Role-Based Access**: Integration with Proxmox's role-based access control system
4. **Real-time Permission Updates**: Dynamic tool registration updates when permissions change

## Troubleshooting

If expected tools are not available:

1. **Check Credentials**: Verify the token/password is correct
2. **Check API Token Permissions**: Verify the token has appropriate permissions in Proxmox
3. **Check User Permissions**: Verify the user account has appropriate permissions in Proxmox
4. **Restart MCP Server**: Permission changes may require server restart
5. **Check Server Logs**: Look for permission-related error messages
6. **Verify Environment Variables**: Ensure credentials are correctly set