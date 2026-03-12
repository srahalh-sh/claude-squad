import fs from "fs";
import path from "path";
import os from "os";

export interface MCPServerConfig {
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

export interface MCPConfig {
  mcpServers: Record<string, MCPServerConfig>;
}

/**
 * Bridge for managing MCP server configurations that get passed to Claude CLI
 */
export class MCPBridge {
  /**
   * Build MCP config JSON for passing to Claude CLI via --mcp-config
   */
  buildConfigForAgent(agentMcpServers: Record<string, unknown>[]): string | null {
    if (!agentMcpServers || agentMcpServers.length === 0) return null;

    const config: MCPConfig = { mcpServers: {} };

    for (const server of agentMcpServers) {
      const name = server.name as string;
      if (!name) continue;

      config.mcpServers[name] = {
        command: server.command as string,
        args: (server.args as string[]) || [],
        env: (server.env as Record<string, string>) || {},
      };
    }

    if (Object.keys(config.mcpServers).length === 0) return null;

    // Write to temp file and return path
    const tmpDir = path.join(os.tmpdir(), "claude-squad-mcp");
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }

    const configPath = path.join(tmpDir, `mcp-${Date.now()}.json`);
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

    return configPath;
  }

  /**
   * Get the user's existing Claude Code MCP configuration
   */
  getUserMCPConfig(): MCPConfig | null {
    const configPaths = [
      path.join(os.homedir(), ".claude", "mcp_servers.json"),
      path.join(os.homedir(), ".config", "claude", "mcp_servers.json"),
    ];

    for (const configPath of configPaths) {
      if (fs.existsSync(configPath)) {
        try {
          const content = fs.readFileSync(configPath, "utf-8");
          return JSON.parse(content) as MCPConfig;
        } catch {
          continue;
        }
      }
    }

    return null;
  }

  /**
   * List available MCP servers from user config
   */
  listAvailableServers(): string[] {
    const config = this.getUserMCPConfig();
    if (!config) return [];
    return Object.keys(config.mcpServers);
  }

  /**
   * Clean up temp MCP config files
   */
  cleanup(): void {
    const tmpDir = path.join(os.tmpdir(), "claude-squad-mcp");
    if (fs.existsSync(tmpDir)) {
      const files = fs.readdirSync(tmpDir);
      const maxAge = 60 * 60 * 1000; // 1 hour
      for (const file of files) {
        const filePath = path.join(tmpDir, file);
        const stat = fs.statSync(filePath);
        if (Date.now() - stat.mtimeMs > maxAge) {
          fs.unlinkSync(filePath);
        }
      }
    }
  }
}

// Singleton
export const mcpBridge = new MCPBridge();
