import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

// ============ SECURITY CONTEXT ============
// Normalized base path for allowed file operations
const ALLOWED_BASE_PATH = process.env.NEXTJS_PROJECT_PATH || "C:/Users/alejo/Documents/Insightt/ui/my-app";

console.error(`[DEBUG] ALLOWED_BASE_PATH: ${ALLOWED_BASE_PATH}`);

// Function to validate that a given path is within the allowed base path
function validatePath(filePath: string): { valid: boolean; error?: string; fullPath?: string } {
  try {
    const fullPath = path.resolve(path.join(ALLOWED_BASE_PATH, filePath));
    const allowedResolved = path.resolve(ALLOWED_BASE_PATH);
    
    console.error(`[DEBUG] Validating path: filePath="${filePath}"`);
    console.error(`[DEBUG] fullPath="${fullPath}"`);
    console.error(`[DEBUG] allowedResolved="${allowedResolved}"`);
    
    if (!fullPath.startsWith(allowedResolved)) {
      return {
        valid: false,
        error: `Access denied: Path outside allowed directory ${ALLOWED_BASE_PATH}`
      };
    }

    return { valid: true, fullPath };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[validatePath] error:', message);

    return {
      valid: false,
      error: `Invalid path: ${message}`,
    };
  }
}

// Create a server instance
const server = new McpServer({
  name: "nextjs-mcp",
  version: "1.0.0",
});

// ============ TOOL 1: Read File ============
const readFileSchema = z.object({
  filePath: z.string().describe("Path to the file to read (relative to Next.js project root)")
});

server.registerTool(
  "read_file",
  {
    description: "Read the contents of a file in your Next.js project",
    inputSchema: readFileSchema
  },
  async ({ filePath }) => {
    try {
      const validation = validatePath(filePath);
      if (!validation.valid || !validation.fullPath) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error: validation.error ?? "Invalid path"
              }, null, 2)
            }
          ],
          isError: true
        };
      }

      const fullPath = validation.fullPath;
      const content = await fs.readFile(fullPath, "utf-8");
      
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              filePath,
              content
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============ TOOL 2: Write File ============
const writeFileSchema = z.object({
  filePath: z.string().describe("Path to the file to write (relative to Next.js project root)"),
  content: z.string().describe("Content to write to the file"),
  createDirectories: z.boolean().optional().default(true).describe("Create directories if they do not exist")
});

server.registerTool(
  "write_file",
  {
    description: "Write or modify a file in your Next.js project. If the file does not exist, it will be created.",
    inputSchema: writeFileSchema
  },
  async ({ filePath, content, createDirectories = true }) => {
    try {
      const validation = validatePath(filePath);
      if (!validation.valid || !validation.fullPath) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error: validation.error ?? "Invalid path"
              }, null, 2)
            }
          ],
          isError: true
        };
      }

      const fullPath = validation.fullPath;
      const dir = path.dirname(fullPath);

      if (createDirectories) {
        await fs.mkdir(dir, { recursive: true });
      }

      await fs.writeFile(fullPath, content, "utf-8");

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              filePath,
              message: `File created/updated successfully. Size: ${content.length} bytes`,
              size: content.length
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============ TOOL 3: List Files ============
const listFilesSchema = z.object({
  dirPath: z.string().optional().default(".").describe("Path to the directory to list (relative to Next.js project root)"),
  recursive: z.boolean().optional().default(false).describe("List directories recursively")
});

server.registerTool(
  "list_files",
  {
    description: "List files in a directory of the Next.js project. Can list recursively if needed.",
    inputSchema: listFilesSchema
  },
  async ({ dirPath = ".", recursive = false }) => {
    try {
      const validation = validatePath(dirPath);
      if (!validation.valid || !validation.fullPath) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error: validation.error ?? "Invalid path"
              }, null, 2)
            }
          ],
          isError: true
        };
      }

      const fullPath = validation.fullPath;

      type FileOrDirectory =
        | { type: "directory"; path: string; name: string }
        | { type: "file"; path: string; name: string; size: number };

      async function listDir(dir: string): Promise<FileOrDirectory[]> {
        const files = await fs.readdir(dir);
        const results: FileOrDirectory[] = [];

        for (const file of files) {
          // Skip hidden files and common Next.js build directories
          if (file.startsWith(".") || file === "node_modules" || file === ".next") continue;
          
          const filePath = path.join(dir, file);
          const stat = await fs.stat(filePath);
          const relativePath = path.relative(ALLOWED_BASE_PATH, filePath);

          if (stat.isDirectory()) {
            results.push({
              type: "directory",
              path: relativePath,
              name: file
            });
            if (recursive) {
              const nested = await listDir(filePath);
              results.push(...nested);
            }
          } else {
            results.push({
              type: "file",
              path: relativePath,
              name: file,
              size: stat.size
            });
          }
        }
        return results;
      }

      const files = await listDir(fullPath);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              dirPath,
              files,
              count: files.length
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============ TOOL 4: Delete File ============
const deleteFileSchema = z.object({
  filePath: z.string().describe("Path to the file to delete (relative to Next.js project root)")
});

server.registerTool(
  "delete_file",
  {
    description: "Delete a file from your Next.js project",
    inputSchema: deleteFileSchema
  },
  async ({ filePath }) => {
    try {
      const validation = validatePath(filePath);
      if (!validation.valid || !validation.fullPath) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error: validation.error ?? "Invalid path"
              }, null, 2)
            }
          ],
          isError: true
        };
      }

      const fullPath = validation.fullPath;
      await fs.unlink(fullPath);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              filePath,
              message: `File deleted successfully`
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============ TOOL 5: Execute Command ============
const executeCommandSchema = z.object({
  command: z.string().describe("Command to execute (e.g., npm install, npm run build, npm run dev)"),
  cwd: z.string().optional().describe("Directory to execute the command in (relative to Next.js project root)")
});

server.registerTool(
  "execute_command",
  {
    description: "Execute a command in the terminal within your Next.js project. Useful for installing packages, building, or running the dev server.",
    inputSchema: executeCommandSchema
  },
  async ({ command, cwd }) => {
    try {
      let workingDir = ALLOWED_BASE_PATH;
      
      if (cwd) {
        const validation = validatePath(cwd);
        if (!validation.valid || !validation.fullPath) {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  success: false,
                  error: validation.error ?? "Invalid path"
                }, null, 2)
              }
            ],
            isError: true
          };
        }
        workingDir = validation.fullPath;
      }

      const { exec } = await import("node:child_process");
      const { promisify } = await import("util");
      const execAsync = promisify(exec);

      const { stdout, stderr } = await execAsync(command, { 
        cwd: workingDir, 
        maxBuffer: 10 * 1024 * 1024 
      });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              command,
              cwd: workingDir,
              stdout,
              stderr: stderr || null
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============ TOOL 6: Get Next.js Config ============
server.registerTool(
  "get_nextjs_config",
  {
    description: "Get the current Next.js configuration (next.config.js or next.config.mjs)",
    inputSchema: z.object({})
  },
  async () => {
    try {
      let configPath: string | null = null;
      let content: string | null = null;

      // Try next.config.js first
      try {
        configPath = path.join(ALLOWED_BASE_PATH, "next.config.js");
        content = await fs.readFile(configPath, "utf-8");
      } catch {
        // Try next.config.mjs if .js doesn't exist
        try {
          configPath = path.join(ALLOWED_BASE_PATH, "next.config.mjs");
          content = await fs.readFile(configPath, "utf-8");
        } catch {
          // Try next.config.ts if .mjs doesn't exist
          configPath = path.join(ALLOWED_BASE_PATH, "next.config.ts");
          content = await fs.readFile(configPath, "utf-8");
        }
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              configFile: path.basename(configPath),
              content
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: `No Next.js config file found: ${errorMessage}`
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============ TOOL 7: Get Package.json ============
server.registerTool(
  "get_package_json",
  {
    description: "Get the package.json file of the Next.js project",
    inputSchema: z.object({})
  },
  async () => {
    try {
      const packageJsonPath = path.join(ALLOWED_BASE_PATH, "package.json");
      const content = await fs.readFile(packageJsonPath, "utf-8");
      const packageJson = JSON.parse(content);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              packageJson
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// ============ TOOL 8: Create Next.js Component ============
const createComponentSchema = z.object({
  componentName: z.string().describe("Name of the component (e.g., Button, Header)"),
  componentPath: z.string().describe("Path where to create the component (e.g., 'components' or 'app/components')"),
  typescript: z.boolean().optional().default(true).describe("Create TypeScript component"),
  clientComponent: z.boolean().optional().default(false).describe("Add 'use client' directive for client component")
});

server.registerTool(
  "create_nextjs_component",
  {
    description: "Create a new Next.js React component with proper structure",
    inputSchema: createComponentSchema
  },
  async ({ componentName, componentPath, typescript = true, clientComponent = false }) => {
    try {
      const ext = typescript ? "tsx" : "jsx";
      const fileName = `${componentName}.${ext}`;
      const fullPath = path.join(componentPath, fileName);
      
      const validation = validatePath(fullPath);
      if (!validation.valid || !validation.fullPath) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                error: validation.error ?? "Invalid path"
              }, null, 2)
            }
          ],
          isError: true
        };
      }

      const useClientDirective = clientComponent ? "'use client';\n\n" : "";
      const typeAnnotation = typescript ? ": React.FC" : "";
      
      const componentContent = `${useClientDirective}export default function ${componentName}()${typeAnnotation} {
  return (
    <div>
      <h1>${componentName}</h1>
    </div>
  );
}
`;

      const dir = path.dirname(validation.fullPath);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(validation.fullPath, componentContent, "utf-8");

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              componentName,
              filePath: fullPath,
              message: `Component created successfully at ${fullPath}`
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              error: errorMessage
            }, null, 2)
          }
        ],
        isError: true
      };
    }
  }
);

// Set up the transport and connect the server
const transport = new StdioServerTransport();
await server.connect(transport);

console.error(`MCP Server 'nextjs-mcp' started and listening on stdio`);
console.error(`✅ Allowed directory path: ${ALLOWED_BASE_PATH}`);