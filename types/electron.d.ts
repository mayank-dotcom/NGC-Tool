export interface DesktopSource {
  id: string;
  name: string;
  type?: "screen" | "window";
  thumbnail: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ScreenshotResult {
  success?: boolean;
  screenshot?: string;
  savedPath?: string;
  bounds?: { x: number; y: number; width: number; height: number };
  timestamp?: string;
  error?: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  fullName: string;
  url: string;
  description: string | null;
  private: boolean;
}

export interface ElectronAPI {
  resizeWindow: (width: number, height: number) => void;
  startResizing: () => void;
  stopResizing: () => void;
  getSources: () => Promise<DesktopSource[]>;
  chatWithBot: (
    history: ChatMessage[],
    newMessage: string,
    apiKey: string,
    context?: string,
    githubUrl?: string,
    githubToken?: string | null,
    model?: string,
    provider?: string
  ) => Promise<ChatMessage>;
  transcribeAudio: (
    buffer: ArrayBuffer,
    apiKey: string,
    provider?: string,
    model?: string
  ) => Promise<{ text?: string; error?: string }>;
  captureScreenshot: (
    sourceId?: string,
    saveToFile?: boolean
  ) => Promise<ScreenshotResult>;
  getScreenshotSources: () => Promise<DesktopSource[]>;
  extractTextFromImage: (
    imageBase64: string
  ) => Promise<{ text?: string; error?: string }>;
  captureWindowArea: () => Promise<ScreenshotResult>;
  setFocusable: (focusable: boolean) => Promise<void>;
  setFocusMode: (enabled: boolean) => Promise<void>;
  setIgnoreMouseEvents: (
    ignore: boolean,
    options?: { forward?: boolean }
  ) => Promise<void>;
  onGlobalScreenshotTrigger: (callback: () => void) => () => void;
  quitApp: () => Promise<void>;
  githubLogin: () => Promise<{ success: boolean; token?: string }>;
  githubGetRepos: () => Promise<{
    success: boolean;
    repos?: GitHubRepo[];
    error?: string;
  }>;
  githubCheckAuth: () => Promise<{
    isAuthenticated: boolean;
    token: string | null;
  }>;
  githubLogout: () => Promise<{ success: boolean }>;
  githubGetToken: () => Promise<string | null>;
  onUpdateAvailable: (callback: (info: unknown) => void) => void;
}

declare global {
  interface Window {
    electron?: ElectronAPI;
  }
}

export {};
