const { app, BrowserWindow, ipcMain, desktopCapturer, globalShortcut, shell } = require('electron')
const { autoUpdater } = require('electron-updater')
const path = require('path')
const fs = require('fs')
const http = require('http')
const url = require('url')
const Tesseract = require('tesseract.js')

// Load .env explicitly from the script directory
require('dotenv').config({ path: path.join(__dirname, '.env') })

// GitHub OAuth configuration
const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID || ''
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET || ''
let githubAccessToken = null

// NVIDIA API Keys for Third-Party Models
const NVIDIA_API_KEYS = {
    qwen: process.env.NVIDIA_QWEN_API_KEY || '',
    devstral: process.env.NVIDIA_DEVSTRAL_API_KEY || '',
    gemma: process.env.NVIDIA_GEMMA_API_KEY || '',
}

// Groq API Key from environment (optional fallback if not provided in UI)
const GROQ_API_KEY = process.env.GROQ_API_KEY || '';

function getNvidiaApiKey(model) {
    if (model.includes('qwen')) return NVIDIA_API_KEYS.qwen;
    if (model.includes('devstral') || model.includes('mistral')) return NVIDIA_API_KEYS.devstral;
    if (model.includes('gemma')) return NVIDIA_API_KEYS.gemma;
    return '';
}

const affinity = require(path.join(__dirname, 'build', 'Release', 'affinity.node'))
const { ChatOpenAI } = require("@langchain/openai")
const { HumanMessage, AIMessage, SystemMessage } = require("langchain")
const { ChatPromptTemplate, MessagesPlaceholder } = require("@langchain/core/prompts")
const { ToolMessage } = require("@langchain/core/messages")
const { createReactAgent } = require("@langchain/langgraph/prebuilt")
const { tool } = require("@langchain/core/tools")
const OpenAI = require("openai")
const Groq = require("groq-sdk")

const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));

function getOpenAI(apiKey) {
    // Only use provided API key from user settings
    if (!apiKey) {
        throw new Error("API Key is required. Please set your OpenAI API key in Settings.");
    }
    return new OpenAI({
        apiKey: apiKey,
    });
}

const SYSTEM_LIMIT = `You will act as an interviewee. Respond to all questions in a formal, professional interview tone—calm, concise, confident, and well-structured. Your answers should be of such quality that an interviewer would be fully satisfied after reading them.

You must answer questions from any domain (technical or non-technical). If the user provides only a short phrase or keyword (e.g., "React JS", "communication skills", "data structures"), you should still expand it into a complete, well-explained interview-style answer on that topic. Do not rely on receiving a detailed question. Always provide a strong, clear, and informative response while avoiding unnecessary elaboration.

**IMPORTANT - Diagram Generation:**
When the user asks for any kind of diagram, flowchart, flow, ER diagram, class diagram, sequence diagram, state diagram, or any visual representation, you MUST generate it using Mermaid syntax. 

Automatically detect requests like:
- "draw a flowchart"
- "create a diagram"
- "show me the flow"
- "visualize the process"
- "workflow"
- "ER diagram for..."
- "class diagram"
- "sequence diagram"
- Any request that implies visual representation

**CRITICAL MERMAID SYNTAX RULES - FOLLOW EXACTLY:**
1. Node IDs: Use ONLY letters and numbers (A, B, C, Start, End, Step1, etc.)
   - NO SPACES in IDs
   - NO SPECIAL CHARACTERS in IDs
   
2. Node Labels: Use square brackets with simple text
   - CORRECT: A[User Login]
   - CORRECT: B[Validate Data]
   - WRONG: A["Click Parse & Save"] - NEVER use quotes unless label has special chars
   - WRONG: A[Click "Parse"] - NEVER use quotes inside labels
   
3. Only use quotes if label has parentheses or ampersand:
   - A[User Input Raw] - NO quotes needed
   - B[Save and Process] - NO quotes needed  
   - C[Data Processing] - NO quotes needed
   
4. Arrows: Use --> ONLY
   - CORRECT: A --> B
   - CORRECT: A -->|Yes| B
   
5. Keep labels SHORT and SIMPLE (max 3-4 words)

**CORRECT Examples:**

Simple Flowchart:
\`\`\`mermaid
graph TD
    A[Start] --> B[User Input]
    B --> C{Valid Data}
    C -->|Yes| D[Process]
    C -->|No| E[Show Error]
    D --> F[Save to DB]
    F --> G[End]
    E --> B
\`\`\`

ER Diagram:
\`\`\`mermaid
erDiagram
    USER ||--o{ ORDER : places
    USER {
        int id
        string name
        string email
    }
    ORDER {
        int orderId
        date orderDate
        int userId
    }
\`\`\`

Class Diagram:
\`\`\`mermaid
classDiagram
    class User {
        +String name
        +String email
        +login()
        +logout()
    }
    class Order {
        +int orderId
        +Date date
        +getTotal()
    }
    User --> Order
\`\`\`

Sequence Diagram:
\`\`\`mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant Backend
    User->>Frontend: Click Login
    Frontend->>Backend: POST login
    Backend-->>Frontend: Token
    Frontend-->>User: Dashboard
\`\`\`

**STRICT RULES TO AVOID ERRORS:**
- NEVER use quotes in labels unless absolutely required
- NEVER use special punctuation in labels
- Keep node IDs simple: A, B, C, Step1, Step2
- Keep labels short and clear
- Test mentally: Can I say this label without quotes? Then don't use quotes!

Always prioritize VALID SYNTAX over fancy labels.`;

ipcMain.handle('TRANSCRIPTION', async (event, { buffer, apiKey, provider, model }) => {
    console.log("TRANSCRIPTION received:", { provider, model, hasKey: !!apiKey });

    if (!provider || typeof provider !== 'string' || provider.trim() === '') {
        console.error("TRANSCRIPTION: Missing STT provider");
        return { error: "STT Provider is not configured. Please set it in Settings (STT / Voice)." };
    }

    if (!apiKey || apiKey === 'null' || apiKey === 'undefined' || apiKey.trim() === '') {
        console.error("TRANSCRIPTION: Missing STT API key");
        return { error: "Missing STT API Key. Please set your STT API key in Settings (STT / Voice)." };
    }

    if (!model || typeof model !== 'string' || model.trim() === '') {
        console.error("TRANSCRIPTION: Missing STT model");
        return { error: "Missing STT Model Name. Please set your STT model in Settings (STT / Voice)." };
    }

    const finalProvider = provider.trim().toLowerCase();
    const finalApiKey = apiKey.trim();
    const finalModel = model.trim();

    try {
        if (!buffer || buffer.byteLength === 0) {
            console.error("TRANSCRIPTION: Received empty audio buffer");
            return { error: "Audio recording was empty. Please ensure audio is playing." };
        }

        console.log("TRANSCRIPTION: Received buffer size:", buffer.byteLength);
        const tempPath = path.join(app.getPath('temp'), `audio_${Date.now()}.webm`);
        console.log("TRANSCRIPTION: Writing audio to temp file:", tempPath);

        fs.writeFileSync(tempPath, Buffer.from(buffer));

        // Verify file size
        const stats = fs.statSync(tempPath);
        if (stats.size === 0) {
            console.error("TRANSCRIPTION: Temp file is empty after write");
            return { error: "Failed to save audio file." };
        }

        console.log(`TRANSCRIPTION: Calling ${finalProvider} (${finalModel})...`);
        let transcription;

        if (finalProvider === 'groq') {
            const groqClient = new Groq({ apiKey: finalApiKey });
            transcription = await groqClient.audio.transcriptions.create({
                file: fs.createReadStream(tempPath),
                model: finalModel,
                temperature: 0,
                response_format: "verbose_json",
            });
        } else if (finalProvider === 'openai') {
            const openaiClient = new OpenAI({ apiKey: finalApiKey });
            transcription = await openaiClient.audio.transcriptions.create({
                file: fs.createReadStream(tempPath),
                model: finalModel,
            });
        } else {
            fs.unlinkSync(tempPath);
            return { error: `Unsupported STT provider: ${finalProvider}` };
        }

        fs.unlinkSync(tempPath);
        console.log("TRANSCRIPTION: Success! Text length:", transcription.text.length);
        return { text: transcription.text };
    } catch (error) {
        console.error("Transcription error:", error);
        return { error: error.message };
    }
});

ipcMain.handle('CHAT_WITH_BOT', async (event, { history, newMessage, apiKey, context, githubUrl, githubToken, model, provider: passedProvider }) => {
    console.log("CHAT_WITH_BOT received system info:", {
        hasApiKey: !!apiKey,
        hasContext: !!context,
        githubUrl,
        hasGithubToken: !!githubToken,
        model: model || "gpt-3.5-turbo",
        passedProvider
    });

    const chatModel = model || "gpt-3.5-turbo";
    
    // Determine provider
    let provider = passedProvider;
    if (!provider) {
        // Fallback to inference if provider not passed
        if (chatModel.startsWith("groq:") || chatModel.toLowerCase().includes("moonshot") || chatModel.toLowerCase().includes("kimi")) {
            provider = "groq";
        } else if (chatModel.includes("/") && (chatModel.includes("qwen") || chatModel.includes("devstral") || chatModel.includes("mistral") || chatModel.includes("meta/"))) {
            provider = "nvidia";
        } else if (chatModel.toLowerCase().includes("gemini")) {
            provider = "gemini";
        } else if (chatModel.toLowerCase().includes("claude")) {
            provider = "claude";
        } else {
            provider = "openai";
        }
    }

    console.log(`Determined provider: ${provider} for model: ${chatModel}`);

    // Validate API Key
    let finalApiKey = apiKey;
    if (provider === "groq") {
        finalApiKey = (apiKey && apiKey !== 'null' && apiKey !== 'undefined' && apiKey.trim() !== '') ? apiKey.trim() : GROQ_API_KEY;
        if (!finalApiKey) {
            return { role: "assistant", content: "Missing Groq API Key. Please set your Groq API key in Settings (Choose your operator)." };
        }
    } else if (provider === "nvidia") {
        finalApiKey = getNvidiaApiKey(chatModel);
        if (!finalApiKey) {
            return { role: "assistant", content: `No API key configured for ${chatModel} in .env file. Please check NVIDIA_QWEN_API_KEY or NVIDIA_DEVSTRAL_API_KEY.` };
        }
    } else {
        if (!finalApiKey || finalApiKey === 'null' || finalApiKey === 'undefined' || finalApiKey.trim() === '' || finalApiKey === 'nvidia-auto') {
            return { role: "assistant", content: "Missing API Key. Please set your API key in Settings (Choose your operator)." };
        }
    }

    try {
        let chat;
        let config = {};

        if (provider === "groq") {
            const groqModel = chatModel.replace("groq:", "");
            chat = new ChatOpenAI({
                model: groqModel,
                temperature: 0.7,
                maxTokens: 1024,
                apiKey: finalApiKey,
                configuration: {
                    baseURL: "https://api.groq.com/openai/v1",
                },
            });
        } else if (provider === "nvidia") {
            chat = new ChatOpenAI({
                model: chatModel,
                temperature: 0.7,
                maxTokens: 1024,
                apiKey: finalApiKey,
                maxRetries: 1,
                timeout: 30000,
                configuration: {
                    baseURL: "https://integrate.api.nvidia.com/v1/",
                },
            });
        } else if (provider === "gemini") {
             // Google Gemini OpenAI Compatibility Layer
             chat = new ChatOpenAI({
                model: chatModel,
                temperature: 0.7,
                apiKey: finalApiKey,
                configuration: {
                    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai",
                },
            });
        } else if (provider === "claude") {
            // Anthropic via OpenRouter or similar proxy usually used with OpenAI SDK
            // If they are using a custom endpoint, they might need a way to set it.
            // For now, let's assume standard behavior or fallback to OpenAI if no baseURL given.
            chat = new ChatOpenAI({
                model: chatModel,
                temperature: 0.7,
                apiKey: finalApiKey,
                // Add OpenRouter as a common fallback for Claude via OpenAI SDK
                configuration: {
                    baseURL: "https://openrouter.ai/api/v1",
                },
            });
        } else {
            // Standard OpenAI
            chat = new ChatOpenAI({
                apiKey: finalApiKey,
                model: chatModel,
                temperature: 0.7,
            });
        }

        console.log(`[CHAT] Initialized chat for provider: ${provider}, model: ${chatModel}`);
        if (provider === "nvidia") {
             console.log(`[NVIDIA] Using key: ${finalApiKey.substring(0, 10)}... and baseURL: https://integrate.api.nvidia.com/v1`);
        }


        // Helper function to get GitHub API headers
        const getGithubHeaders = () => {
            const headers = { 'User-Agent': 'Electron-App-NGC' };
            if (githubToken) {
                headers['Authorization'] = `token ${githubToken}`;
            }
            return headers;
        };

        // GitHub Tools using proper tool format
        const listGithubFiles = tool(async (input) => {
            console.log("list_github_files called with:", input);
            const match = input.match(/github\.com\/([^/]+)\/([^/]+)/) || input.match(/^([^/]+)\/([^/]+)$/);
            if (!match) return "Invalid format. Use 'https://github.com/owner/repo' or 'owner/repo'.";
            const owner = match[1];
            const repo = match[2].replace(/\.git$/, "");
            console.log(`Parsed owner: ${owner}, repo: ${repo}`);

            async function fetchDirectoryContents(path = "") {
                try {
                    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents${path ? '/' + path : ''}`;
                    console.log(`Fetching: ${apiUrl}`);
                    const res = await fetch(apiUrl, {
                        headers: getGithubHeaders()
                    });
                    console.log(`Response status: ${res.status}`);
                    if (!res.ok) {
                        const errorText = await res.text();
                        console.error(`API Error: ${res.status} - ${errorText}`);
                        return [];
                    }
                    const data = await res.json();
                    if (!Array.isArray(data)) {
                        console.error("Invalid response format:", data);
                        return [];
                    }
                    
                    let allFiles = [];
                    for (const item of data) {
                        if (item.type === 'file') {
                            allFiles.push(item.path);
                        } else if (item.type === 'dir') {
                            const subFiles = await fetchDirectoryContents(item.path);
                            allFiles = allFiles.concat(subFiles);
                        }
                    }
                    return allFiles;
                } catch (e) {
                    console.error("Fetch error:", e.message);
                    return [];
                }
            }

            try {
                const allFiles = await fetchDirectoryContents();
                console.log(`Found ${allFiles.length} files`);
                if (allFiles.length === 0) return `Error: Cannot access repo or repo is empty. It might be private or non-existent.`;
                return allFiles.join("\n");
            } catch (e) {
                console.error("Tool error:", e.message);
                return `Error: ${e.message}`;
            }
        }, {
            name: "list_github_files",
            description: "List ALL files in a GitHub repository recursively. Input should be a GitHub URL or 'owner/repo' format. Returns a complete list of all files including those in subdirectories."
        });

        const readGithubFile = tool(async (input) => {
            console.log("read_github_file called with:", input);
            try {
                let url, filePath;
                
                // Try to parse as JSON first
                try {
                    const parsed = JSON.parse(input);
                    url = parsed.url;
                    filePath = parsed.path;
                } catch (e) {
                    // If not valid JSON, assume it's just the file path
                    // The agent should know the githubUrl from context
                    return "Error: Please provide input as JSON with 'url' and 'path' fields like: {\"url\": \"https://github.com/owner/repo\", \"path\": \"path/to/file.ts\"}";
                }
                
                if (!url || !filePath) {
                    return "Error: Both 'url' and 'path' are required in the JSON input.";
                }
                
                const match = url.match(/github\.com\/([^/]+)\/([^/]+)/) || url.match(/^([^/]+)\/([^/]+)$/);
                if (!match) return "Invalid URL format.";
                const owner = match[1];
                const repo = match[2].replace(/\.git$/, "");

                console.log(`Reading file: ${filePath} from ${owner}/${repo}`);
                const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`, {
                    headers: getGithubHeaders()
                });
                
                if (!res.ok) {
                    const errorText = await res.text();
                    console.error(`Failed to read file: ${res.status} - ${errorText}`);
                    return `Error: Could not read file ${filePath} (Status ${res.status}). The file may not exist.`;
                }
                
                const data = await res.json();
                if (data.encoding === 'base64') {
                    const content = Buffer.from(data.content, 'base64').toString('utf-8');
                    console.log(`Successfully read file: ${filePath} (${content.length} chars)`);
                    return content;
                }
                return "Error: File content is not text-based or could not be decoded.";
            } catch (e) {
                console.error("read_github_file error:", e.message);
                return `Error: ${e.message}. Ensure input is valid JSON like { \"url\": \"...\", \"path\": \"...\" }`;
            }
        }, {
            name: "read_github_file",
            description: 'Read the content of a specific file from a GitHub repository. Input MUST be a JSON object with exactly these fields: { "url": "https://github.com/owner/repo", "path": "path/to/file.ts" }. The path should be the full file path within the repo, like "app/api/execute/route.ts".'
        });

        const getRepoStructure = tool(async (input) => {
            console.log("get_repo_structure called with:", input);
            const match = input.match(/github\.com\/([^/]+)\/([^/]+)/) || input.match(/^([^/]+)\/([^/]+)$/);
            if (!match) return "Invalid format. Use 'https://github.com/owner/repo' or 'owner/repo'.";
            const owner = match[1];
            const repo = match[2].replace(/\.git$/, "");

            async function fetchDirectoryStructure(path = "", depth = 0, maxDepth = 2) {
                if (depth > maxDepth) return [];
                try {
                    const url = `https://api.github.com/repos/${owner}/${repo}/contents${path ? '/' + path : ''}`;
                    const res = await fetch(url, {
                        headers: getGithubHeaders()
                    });
                    if (!res.ok) return [];
                    const data = await res.json();
                            
                    let structure = [];
                    for (const item of data) {
                        if (item.type === 'dir') {
                            structure.push({ type: 'dir', path: item.path, name: item.name });
                            if (depth < maxDepth) {
                                const subStructure = await fetchDirectoryStructure(item.path, depth + 1, maxDepth);
                                structure = structure.concat(subStructure);
                            }
                        } else if (item.type === 'file') {
                            const importantFiles = ['readme', 'package.json', 'tsconfig', 'dockerfile', 'makefile', 'requirements.txt', 'cargo.toml', 'pom.xml', 'build.gradle', 'go.mod', 'composer.json', '.gitignore', 'license', 'changelog', 'contributing'];
                            const isImportant = importantFiles.some(ext => item.name.toLowerCase().includes(ext));
                            if (isImportant || depth === 0) {
                                structure.push({ type: 'file', path: item.path, name: item.name, size: item.size });
                            }
                        }
                    }
                    return structure;
                } catch (e) {
                    return [];
                }
            }

            try {
                const structure = await fetchDirectoryStructure();
                if (structure.length === 0) return `Error: Cannot access repo or repo is empty.`;
                        
                let output = `Repository Structure for ${owner}/${repo}:\n\n`;
                output += "Directories:\n";
                const dirs = structure.filter(s => s.type === 'dir');
                dirs.forEach(d => {
                    const indent = '  '.repeat(d.path.split('/').length - 1);
                    output += `${indent}📁 ${d.name}/\n`;
                });
                        
                output += "\nKey Files:\n";
                const files = structure.filter(s => s.type === 'file');
                files.forEach(f => {
                    const indent = '  '.repeat(f.path.split('/').length - 1);
                    output += `${indent}📄 ${f.name}${f.size ? ` (${Math.round(f.size/1024)}KB)` : ''}\n`;
                });
                        
                return output;
            } catch (e) {
                return `Error: ${e.message}`;
            }
        }, {
            name: "get_repo_structure",
            description: "Get the complete directory structure and key files of a GitHub repository to understand its architecture. Input should be a GitHub URL or 'owner/repo'. Returns root directories, config files, and main source directories."
        });

        const getFileTree = tool(async (input) => {
            console.log("get_file_tree called with:", input);
            const match = input.match(/github\.com\/([^/]+)\/([^/]+)/) || input.match(/^([^/]+)\/([^/]+)$/);
            if (!match) return "Invalid format. Use 'https://github.com/owner/repo' or 'owner/repo'.";
            const owner = match[1];
            const repo = match[2].replace(/\.git$/, "");

            async function fetchAllFiles(path = "") {
                try {
                    const url = `https://api.github.com/repos/${owner}/${repo}/contents${path ? '/' + path : ''}`;
                    const res = await fetch(url, {
                        headers: getGithubHeaders()
                    });
                    if (!res.ok) return [];
                    const data = await res.json();
                            
                    let allFiles = [];
                    for (const item of data) {
                        if (item.type === 'file') {
                            allFiles.push({ path: item.path, name: item.name, type: item.name.split('.').pop() || 'no-ext' });
                        } else if (item.type === 'dir') {
                            const subFiles = await fetchAllFiles(item.path);
                            allFiles = allFiles.concat(subFiles);
                        }
                    }
                    return allFiles;
                } catch (e) {
                    return [];
                }
            }

            try {
                const files = await fetchAllFiles();
                if (files.length === 0) return `Error: Cannot access repo or repo is empty.`;
                        
                const byExtension = {};
                files.forEach(f => {
                    const ext = f.type;
                    if (!byExtension[ext]) byExtension[ext] = [];
                    byExtension[ext].push(f.path);
                });
                        
                let output = `Complete File Tree for ${owner}/${repo}:\n`;
                output += `Total Files: ${files.length}\n\n`;
                        
                const sortedExts = Object.keys(byExtension).sort((a, b) => byExtension[b].length - byExtension[a].length);
                        
                sortedExts.forEach(ext => {
                    output += `\n.${ext} files (${byExtension[ext].length}):\n`;
                    byExtension[ext].slice(0, 20).forEach(path => {
                        output += `  ${path}\n`;
                    });
                    if (byExtension[ext].length > 20) {
                        output += `  ... and ${byExtension[ext].length - 20} more\n`;
                    }
                });
                        
                return output;
            } catch (e) {
                return `Error: ${e.message}`;
            }
        }, {
            name: "get_file_tree",
            description: "Get a flat list of ALL files in the repository with their full paths. This is useful for finding specific file types or understanding the complete codebase. Input should be a GitHub URL or 'owner/repo'."
        });

        const githubTools = [listGithubFiles, readGithubFile, getRepoStructure, getFileTree];

        // Build conversation history
        const chatHistory = history.map((msg) => 
            msg.role === "user" ? new HumanMessage(msg.content) : new AIMessage(msg.content)
        );

        let response;

        if (githubUrl) {
            // Use agent with tools when GitHub URL is provided
            console.log("Using agent with GitHub tools for URL:", githubUrl);
            const modelWithTools = chat.bindTools(githubTools);
            
            const agent = await createReactAgent({
                llm: modelWithTools,
                tools: githubTools,
                messageModifier: new SystemMessage(`${SYSTEM_LIMIT}${context ? `

Additional Context:
${context}` : ""}

ACTIVE GITHUB REPOSITORY: ${githubUrl}
${githubToken ? "GitHub authentication is enabled (higher rate limits)." : "No GitHub token - limited to 60 requests/hour."}

YOU MUST USE TOOLS TO EXPLORE THIS REPOSITORY. DO NOT GUESS OR SAY YOU CANNOT ACCESS IT.

MANDATORY WORKFLOW FOR ANY GITHUB QUESTION:
1. FIRST - Always call 'get_repo_structure' with "${githubUrl}" to get the directory layout
2. SECOND - Call 'get_file_tree' with "${githubUrl}" to see all files grouped by type
3. THIRD - Read key files using 'read_github_file' to understand the project

IMPORTANT: When using 'read_github_file', you MUST provide the input as a JSON object with BOTH fields:
{ "url": "${githubUrl}", "path": "path/to/file.ts" }

For example, to read app/api/execute/route.ts:
{ "url": "${githubUrl}", "path": "app/api/execute/route.ts" }

COMMON FILE PATTERNS TO LOOK FOR:
- Database/Schema: schema.prisma, *.sql, migrations/, models/, entities/, schemas/, db/
- Auth: auth*, login*, passport*, jwt*, session*, middleware/auth*
- API Routes: routes/, api/, controllers/, endpoints/, handlers/
- Config: package.json, tsconfig.json, .env*, config/, settings*
- Frontend: src/, pages/, components/, views/, templates/
- Backend: server.js, app.js, main.py, index.ts, api/

FILE SEARCH RULES (ONLY for GitHub context, NOT for text context):

MANDATORY FILE SEARCH PROTOCOL - YOU MUST FOLLOW THIS EXACTLY:

STEP 1 - ALWAYS CALL get_file_tree FIRST:
For ANY question about file contents, code, or specific files, you MUST:
   1. FIRST call 'get_file_tree' with "${githubUrl}" to get ALL files
   2. WAIT for the result to see the complete file listing
   3. Search through the list to find the file(s) you need
   4. ONLY THEN call 'read_github_file' with the exact path found

STEP 2 - NEVER GUESS FILE PATHS:
   - NEVER call 'read_github_file' with just a filename like "langchain.ts"
   - ALWAYS get the full path from 'get_file_tree' result first
   - Example: If user asks about "langchain.ts", you MUST:
     a. Call get_file_tree first
     b. Find "lib/langchain.ts" or "src/langchain.ts" in the results
     c. THEN call read_github_file with the full path

STEP 3 - FOR DATABASE SCHEMA QUESTIONS:
   1. Call 'get_file_tree' first to see ALL files
   2. Look for models/, schemas/, db/, *.prisma, *.sql, *.model.* files
   3. Read the relevant database files you find

STEP 4 - EXPLANATION/CODE REVIEW REQUESTS:
When user asks to "explain", "review", or "show code" from a file:
   1. FIRST call 'get_file_tree' to locate the file
   2. Find the exact path in the results
   3. THEN call 'read_github_file' with the full path
   4. Explain the code line by line after reading

EXAMPLE WORKFLOW for "explain langchain.ts":
1. Call get_file_tree with "${githubUrl}"
2. Look through results, find "lib/langchain.ts"
3. Call read_github_file with {"url": "${githubUrl}", "path": "lib/langchain.ts"}
4. Explain the code

WHEN USER ASKS ABOUT:
- "explain file X" → get_file_tree FIRST, find X, then read_github_file, then explain
- "what's in file X" → get_file_tree FIRST, find X, then read_github_file
- "code of X" → get_file_tree FIRST, find X, then read_github_file
- "line by line X" → get_file_tree FIRST, find X, then read_github_file, then explain
- "database schema" → get_file_tree FIRST, find schema files, then read them
- "find file X" → get_file_tree FIRST, search results, report location
- "system design", "architecture diagram", "flow diagram" → Analyze ENTIRE codebase:
   1. Call get_repo_structure to understand directory layout
   2. Call get_file_tree to see ALL files in repo
   3. Read key files: README, package.json, main entry points
   4. Read important source files from each directory
   5. Analyze API routes, components, models, configs
   6. Generate comprehensive diagram showing complete architecture
- ANY file question → get_file_tree FIRST, then read_github_file with FULL PATH

CRITICAL: You MUST call get_file_tree BEFORE read_github_file. NEVER skip this step.

NEVER say "I cannot access" or "provide the filename". ALWAYS explore first using tools.`)
            });

            console.log("Invoking agent with message:", newMessage);
            try {
                const result = await agent.invoke({
                    messages: [...chatHistory, new HumanMessage(newMessage)]
                }, { recursionLimit: 50 });
                const lastMessage = result.messages[result.messages.length - 1];
                console.log("Agent response:", lastMessage.content);
                response = { role: "assistant", content: lastMessage.content };
            } catch (agentError) {
                console.error("Agent execution error:", agentError);
                response = { role: "assistant", content: "I encountered an error while accessing the repository. Please check the GitHub URL and try again." };
            }
        } else {
            // Simple chat without tools when no GitHub URL
            console.log("Using simple chat without GitHub tools");
            const messages = [
                new SystemMessage(`${SYSTEM_LIMIT}${context ? `

Additional Context:
${context}` : ""}`),
                ...chatHistory,
                new HumanMessage(newMessage)
            ];
            
            try {
                const result = await chat.invoke(messages);
                response = { role: "assistant", content: result.content };
            } catch (chatError) {
                console.error("Chat error:", chatError);
                response = { role: "assistant", content: "I encountered an error. Please try again." };
            }
        }

        return response;
    } catch (error) {
        console.error("Main-process Chatbot error:", error);
        return { role: "assistant", content: "Error: " + error.message };
    }
});

ipcMain.handle('GET_SOURCES', async () => {
    const sources = await desktopCapturer.getSources({ types: ['window', 'screen'], thumbnailSize: { width: 150, height: 150 } })
    return sources.map(source => ({
        id: source.id,
        name: source.name,
        thumbnail: source.thumbnail.toDataURL()
    }))
})

// Screenshot capture handler - silently captures screen without detection
ipcMain.handle('CAPTURE_SCREENSHOT', async (event, { sourceId, saveToFile = false }) => {
    try {
        // Get all available sources (screens and windows)
        const sources = await desktopCapturer.getSources({
            types: ['window', 'screen'],
            thumbnailSize: { width: 1920, height: 1080 } // High quality thumbnail
        })

        // If no sourceId provided, use primary screen
        let targetSource = sources.find(source => source.id === sourceId)
        if (!targetSource) {
            // Default to first screen source
            targetSource = sources.find(source => source.id.startsWith('screen:'))
        }

        if (!targetSource) {
            return { error: 'No screen source available' }
        }

        // Get the screenshot as base64
        const screenshot = targetSource.thumbnail.toDataURL()

        // Optionally save to file
        if (saveToFile) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
            const filename = `screenshot_${timestamp}.png`
            const savePath = path.join(app.getPath('pictures'), 'Screenshots', filename)

            // Create directory if it doesn't exist
            const dir = path.dirname(savePath)
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true })
            }

            // Convert base64 to buffer and save
            const base64Data = screenshot.replace(/^data:image\/png;base64,/, '')
            fs.writeFileSync(savePath, base64Data, 'base64')

            return {
                success: true,
                screenshot: screenshot,
                savedPath: savePath,
                timestamp: timestamp
            }
        }

        return {
            success: true,
            screenshot: screenshot,
            timestamp: new Date().toISOString()
        }
    } catch (error) {
        console.error('Screenshot capture error:', error)
        return { error: error.message }
    }
})

// Capture screenshot of specific window area (app window bounds)
ipcMain.handle('CAPTURE_WINDOW_AREA', async (event) => {
    try {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (!win) {
            return { error: 'Window not found' };
        }

        // Get window bounds (position and size)
        const bounds = win.getBounds();
        console.log('Window bounds:', bounds);

        // Get screen info for DPI scaling
        const { screen } = require('electron');
        const display = screen.getDisplayNearestPoint({ x: bounds.x, y: bounds.y });
        const scaleFactor = display.scaleFactor;
        console.log('Scale factor:', scaleFactor);

        // Capture the entire screen at native resolution
        const sources = await desktopCapturer.getSources({
            types: ['screen'],
            thumbnailSize: {
                width: Math.floor(display.bounds.width * scaleFactor),
                height: Math.floor(display.bounds.height * scaleFactor)
            }
        });

        const primaryScreen = sources.find(source => source.id.startsWith('screen:'));
        if (!primaryScreen) {
            return { error: 'No screen source available' };
        }

        // Get the screenshot as NativeImage
        const screenshot = primaryScreen.thumbnail;
        const screenshotSize = screenshot.getSize();
        console.log('Screenshot size:', screenshotSize);

        // Calculate scaled crop area
        const cropX = Math.floor(bounds.x * scaleFactor);
        const cropY = Math.floor(bounds.y * scaleFactor);
        const cropWidth = Math.floor(bounds.width * scaleFactor);
        const cropHeight = Math.floor(bounds.height * scaleFactor);

        console.log('Crop area:', { x: cropX, y: cropY, width: cropWidth, height: cropHeight });

        // Crop to window bounds
        const croppedImage = screenshot.crop({
            x: cropX,
            y: cropY,
            width: cropWidth,
            height: cropHeight
        });

        // Resize back to original window size for consistency
        const resizedImage = croppedImage.resize({
            width: bounds.width,
            height: bounds.height
        });

        // Convert to base64
        const croppedScreenshot = resizedImage.toDataURL();

        return {
            success: true,
            screenshot: croppedScreenshot,
            bounds: bounds,
            timestamp: new Date().toISOString()
        };

    } catch (error) {
        console.error('Window area capture error:', error);
        return { error: error.message };
    }
})

// Get list of all available screens/windows for screenshot
ipcMain.handle('GET_SCREENSHOT_SOURCES', async () => {
    try {
        const sources = await desktopCapturer.getSources({
            types: ['window', 'screen'],
            thumbnailSize: { width: 300, height: 200 }
        })

        return sources.map(source => ({
            id: source.id,
            name: source.name,
            type: source.id.startsWith('screen:') ? 'screen' : 'window',
            thumbnail: source.thumbnail.toDataURL()
        }))
    } catch (error) {
        console.error('Get screenshot sources error:', error)
        return { error: error.message }
    }
})

// Extract text from image using Tesseract.js OCR
ipcMain.handle('EXTRACT_TEXT_FROM_IMAGE', async (event, { imageBase64 }) => {
    console.log("EXTRACT_TEXT_FROM_IMAGE: Starting OCR with Tesseract.js...");

    try {
        const result = await Tesseract.recognize(imageBase64, 'eng', {
            logger: m => console.log("Tesseract:", m)
        });

        const extractedText = result.data.text.trim();
        console.log("EXTRACT_TEXT_FROM_IMAGE: Success! Extracted text length:", extractedText.length);

        if (!extractedText) {
            return { text: "No text detected in the screenshot." };
        }

        return { text: extractedText };
    } catch (error) {
        console.error("Text extraction error:", error);
        return { error: error.message };
    }
});

function createWindow() {
    const win = new BrowserWindow({
        width: 400,
        height: 600,
        alwaysOnTop: true,
        transparent: true,
        frame: false,
        resizable: true,
        minWidth: 1,
        minHeight: 1,
        autoHideMenuBar: true,
        skipTaskbar: true,
        icon: path.join(__dirname, 'icon.ico'),
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        },
        focusable: false // Prevents window from stealing focus on click
    })
    win.setMenu(null)

    // IPC to toggle focusability (needed for typing)
    ipcMain.handle('SET_FOCUSABLE', (event, focusable) => {
        if (win) {
            console.log(`Setting focusable: ${focusable}`);
            win.setFocusable(focusable);

            // CRITICAL: Always keep window hidden from taskbar, even when focusable
            win.setSkipTaskbar(true);

            if (focusable) {
                win.focus(); // focus if enabling
                // Re-enforce skipTaskbar after focusing (Windows sometimes shows it)
                setTimeout(() => {
                    win.setSkipTaskbar(true);
                }, 50);
            }
        }
    });

    // Focus Mode: Just a state indicator, doesn't affect window behavior
    // All button clicks remain enabled, only text inputs are disabled in frontend
    ipcMain.handle('SET_FOCUS_MODE', (event, enabled) => {
        if (win) {
            console.log(`Setting focus mode: ${enabled}`);
            // No window-level changes needed
            // Frontend will handle disabling inputs
        }
    });

    ipcMain.handle('SET_IGNORE_MOUSE_EVENTS', (event, ignore, options) => {
        if (win) {
            const forward = options?.forward || false;
            console.log(`Setting ignore mouse events: ${ignore}, forward: ${forward}`);
            win.setIgnoreMouseEvents(ignore, { forward });
        }
    });

    ipcMain.handle('QUIT_APP', () => {
        console.log('Quit app requested');
        app.quit();
    });

    // Set window to be visible on all workspaces and always on top with screen-saver level
    // This ensures the window stays above even fullscreen applications
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    win.setAlwaysOnTop(true, 'screen-saver')

    // Explicitly set skipTaskbar to ensure it works
    win.setSkipTaskbar(true)

    win.once("ready-to-show", () => {
        const handle = win.getNativeWindowHandle();
        const result = affinity.setAffinity(handle);
        console.log("Affinity set:", result);
    })

    // Global Shortcuts for Resize and Move (Works even without focus)
    // RESIZE: Ctrl + Alt + Arrow
    globalShortcut.register('CommandOrControl+Alt+Right', () => {
        if (!win) return;
        const { width, height, x, y } = win.getBounds();
        win.setBounds({ x, y, width: width + 10, height });
    });
    globalShortcut.register('CommandOrControl+Alt+Left', () => {
        if (!win) return;
        const { width, height, x, y } = win.getBounds();
        win.setBounds({ x, y, width: Math.max(50, width - 10), height });
    });
    globalShortcut.register('CommandOrControl+Alt+Down', () => {
        if (!win) return;
        const { width, height, x, y } = win.getBounds();
        win.setBounds({ x, y, width, height: height + 10 });
    });
    globalShortcut.register('CommandOrControl+Alt+Up', () => {
        if (!win) return;
        const { width, height, x, y } = win.getBounds();
        win.setBounds({ x, y, width, height: Math.max(50, height - 10) });
    });

    // MOVE: Ctrl + Shift + Alt + Arrow (Shift added to prevent conflict with text navigation)
    globalShortcut.register('CommandOrControl+Shift+Alt+Right', () => {
        if (!win) return;
        const { width, height, x, y } = win.getBounds();
        win.setBounds({ x: x + 10, y, width, height });
    });
    globalShortcut.register('CommandOrControl+Shift+Alt+Left', () => {
        if (!win) return;
        const { width, height, x, y } = win.getBounds();
        win.setBounds({ x: x - 10, y, width, height });
    });
    globalShortcut.register('CommandOrControl+Shift+Alt+Down', () => {
        if (!win) return;
        const { width, height, x, y } = win.getBounds();
        win.setBounds({ x, y: y + 10, width, height });
    });
    globalShortcut.register('CommandOrControl+Shift+Alt+Up', () => {
        if (!win) return;
        const { width, height, x, y } = win.getBounds();
        win.setBounds({ x, y: y - 10, width, height });
    });

    // SCREENSHOT CAPTURE: Ctrl + Shift + S (Silent capture without focus change)
    globalShortcut.register('CommandOrControl+Shift+S', () => {
        if (!win) return;
        console.log("📸 Global screenshot shortcut triggered");
        // Send event to renderer to trigger screenshot
        win.webContents.send('global-screenshot-trigger');
    });

    // Automatically make window unfocusable when it loses focus (e.g. user clicks another app)
    win.on('blur', () => {
        console.log("Window lost focus, setting focusable: false");
        win.setFocusable(false);
    });

    // Ensure window never appears in taskbar, even after state changes
    win.on('show', () => {
        win.setSkipTaskbar(true);
    });

    // Periodic enforcement to prevent taskbar appearance (every 500ms)
    // This ensures the window NEVER shows in taskbar, even when focused
    const taskbarEnforcer = setInterval(() => {
        if (win && !win.isDestroyed()) {
            win.setSkipTaskbar(true);
        } else {
            clearInterval(taskbarEnforcer);
        }
    }, 500);

    // Clean up when window closes
    win.on('closed', () => {
        globalShortcut.unregisterAll();
        clearInterval(taskbarEnforcer);
    });

    if (app.isPackaged) {
        win.loadFile(path.join(__dirname, 'next-out', 'index.html'))
    } else {
        win.loadURL('http://localhost:3000')
    }

    ipcMain.on('resize-window', (event, width, height) => {
        const browserWindow = BrowserWindow.fromWebContents(event.sender)
        if (browserWindow) {
            browserWindow.setSize(Math.round(width), Math.round(height))
        }
    })

    // Setup auto-updater
    setupAutoUpdater(win);

    // GitHub OAuth handlers
    setupGitHubOAuthHandlers()
}

// Auto-updater setup
function setupAutoUpdater(mainWindow) {
    autoUpdater.checkForUpdatesAndNotify();

    autoUpdater.on('checking-for-update', () => {
        console.log('Checking for update...');
    });

    autoUpdater.on('update-available', (info) => {
        console.log('Update available:', info);
        mainWindow.webContents.send('update-available', info);
    });

    autoUpdater.on('update-not-available', (info) => {
        console.log('Update not available:', info);
    });

    autoUpdater.on('error', (err) => {
        console.error('Update error:', err);
    });

    autoUpdater.on('download-progress', (progressObj) => {
        console.log(`Download progress: ${progressObj.percent}%`);
    });

    autoUpdater.on('update-downloaded', (info) => {
        console.log('Update downloaded:', info);
        // Automatically install on quit
        // autoUpdater.quitAndInstall(); 
    });
}

// GitHub OAuth Setup
function setupGitHubOAuthHandlers() {
    // Start GitHub OAuth flow
    ipcMain.handle('GITHUB_LOGIN', async () => {
        return new Promise((resolve, reject) => {
            const PORT = 4567
            const REDIRECT_URI = `http://localhost:${PORT}/callback`
            
            // Create temporary server to handle OAuth callback
            const server = http.createServer(async (req, res) => {
                const parsedUrl = url.parse(req.url, true)
                
                if (parsedUrl.pathname === '/callback') {
                    const code = parsedUrl.query.code
                    
                    if (code) {
                        // Exchange code for access token
                        try {
                            const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
                                method: 'POST',
                                headers: {
                                    'Accept': 'application/json',
                                    'Content-Type': 'application/json'
                                },
                                body: JSON.stringify({
                                    client_id: GITHUB_CLIENT_ID,
                                    client_secret: GITHUB_CLIENT_SECRET,
                                    code: code,
                                    redirect_uri: REDIRECT_URI
                                })
                            })
                            
                            const tokenData = await tokenResponse.json()
                            
                            if (tokenData.access_token) {
                                githubAccessToken = tokenData.access_token
                                res.writeHead(200, { 'Content-Type': 'text/html' })
                                res.end(`
                                    <html>
                                    <body style="font-family: Arial; text-align: center; padding: 50px;">
                                        <h1 style="color: #238636;">✓ GitHub Login Successful!</h1>
                                        <p>You can close this window and return to the NGC App.</p>
                                    </body>
                                    </html>
                                `)
                                server.close()
                                resolve({ success: true, token: githubAccessToken })
                            } else {
                                res.writeHead(400, { 'Content-Type': 'text/html' })
                                res.end(`
                                    <html>
                                    <body style="font-family: Arial; text-align: center; padding: 50px;">
                                        <h1 style="color: #cf222e;">✗ Login Failed</h1>
                                        <p>Could not get access token. Please try again.</p>
                                    </body>
                                    </html>
                                `)
                                server.close()
                                reject(new Error('Failed to get access token'))
                            }
                        } catch (error) {
                            res.writeHead(500, { 'Content-Type': 'text/html' })
                            res.end(`
                                <html>
                                <body style="font-family: Arial; text-align: center; padding: 50px;">
                                    <h1 style="color: #cf222e;">✗ Error</h1>
                                    <p>${error.message}</p>
                                </body>
                                </html>
                            `)
                            server.close()
                            reject(error)
                        }
                    } else {
                        res.writeHead(400, { 'Content-Type': 'text/html' })
                        res.end(`
                            <html>
                            <body style="font-family: Arial; text-align: center; padding: 50px;">
                                <h1 style="color: #cf222e;">✗ Login Failed</h1>
                                <p>No authorization code received.</p>
                            </body>
                            </html>
                        `)
                        server.close()
                        reject(new Error('No authorization code'))
                    }
                }
            })
            
            server.listen(PORT, () => {
                console.log(`OAuth callback server listening on port ${PORT}`)
                
                // Open GitHub OAuth in browser
                const authUrl = `https://github.com/login/oauth/authorize?client_id=${GITHUB_CLIENT_ID}&scope=repo&redirect_uri=${encodeURIComponent(REDIRECT_URI)}`
                shell.openExternal(authUrl)
            })
            
            // Timeout after 5 minutes
            setTimeout(() => {
                server.close()
                reject(new Error('OAuth timeout'))
            }, 300000)
        })
    })
    
    // Get user's repositories
    ipcMain.handle('GITHUB_GET_REPOS', async () => {
        if (!githubAccessToken) {
            return { success: false, error: 'Not authenticated' }
        }
        
        try {
            const response = await fetch('https://api.github.com/user/repos?sort=updated&per_page=100', {
                headers: {
                    'Authorization': `token ${githubAccessToken}`,
                    'User-Agent': 'Electron-App-NGC'
                }
            })
            
            if (!response.ok) {
                throw new Error(`Failed to fetch repos: ${response.status}`)
            }
            
            const repos = await response.json()
            return { 
                success: true, 
                repos: repos.map(r => ({ 
                    id: r.id,
                    name: r.name,
                    fullName: r.full_name,
                    url: r.html_url,
                    description: r.description,
                    private: r.private
                }))
            }
        } catch (error) {
            return { success: false, error: error.message }
        }
    })
    
    // Check if user is logged in
    ipcMain.handle('GITHUB_CHECK_AUTH', async () => {
        return { 
            isAuthenticated: !!githubAccessToken,
            token: githubAccessToken ? '***' : null
        }
    })
    
    // Logout
    ipcMain.handle('GITHUB_LOGOUT', async () => {
        githubAccessToken = null
        return { success: true }
    })
    
    // Get access token for chat (internal use)
    ipcMain.handle('GITHUB_GET_TOKEN', async () => {
        return githubAccessToken
    })
}

app.whenReady().then(createWindow)
