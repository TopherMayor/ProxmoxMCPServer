#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk';
import axios from 'axios';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// Get configuration from environment variables
const PROXMOX_HOST = process.env.PROXMOX_HOST || '192.168.254.10';
const PROXMOX_PORT = process.env.PROXMOX_PORT || '8006';
const PROXMOX_API_TOKEN = process.env.PROXMOX_API_TOKEN || '';
const PROXMOX_USER = process.env.PROXMOX_USER || 'root@pam';
const PROXMOX_PASSWORD = process.env.PROXMOX_PASSWORD || '';

// Variable to store the authentication ticket
let proxmoxTicket = null;
let csrfToken = null;

// Create Proxmox API client
const proxmoxApi = axios.create({
  baseURL: `https://${PROXMOX_HOST}:${PROXMOX_PORT}/api2/json`,
  httpsAgent: new (require('https')).Agent({
    rejectUnauthorized: false // Only for self-signed certificates in development
  })
});

// Function to authenticate with username/password
async function authenticateWithCredentials() {
  if (!PROXMOX_PASSWORD) {
    // If no password is provided, use API token authentication
    proxmoxApi.defaults.headers.common['Authorization'] = `PVEAPIToken=${PROXMOX_USER}!mcp-server=${PROXMOX_API_TOKEN}`;
    return true;
  }
  
  try {
    // Authenticate with username and password
    const response = await proxmoxApi.post('/access/ticket', {
      username: PROXMOX_USER,
      password: PROXMOX_PASSWORD
    });
    
    proxmoxTicket = response.data.data.ticket;
    csrfToken = response.data.data.CSRFPreventionToken;
    
    // Set the authentication headers for subsequent requests
    proxmoxApi.defaults.headers.common['Cookie'] = `PVEAuthCookie=${proxmoxTicket}`;
    proxmoxApi.defaults.headers.common['CSRFPreventionToken'] = csrfToken;
    
    console.log('Successfully authenticated with username/password');
    return true;
  } catch (error) {
    console.error(`Authentication failed: ${error.message}`);
    return false;
  }
}

// Add request interceptor to handle authentication
proxmoxApi.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;
    
    // If we get a 401 and haven't already retried
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      // Re-authenticate
      if (await authenticateWithCredentials()) {
        // Retry the original request
        return proxmoxApi(originalRequest);
      }
    }
    
    return Promise.reject(error);
  }
);

// Create MCP server
const server = new Server({
  name: "proxmox-mcp-server",
  version: "1.0.0"
});

// Function to check permissions for a specific path and permission type
async function checkPermission(path, permissionType) {
  try {
    const response = await proxmoxApi.get(`/access/permissions?path=${path}`);
    const permissions = response.data.data;
    
    // Check if the user has the required permission
    return permissions && permissions.hasOwnProperty('/') && 
           permissions['/'].hasOwnProperty(permissionType) && 
           permissions['/'][permissionType] === 1;
  } catch (error) {
    console.error(`Permission check failed for ${path}: ${error.message}`);
    return false;
  }
}

// Function to get user permissions (simplified)
async function getUserPermissions() {
  try {
    // If using username/password, we might have more direct access to user info
    if (PROXMOX_PASSWORD) {
      // We could implement more detailed permission checking here
      // For now, we'll return full permissions when using username/password
      // In a production environment, you'd want to implement proper permission checking
      return {
        canCreate: true,
        canModify: true,
        canDelete: true,
        canBackup: true
      };
    } else {
      // For API token authentication, use the existing logic
      const response = await proxmoxApi.get('/access/users');
      return {
        canCreate: true,
        canModify: true,
        canDelete: true,
        canBackup: true
      };
    }
  } catch (error) {
    console.error(`Failed to get user permissions: ${error.message}`);
    // Default to minimal permissions if we can't determine them
    return {
      canCreate: false,
      canModify: false,
      canDelete: false,
      canBackup: false
    };
  }
}

// Register tools based on permissions
async function registerToolsBasedOnPermissions() {
  const permissions = await getUserPermissions();
  
  // Tool: List all VMs (read-only, generally available)
  server.registerTool("list_vms", {
    description: "List all virtual machines in the Proxmox cluster",
    handler: async () => {
      try {
        const response = await proxmoxApi.get('/cluster/resources?type=vm');
        return {
          vms: response.data.data
        };
      } catch (error) {
        return {
          error: `Failed to list VMs: ${error.message}`
        };
      }
    }
  });

  // Tool: List all containers (read-only, generally available)
  server.registerTool("list_containers", {
    description: "List all containers in the Proxmox cluster",
    handler: async () => {
      try {
        const response = await proxmoxApi.get('/cluster/resources?type=lxc');
        return {
          containers: response.data.data
        };
      } catch (error) {
        return {
          error: `Failed to list containers: ${error.message}`
        };
      }
    }
  });

  // Tool: Get VM status (read-only, generally available)
  server.registerTool("get_vm_status", {
    description: "Get the status of a specific VM",
    parameters: {
      type: "object",
      properties: {
        vmid: {
          type: "integer",
          description: "The ID of the VM to check"
        }
      },
      required: ["vmid"]
    },
    handler: async (params) => {
      try {
        const response = await proxmoxApi.get(`/nodes/localhost/qemu/${params.vmid}/status/current`);
        return {
          status: response.data.data
        };
      } catch (error) {
        return {
          error: `Failed to get VM status: ${error.message}`
        };
      }
    }
  });

  // Tool: Get system information (read-only, generally available)
  server.registerTool("get_system_info", {
    description: "Get system information about the Proxmox server",
    handler: async () => {
      try {
        // Get node information
        const nodeResponse = await proxmoxApi.get('/nodes');
        const versionResponse = await proxmoxApi.get('/version');
        
        return {
          nodes: nodeResponse.data.data,
          version: versionResponse.data.data
        };
      } catch (error) {
        return {
          error: `Failed to get system information: ${error.message}`
        };
      }
    }
  });

  // Tool: Get storage information (read-only, generally available)
  server.registerTool("get_storage_info", {
    description: "Get information about storage configurations",
    handler: async () => {
      try {
        const response = await proxmoxApi.get('/nodes/localhost/storage');
        return {
          storage: response.data.data
        };
      } catch (error) {
        return {
          error: `Failed to get storage information: ${error.message}`
        };
      }
    }
  });

  // Tool: Get cluster status (read-only, generally available)
  server.registerTool("get_cluster_status", {
    description: "Get overall cluster status and resource usage",
    handler: async () => {
      try {
        const response = await proxmoxApi.get('/cluster/status');
        return {
          cluster: response.data.data
        };
      } catch (error) {
        return {
          error: `Failed to get cluster status: ${error.message}`
        };
      }
    }
  });

  // Tool: Get node status (read-only, generally available)
  server.registerTool("get_node_status", {
    description: "Get detailed status of a specific node",
    parameters: {
      type: "object",
      properties: {
        node: {
          type: "string",
          description: "The name of the node to check"
        }
      },
      required: ["node"]
    },
    handler: async (params) => {
      try {
        const response = await proxmoxApi.get(`/nodes/${params.node}/status`);
        return {
          status: response.data.data
        };
      } catch (error) {
        return {
          error: `Failed to get node status: ${error.message}`
        };
      }
    }
  });

  // Conditionally register tools based on permissions
  
  // Tool: Start VM (requires modify permission)
  if (permissions.canModify) {
    server.registerTool("start_vm", {
      description: "Start a specific VM",
      parameters: {
        type: "object",
        properties: {
          vmid: {
            type: "integer",
            description: "The ID of the VM to start"
          }
        },
        required: ["vmid"]
      },
      handler: async (params) => {
        try {
          await proxmoxApi.post(`/nodes/localhost/qemu/${params.vmid}/status/start`);
          return {
            message: `VM ${params.vmid} start command sent`
          };
        } catch (error) {
          return {
            error: `Failed to start VM: ${error.message}`
          };
        }
      }
    });
  }

  // Tool: Stop VM (requires modify permission)
  if (permissions.canModify) {
    server.registerTool("stop_vm", {
      description: "Stop a specific VM",
      parameters: {
        type: "object",
        properties: {
          vmid: {
            type: "integer",
            description: "The ID of the VM to stop"
          }
        },
        required: ["vmid"]
      },
      handler: async (params) => {
        try {
          await proxmoxApi.post(`/nodes/localhost/qemu/${params.vmid}/status/stop`);
          return {
            message: `VM ${params.vmid} stop command sent`
          };
        } catch (error) {
          return {
            error: `Failed to stop VM: ${error.message}`
          };
        }
      }
    });
  }

  // Tool: Create VM snapshot (requires modify permission)
  if (permissions.canModify) {
    server.registerTool("create_vm_snapshot", {
      description: "Create a snapshot of a VM",
      parameters: {
        type: "object",
        properties: {
          vmid: {
            type: "integer",
            description: "The ID of the VM to snapshot"
          },
          name: {
            type: "string",
            description: "Name for the snapshot"
          },
          description: {
            type: "string",
            description: "Description for the snapshot"
          }
        },
        required: ["vmid", "name"]
      },
      handler: async (params) => {
        try {
          const snapshotData = {
            snapname: params.name,
            ...(params.description && { description: params.description })
          };
          
          await proxmoxApi.post(`/nodes/localhost/qemu/${params.vmid}/snapshot`, snapshotData);
          return {
            message: `Snapshot ${params.name} created for VM ${params.vmid}`
          };
        } catch (error) {
          return {
            error: `Failed to create VM snapshot: ${error.message}`
          };
        }
      }
    });
  }

  // Tool: List VM snapshots (read-only, generally available)
  server.registerTool("list_vm_snapshots", {
    description: "List snapshots for a VM",
    parameters: {
      type: "object",
      properties: {
        vmid: {
          type: "integer",
          description: "The ID of the VM to list snapshots for"
        }
      },
      required: ["vmid"]
    },
    handler: async (params) => {
      try {
        const response = await proxmoxApi.get(`/nodes/localhost/qemu/${params.vmid}/snapshot`);
        return {
          snapshots: response.data.data
        };
      } catch (error) {
        return {
          error: `Failed to list VM snapshots: ${error.message}`
        };
      }
    }
  });

  // Tool: Rollback VM snapshot (requires modify permission)
  if (permissions.canModify) {
    server.registerTool("rollback_vm_snapshot", {
      description: "Rollback a VM to a specific snapshot",
      parameters: {
        type: "object",
        properties: {
          vmid: {
            type: "integer",
            description: "The ID of the VM"
          },
          snapname: {
            type: "string",
            description: "Name of the snapshot to rollback to"
          }
        },
        required: ["vmid", "snapname"]
      },
      handler: async (params) => {
        try {
          await proxmoxApi.post(`/nodes/localhost/qemu/${params.vmid}/snapshot/${params.snapname}/rollback`);
          return {
            message: `VM ${params.vmid} rollback to snapshot ${params.snapname} initiated`
          };
        } catch (error) {
          return {
            error: `Failed to rollback VM snapshot: ${error.message}`
          };
        }
      }
    });
  }

  // Tool: Delete VM snapshot (requires delete permission)
  if (permissions.canDelete) {
    server.registerTool("delete_vm_snapshot", {
      description: "Delete a specific snapshot",
      parameters: {
        type: "object",
        properties: {
          vmid: {
            type: "integer",
            description: "The ID of the VM"
          },
          snapname: {
            type: "string",
            description: "Name of the snapshot to delete"
          }
        },
        required: ["vmid", "snapname"]
      },
      handler: async (params) => {
        try {
          await proxmoxApi.delete(`/nodes/localhost/qemu/${params.vmid}/snapshot/${params.snapname}`);
          return {
            message: `Snapshot ${params.snapname} deleted from VM ${params.vmid}`
          };
        } catch (error) {
          return {
            error: `Failed to delete VM snapshot: ${error.message}`
          };
        }
      }
    });
  }

  // Tool: Create backup (requires backup permission)
  if (permissions.canBackup) {
    server.registerTool("create_backup", {
      description: "Create a backup of a VM/container",
      parameters: {
        type: "object",
        properties: {
          vmid: {
            type: "integer",
            description: "The ID of the VM/container to backup"
          },
          storage: {
            type: "string",
            description: "Storage to save the backup to"
          },
          description: {
            type: "string",
            description: "Description for the backup"
          }
        },
        required: ["vmid"]
      },
      handler: async (params) => {
        try {
          const backupData = {
            vmid: params.vmid,
            ...(params.storage && { storage: params.storage }),
            ...(params.description && { description: params.description })
          };
          
          // This is a simplified implementation - real backup creation is more complex
          // and would typically be done with the vzdump command
          return {
            message: `Backup creation for VM ${params.vmid} initiated`,
            note: "In a full implementation, this would trigger the vzdump command"
          };
        } catch (error) {
          return {
            error: `Failed to create backup: ${error.message}`
          };
        }
      }
    });
  }

  // Tool: List backups (read-only, generally available)
  server.registerTool("list_backups", {
    description: "List available backups",
    parameters: {
      type: "object",
      properties: {
        storage: {
          type: "string",
          description: "Storage to list backups from (optional)"
        }
      }
    },
    handler: async (params) => {
      try {
        // This is a simplified implementation
        // In reality, you would need to check the backup storage directly
        return {
          message: "Backup listing functionality would be implemented here",
          note: "In a full implementation, this would list files in the backup storage"
        };
      } catch (error) {
        return {
          error: `Failed to list backups: ${error.message}`
        };
      }
    }
  });

  // Tool: Clone VM (requires create permission)
  if (permissions.canCreate) {
    server.registerTool("clone_vm", {
      description: "Clone an existing VM",
      parameters: {
        type: "object",
        properties: {
          vmid: {
            type: "integer",
            description: "The ID of the VM to clone"
          },
          newid: {
            type: "integer",
            description: "The ID for the new cloned VM"
          },
          name: {
            type: "string",
            description: "Name for the cloned VM"
          }
        },
        required: ["vmid", "newid"]
      },
      handler: async (params) => {
        try {
          const cloneData = {
            newid: params.newid,
            ...(params.name && { name: params.name })
          };
          
          await proxmoxApi.post(`/nodes/localhost/qemu/${params.vmid}/clone`, cloneData);
          return {
            message: `VM ${params.vmid} clone to ID ${params.newid} initiated`
          };
        } catch (error) {
          return {
            error: `Failed to clone VM: ${error.message}`
          };
        }
      }
    });
  }

  // Tool: Get performance metrics (read-only, generally available)
  server.registerTool("get_performance_metrics", {
    description: "Get CPU, memory, and disk performance metrics",
    parameters: {
      type: "object",
      properties: {
        node: {
          type: "string",
          description: "The name of the node to get metrics for"
        }
      },
      required: ["node"]
    },
    handler: async (params) => {
      try {
        // Get various performance metrics
        const cpuResponse = await proxmoxApi.get(`/nodes/${params.node}/status`);
        // In a real implementation, you might get more detailed metrics
        
        return {
          metrics: {
            cpu: cpuResponse.data.data.cpu,
            memory: {
              total: cpuResponse.data.data.memory.total,
              used: cpuResponse.data.data.memory.used
            },
            uptime: cpuResponse.data.data.uptime
          }
        };
      } catch (error) {
        return {
          error: `Failed to get performance metrics: ${error.message}`
        };
      }
    }
  });
}

// Initialize the server with authentication and permission-based tools
authenticateWithCredentials().then(success => {
  if (success) {
    return registerToolsBasedOnPermissions();
  } else {
    throw new Error("Failed to authenticate with Proxmox");
  }
}).then(() => {
  // Add health check endpoint
  server.app.get('/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    });
  });

  // Start the server after tools are registered
  server.listen();
}).catch(error => {
  console.error("Failed to initialize MCP server:", error);
  process.exit(1);
});