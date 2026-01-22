# Next.js MCP Server

A Model Context Protocol (MCP) server that enables Claude to interact with Next.js projects, facilitating file operations, command execution, and project management.

## 📋 Overview

This MCP provides a secure interface for Claude to work with your Next.js projects. It includes tools for file management, npm command execution, component scaffolding, and configuration access.

## 🔒 Security

The server implements robust path validation to ensure all file operations remain within the designated base directory. All paths are validated against `NEXTJS_PROJECT_PATH` or a default directory.

### Security Features:
- ✅ Path validation to prevent directory traversal attacks
- ✅ Automatic rejection of paths attempting to escape the base directory
- ✅ Debug logging for operation auditing
- ✅ Safe error handling without exposing sensitive information
- ✅ Sandboxed command execution within the project directory

## 🛠️ Available Tools

### 1. **Read File**
Reads the contents of a file within the project.

**Parameters:**
```json
{
  "filePath": "src/components/Button.tsx"
}
```

**Response:**
```json
{
  "success": true,
  "filePath": "src/components/Button.tsx",
  "content": "export default function Button() { ... }"
}
```

---

### 2. **Write File**
Creates or modifies a file in the project. Optionally creates required directories.

**Parameters:**
```json
{
  "filePath": "src/utils/helpers.ts",
  "content": "export function helper() { ... }",
  "createDirectories": true
}
```

**Response:**
```json
{
  "success": true,
  "filePath": "src/utils/helpers.ts",
  "message": "File created/updated successfully. Size: 256 bytes",
  "size": 256
}
```

---

### 3. **List Files**
Lists files and directories, optionally recursively.

**Parameters:**
```json
{
  "dirPath": "src/components",
  "recursive": false
}
```

**Response:**
```json
{
  "success": true,
  "dirPath": "src/components",
  "files": [
    {
      "type": "file",
      "path": "src/components/Button.tsx",
      "name": "Button.tsx",
      "size": 1024
    },
    {
      "type": "directory",
      "path": "src/components/layout",
      "name": "layout"
    }
  ],
  "count": 2
}
```

**Features:**
- Automatic exclusion of `.` (hidden files), `node_modules`, and `.next` directories
- Relative path reporting for easy reference
- File size information
- Recursive directory traversal option

---

### 4. **Delete File**
Removes a file from the project.

**Parameters:**
```json
{
  "filePath": "src/components/OldComponent.tsx"
}
```

**Response:**
```json
{
  "success": true,
  "filePath": "src/components/OldComponent.tsx",
  "message": "File deleted successfully"
}
```

---

### 5. **Execute Command**
Executes terminal commands (npm, build, scripts, etc.).

**Parameters:**
```json
{
  "command": "npm install",
  "cwd": "."
}
```

**Response:**
```json
{
  "success": true,
  "command": "npm install",
  "cwd": "/home/user/project",
  "stdout": "added 150 packages...",
  "stderr": null
}
```

**Features:**
- 10MB output buffer for large command responses
- Support for custom working directories
- Captured stdout and stderr output
- Path validation on working directory

---

### 6. **Get Next.js Config**
Retrieves the Next.js configuration file contents.

**Automatically searches for:** `next.config.js`, `next.config.mjs`, `next.config.ts`

**Parameters:**
```json
{}
```

**Response:**
```json
{
  "success": true,
  "configFile": "next.config.js",
  "content": "/** @type {import('next').NextConfig} */ const nextConfig = { ... }"
}
```

---

### 7. **Get Package.json**
Reads and parses the project's `package.json` file.

**Parameters:**
```json
{}
```

**Response:**
```json
{
  "success": true,
  "packageJson": {
    "name": "my-app",
    "version": "1.0.0",
    "scripts": { ... },
    "dependencies": { ... },
    "devDependencies": { ... }
  }
}
```

---

### 8. **Create Next.js Component**
Scaffolds a new React component with proper structure.

**Parameters:**
```json
{
  "componentName": "Button",
  "componentPath": "src/components",
  "typescript": true,
  "clientComponent": false
}
```

**Generated file:** `src/components/Button.tsx`

```typescript
export default function Button(): React.FC {
  return (
    <div>
      <h1>Button</h1>
    </div>
  );
}
```

**With `clientComponent: true`:**
```typescript
'use client';

export default function Button(): React.FC {
  return (
    <div>
      <h1>Button</h1>
    </div>
  );
}
```

**Features:**
- Automatic TypeScript/JavaScript selection
- Optional `'use client'` directive for App Router components
- Proper file extension handling (`.tsx` or `.jsx`)
- Automatic directory creation

## 🚀 Installation & Setup

### Prerequisites
- Node.js 18 or higher
- npm or yarn
- An active Next.js project

### Installation Steps

1. **Clone or download the MCP server:**
   ```bash
   git clone <repository-url>
   cd nextjs-mcp
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure the project path (optional):**

   Set the environment variable to point to your Next.js project:
   ```bash
   export NEXTJS_PROJECT_PATH=/path/to/your/nextjs/project
   ```

   On Windows:
   ```cmd
   set NEXTJS_PROJECT_PATH=C:\path\to\your\nextjs\project
   ```

   If not set, the default path is: `C:/Users/alejo/Documents/Nextjs/my-app`

4. **Start the server:**
   ```bash
   npm start
   ```

   Or directly:
   ```bash
   node nextjs-mcp.js
   ```

   Expected output:
   ```
   [DEBUG] ALLOWED_BASE_PATH: /path/to/your/project
   MCP Server 'nextjs-mcp' started and listening on stdio
   ✅ Allowed directory path: /path/to/your/project
   ```

## 📦 Dependencies

```json
{
  "@modelcontextprotocol/sdk": "^0.x.x",
  "zod": "^3.x.x",
  "typescript": "^5.x.x",
  "node:fs/promises": "built-in",
  "node:path": "built-in",
  "node:child_process": "built-in",
  "util": "built-in"
}
```

## ⚙️ Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NEXTJS_PROJECT_PATH` | `C:/Users/alejo/Documents/Nextjs/my-app` | Absolute path to your Next.js project |

### Ignored Directories

The server automatically excludes the following from file listings:
- Hidden files (starting with `.`)
- `node_modules/`
- `.next/`

## 🎯 Use Cases

### 1. Component Refactoring
```
User: "Read Button.tsx and refactor it to use hooks"
→ Tool: Read File to get current content
→ Tool: Write File to save refactored version
```

### 2. Project Scaffolding
```
User: "Create 5 new pages for the dashboard"
→ Tool: Create Next.js Component (multiple times)
→ Tool: Write File to customize each component
```

### 3. Dependency Management
```
User: "Install the latest version of React and update package.json"
→ Tool: Execute Command (npm install react@latest)
→ Tool: Get Package.json to verify changes
```

### 4. Configuration Updates
```
User: "Show me the Next.js configuration and add a new webpack plugin"
→ Tool: Get Next.js Config to read current config
→ Tool: Write File to update the configuration
```

### 5. Project Analysis
```
User: "What's the structure of the project and what dependencies are installed?"
→ Tool: List Files to show directory structure
→ Tool: Get Package.json to list dependencies
```

### 6. Build Automation
```
User: "Build the project for production"
→ Tool: Execute Command (npm run build)
```

## 🔐 Security Considerations

### Path Validation
All file paths are normalized and validated against the configured base directory. Attempts to access files outside this directory are rejected with clear error messages.