"use client";

import {
  useState,
  useEffect,
  useRef,
  forwardRef,
  useImperativeHandle,
} from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  Send,
  Bot,
  User,
  Loader2,
  Mic,
  RefreshCw,
  Github,
  Plug,
  Sparkles,
  Check,
  FileText,
  ChevronDown,
  X,
  Heading1,
  Heading2,
  Heading3,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  List,
  ListOrdered,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MermaidDiagram } from "./MermaidDiagram";
import { GitHubRepoSelector } from "./GitHubRepoSelector";
import { useScreenshot } from "@/hooks/useScreenshot";
import type { ChatMessage, DesktopSource } from "@/types/electron";

export interface ChatbotHandle {
  handleScreenshotText: (text: string) => Promise<void>;
  triggerScreenshot: () => Promise<void>;
}

interface ChatbotProps {
  textColor: string;
  focusMode: boolean;
  isActive: boolean;
}

function ContextToolbar({ editor }: { editor: Editor | null }) {
  if (!editor) return null;
  const activeCls = (name: string, attrs?: Record<string, unknown>) =>
    editor.isActive(name, attrs)
      ? "bg-zinc-700 text-white"
      : "text-zinc-400 hover:bg-zinc-700/50 hover:text-white";

  return (
    <div className="flex flex-wrap gap-1 p-2 mb-2 border-b border-zinc-700 bg-transparent shrink-0">
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={`p-1.5 rounded transition-colors ${activeCls("heading", { level: 1 })}`}
      >
        <Heading1 size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={`p-1.5 rounded transition-colors ${activeCls("heading", { level: 2 })}`}
      >
        <Heading2 size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={`p-1.5 rounded transition-colors ${activeCls("heading", { level: 3 })}`}
      >
        <Heading3 size={16} />
      </button>
      <div className="w-px h-6 bg-zinc-700 mx-1 self-center" />
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={`p-1.5 rounded transition-colors ${activeCls("bold")}`}
      >
        <Bold size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={`p-1.5 rounded transition-colors ${activeCls("italic")}`}
      >
        <Italic size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={`p-1.5 rounded transition-colors ${activeCls("underline")}`}
      >
        <UnderlineIcon size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={`p-1.5 rounded transition-colors ${activeCls("strike")}`}
      >
        <Strikethrough size={16} />
      </button>
      <div className="w-px h-6 bg-zinc-700 mx-1 self-center" />
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={`p-1.5 rounded transition-colors ${activeCls("bulletList")}`}
      >
        <List size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={`p-1.5 rounded transition-colors ${activeCls("orderedList")}`}
      >
        <ListOrdered size={16} />
      </button>
    </div>
  );
}

const LOADING_MESSAGES = [
  "Analyzing query...",
  "Processing context...",
  "Generating response...",
  "Finalizing output...",
];

const GROQ_PRESET_MODELS = [
  { id: "llama-3.3-70b-versatile", name: "Llama 3.3 70B" },
  { id: "llama-3.1-8b-instant", name: "Llama 3.1 8B" },
  { id: "mixtral-8x7b-32768", name: "Mixtral 8x7B" },
  { id: "gemma2-9b-it", name: "Gemma 2 9B" },
  { id: "llama-3.2-90b-vision-preview", name: "Llama 3.2 90B Vision" },
];

const STT_PRESET_MODELS: Record<"groq" | "openai", { id: string; name: string }[]> = {
  groq: [
    { id: "whisper-large-v3", name: "Whisper Large v3" },
    { id: "whisper-large-v3-turbo", name: "Whisper Large v3 Turbo" },
    { id: "distil-whisper-large-v3-en", name: "Distil Whisper Large v3 EN" },
  ],
  openai: [
    { id: "whisper-1", name: "Whisper 1" },
    { id: "gpt-4o-transcribe", name: "GPT-4o Transcribe" },
    { id: "gpt-4o-mini-transcribe", name: "GPT-4o Mini Transcribe" },
  ],
};

export const Chatbot = forwardRef<ChatbotHandle, ChatbotProps>(
  ({ textColor, focusMode, isActive }, ref) => {
    const [messages, setMessages] = useState<ChatMessage[]>([
      {
        role: "assistant",
        content: "Hello! I'm your AI assistant. How can I help you today?",
      },
    ]);
    const [input, setInput] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [loadingStep, setLoadingStep] = useState(0);

    const [selectedModel, setSelectedModel] = useState("");
    const [showModelDropdown, setShowModelDropdown] = useState(false);
    const [showOperatorModal, setShowOperatorModal] = useState(false);
    const [showProviderSelect, setShowProviderSelect] = useState(false);

    const [operator, setOperator] = useState("");
    const [apiKeyInput, setApiKeyInput] = useState("");
    const [customModelProvider, setCustomModelProvider] = useState("openai");
    const [customModelName, setCustomModelName] = useState("");
    const [groqModel, setGroqModel] = useState("llama-3.3-70b-versatile");
    const [modalTab, setModalTab] = useState<"chat" | "stt">("chat");
    const [sttProvider, setSttProvider] = useState<"groq" | "openai">("groq");
    const [sttApiKey, setSttApiKey] = useState("");
    const [sttModel, setSttModel] = useState("whisper-large-v3");

    const [contextText, setContextText] = useState("");
    const [githubUrl, setGithubUrl] = useState("");
    const [showContextModal, setShowContextModal] = useState(false);
    const [contextTab, setContextTab] = useState<"text" | "github">("text");

    const [isRecording, setIsRecording] = useState(false);
    const [showSourceModal, setShowSourceModal] = useState(false);
    const [audioSources, setAudioSources] = useState<DesktopSource[]>([]);
    const [savedAudioSource, setSavedAudioSource] = useState<{
      id: string;
      name: string;
    } | null>(null);
    const [activeStream, setActiveStream] = useState<MediaStream | null>(null);
    const [, setIsProcessingScreenshot] = useState(false);

    const chatScrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    useScreenshot();

    const getAvailableModels = () => {
      const models: { id: string; name: string }[] = [
        {
          id: "qwen/qwen2.5-coder-32b-instruct",
          name: "Qwen 2.5 Coder (Stable)",
        },
        {
          id: "qwen/qwen3-coder-480b-a35b-instruct",
          name: "Qwen 3 Coder (Experimental)",
        },
        {
          id: "mistralai/devstral-2-123b-instruct-2512",
          name: "Devstral 2",
        },
      ];

      if (typeof window === "undefined") return models;

      if (localStorage.getItem("openai-api-key")) {
        models.push({ id: "openai:gpt-3.5-turbo", name: "OpenAI" });
      }
      if (localStorage.getItem("gemini-api-key")) {
        models.push({ id: "gemini:gemini-pro", name: "Google Gemini" });
      }
      if (localStorage.getItem("claude-api-key")) {
        models.push({ id: "claude:claude-3-haiku", name: "Claude" });
      }
      if (localStorage.getItem("groq-api-key")) {
        const gm =
          localStorage.getItem("groq-model") || "llama-3.3-70b-versatile";
        models.push({ id: `groq:${gm}`, name: `Groq (${gm})` });
      }
      if (
        localStorage.getItem("custom-model-name") &&
        localStorage.getItem("custom-model-provider")
      ) {
        const cm = localStorage.getItem("custom-model-name")!;
        models.push({
          id: `custom:${cm.toLowerCase().replace(/\s+/g, "-")}`,
          name: cm,
        });
      }

      let customList: { id: string; name: string }[] = [];
      try {
        const raw = localStorage.getItem("custom-models");
        if (raw) customList = JSON.parse(raw);
      } catch (err) {
        console.error("Failed to parse custom models:", err);
        localStorage.removeItem("custom-models");
      }

      return [...models, ...customList];
    };

    useEffect(() => {
      let model = localStorage.getItem("selected-model");
      const savedOp = localStorage.getItem("chat-operator");

      if (model && !model.includes(":") && !model.includes("/")) {
        if (savedOp === "openai" || model === "gpt-3.5-turbo") {
          model = "openai:gpt-3.5-turbo";
        } else if (savedOp === "gemini" || model === "gemini-pro") {
          model = "gemini:gemini-pro";
        } else if (savedOp === "claude" || model === "claude-3-haiku") {
          model = "claude:claude-3-haiku";
        } else if (savedOp === "custom") {
          const cm = localStorage.getItem("custom-model-name");
          if (cm) model = `custom:${cm.toLowerCase().replace(/\s+/g, "-")}`;
        }
        if (model !== localStorage.getItem("selected-model") && model) {
          localStorage.setItem("selected-model", model);
        }
      }

      if (model) setSelectedModel(model);
      if (savedOp) setOperator(savedOp);

      const cmName = localStorage.getItem("custom-model-name");
      const cmProv = localStorage.getItem("custom-model-provider");
      if (cmName) setCustomModelName(cmName);
      if (cmProv) setCustomModelProvider(cmProv);

      const savedGroq = localStorage.getItem("groq-model");
      if (savedGroq) setGroqModel(savedGroq);

      const savedSource = localStorage.getItem("selected-audio-source");
      if (savedSource) {
        setSavedAudioSource(JSON.parse(savedSource));
      }

      const savedSttProv = localStorage.getItem("stt-provider");
      if (savedSttProv === "groq" || savedSttProv === "openai") {
        setSttProvider(savedSttProv);
      }
      const savedSttKey = localStorage.getItem("stt-api-key");
      if (savedSttKey) setSttApiKey(savedSttKey);
      const savedSttModel = localStorage.getItem("stt-model");
      if (savedSttModel) setSttModel(savedSttModel);
    }, []);

    useEffect(() => {
      if (!isLoading) {
        setLoadingStep(0);
        return;
      }
      const interval = setInterval(() => {
        setLoadingStep((prev) => (prev + 1) % LOADING_MESSAGES.length);
      }, 1500);
      return () => clearInterval(interval);
    }, [isLoading]);

    useEffect(() => {
      if (isActive === false) {
        setMessages([
          {
            role: "assistant",
            content: "Hello! I'm your AI assistant. How can I help you today?",
          },
        ]);
        setInput("");
      }
    }, [isActive]);

    const contextEditor = useEditor({
      extensions: [StarterKit, Underline],
      immediatelyRender: false,
      content: "",
      editorProps: {
        attributes: {
          class:
            "prose prose-invert max-w-none focus:outline-none min-h-[300px] text-zinc-100",
        },
      },
      onUpdate: ({ editor: ed }) => {
        const html = ed.getHTML();
        localStorage.setItem("chatbot-context-html", html);
        const txt = ed.getText();
        setContextText(txt);
        localStorage.setItem("chatbot-context", txt);
      },
    });

    useEffect(() => {
      if (chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
    }, [messages]);

    useEffect(() => {
      const savedHtml = localStorage.getItem("chatbot-context-html");
      const savedTxt = localStorage.getItem("chatbot-context");
      if (savedHtml && contextEditor) {
        contextEditor.commands.setContent(savedHtml);
      }
      if (savedTxt) setContextText(savedTxt);

      const savedRepo = localStorage.getItem("chatbot-github-url");
      if (savedRepo) setGithubUrl(savedRepo);
    }, [contextEditor]);

    const handleModelSelect = (id: string) => {
      if (id === "operator") {
        setShowModelDropdown(false);
        setShowOperatorModal(true);
      } else if (
        id.startsWith("openai:") ||
        id.startsWith("gemini:") ||
        id.startsWith("claude:") ||
        id.startsWith("groq:")
      ) {
        const prov = id.split(":")[0];
        localStorage.setItem("chat-operator", prov);
        setOperator(prov);
        setSelectedModel(id);
        localStorage.setItem("selected-model", id);
        setShowModelDropdown(false);
      } else {
        if (id.includes("/")) {
          localStorage.setItem("chat-operator", "nvidia");
          setOperator("nvidia");
        }
        setSelectedModel(id);
        localStorage.setItem("selected-model", id);
        setShowModelDropdown(false);
      }
    };

    const resolveModelAndKey = () => {
      let model = selectedModel || localStorage.getItem("selected-model") || "";
      let provider = "nvidia";
      let apiKey = "";

      if (model.includes(":")) {
        const parts = model.split(":");
        provider = parts[0];
        model = parts[1];
      } else if (model.includes("/")) {
        provider = "nvidia";
      } else if (!model) {
        const savedOp = localStorage.getItem("chat-operator");
        if (
          savedOp === "openai" ||
          savedOp === "gemini" ||
          savedOp === "claude" ||
          savedOp === "groq"
        ) {
          provider = savedOp;
        }
      }

      if (provider === "nvidia") {
        apiKey = "nvidia-auto";
      } else if (provider === "openai") {
        apiKey = localStorage.getItem("openai-api-key") || "";
      } else if (provider === "gemini") {
        apiKey = localStorage.getItem("gemini-api-key") || "";
      } else if (provider === "claude") {
        apiKey = localStorage.getItem("claude-api-key") || "";
      } else if (provider === "groq") {
        apiKey = localStorage.getItem("groq-api-key") || "";
      } else {
        apiKey = localStorage.getItem("openai-api-key") || "";
      }

      return { model, provider, apiKey };
    };

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!input.trim() || isLoading) return;

      const electron = window.electron;
      const userMsg = input.trim();
      setInput("");
      setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
      setIsLoading(true);

      try {
        if (!electron) {
          throw new Error("Electron API not available");
        }
        const { model, provider, apiKey } = resolveModelAndKey();
        const ghToken = electron.githubGetToken
          ? await electron.githubGetToken()
          : null;

        let reply: ChatMessage;
        if (provider === "nvidia") {
          reply = await electron.chatWithBot(
            messages,
            userMsg,
            "nvidia-auto",
            contextText,
            githubUrl,
            ghToken,
            model || "qwen/qwen3-coder-480b-a35b-instruct",
            provider
          );
        } else {
          if (!apiKey) {
            setMessages((prev) => [
              ...prev,
              {
                role: "assistant",
                content:
                  "Please set your API key using the 'Choose your operator' option.",
              },
            ]);
            setIsLoading(false);
            return;
          }
          reply = await electron.chatWithBot(
            messages,
            userMsg,
            apiKey,
            contextText,
            githubUrl,
            ghToken,
            model || "gpt-3.5-turbo",
            provider
          );
        }
        setMessages((prev) => [...prev, reply]);
      } catch (err) {
        console.error("Chat error:", err);
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "Sorry, something went wrong. Please try again.",
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    };

    useImperativeHandle(ref, () => ({
      handleScreenshotText: async () => {},
      triggerScreenshot: async () => {
        console.log("📸 Triggering screenshot flow via ref");
        const electron = window.electron;
        if (!electron) {
          console.error("❌ electronAPI not available");
          alert("This feature is only available in the Electron app.");
          return;
        }

        setIsProcessingScreenshot(true);
        setIsLoading(true);

        try {
          const { model, provider, apiKey } = resolveModelAndKey();
          if (!apiKey) {
            throw new Error(
              "Missing API Key. Please set your OpenAI API key in Settings."
            );
          }

          console.log("Capturing window area screenshot...");
          const shot = await electron.captureWindowArea();
          if (!shot.success || !shot.screenshot) {
            throw new Error(shot.error || "Failed to capture screenshot");
          }

          setMessages((prev) => [
            ...prev,
            { role: "user", content: "📸 Processing screenshot..." },
          ]);

          console.log("Extracting text...");
          const ocr = await electron.extractTextFromImage(shot.screenshot);
          if (ocr.error) throw new Error(ocr.error);

          const extracted = ocr.text || "";
          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = {
              role: "user",
              content: `📸 Screenshot Question:\n\n${extracted}`,
            };
            return copy;
          });

          const ghToken = electron.githubGetToken
            ? await electron.githubGetToken()
            : undefined;
          const reply = await electron.chatWithBot(
            messages,
            extracted,
            apiKey,
            contextText,
            githubUrl,
            ghToken,
            model || "gpt-3.5-turbo",
            provider
          );
          setMessages((prev) => [...prev, reply]);
        } catch (err: unknown) {
          console.error("Screenshot processing failed:", err);
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: `Sorry, I couldn't process the screenshot: ${
                err instanceof Error ? err.message : "Unknown error"
              }`,
            },
          ]);
        } finally {
          setIsProcessingScreenshot(false);
          setIsLoading(false);
        }
      },
    }));

    const startRecordingForSource = async (sourceId: string) => {
      console.log("Starting recording for source:", sourceId);
      setShowSourceModal(false);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            // @ts-expect-error Electron desktop capture constraint
            mandatory: {
              chromeMediaSource: "desktop",
              chromeMediaSourceId: sourceId,
            },
          },
          video: {
            // @ts-expect-error Electron desktop capture constraint
            mandatory: {
              chromeMediaSource: "desktop",
              chromeMediaSourceId: sourceId,
            },
          },
        });

        if (stream.getAudioTracks().length === 0) {
          alert(
            "No audio captured! Note: On Windows, strictly capturing audio from a specific window is often blocked by the OS. Please try selecting 'Entire Screen' instead."
          );
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const audioStream = new MediaStream(stream.getAudioTracks());
        stream.getVideoTracks().forEach((t) => t.stop());
        setActiveStream(audioStream);

        let mimeType = "audio/webm";
        if (MediaRecorder.isTypeSupported("audio/webm; codecs=opus")) {
          mimeType = "audio/webm; codecs=opus";
        }

        const recorder = new MediaRecorder(audioStream, { mimeType });
        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.start();
        setIsRecording(true);
      } catch (err) {
        console.error("Error starting recording:", err);
        alert("Failed to access audio source.");
      }
    };

    const handleMicClick = async () => {
      const electron = window.electron;
      if (!electron) {
        alert("This feature is only available in the Electron app.");
        return;
      }
      const activeSttProvider =
        localStorage.getItem("stt-provider") || sttProvider;
      const activeSttKey = localStorage.getItem("stt-api-key") || sttApiKey;
      const activeSttModel = localStorage.getItem("stt-model") || sttModel;
      if (!activeSttProvider || !activeSttKey.trim() || !activeSttModel.trim()) {
        setModalTab("stt");
        setShowOperatorModal(true);
        return;
      }
      if (savedAudioSource) {
        await startRecordingForSource(savedAudioSource.id);
        return;
      }
      try {
        const sources = await electron.getSources();
        setAudioSources(sources);
        setShowSourceModal(true);
      } catch (err) {
        console.error("Failed to get sources:", err);
      }
    };

    const stopRecording = async () => {
      const electron = window.electron;
      if (mediaRecorderRef.current && isRecording) {
        const recorder = mediaRecorderRef.current;
        recorder.stop();
        setIsRecording(false);

        await new Promise<void>((resolve) => {
          recorder.onstop = () => resolve();
        });

        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (activeStream) {
          activeStream.getTracks().forEach((t) => t.stop());
          setActiveStream(null);
        }

        setIsLoading(true);
        try {
          if (!electron?.transcribeAudio) {
            throw new Error("Transcription is only available in Electron.");
          }
          const activeSttProvider =
            localStorage.getItem("stt-provider") || sttProvider;
          const activeSttKey =
            (localStorage.getItem("stt-api-key") || sttApiKey).trim();
          const activeSttModel =
            (localStorage.getItem("stt-model") || sttModel).trim();

          if (!activeSttProvider || !activeSttKey || !activeSttModel) {
            setModalTab("stt");
            setShowOperatorModal(true);
            throw new Error(
              "Missing STT configuration. Please set STT Provider, Model, and API Key."
            );
          }

          const buffer = await blob.arrayBuffer();
          const result = await electron.transcribeAudio(
            buffer,
            activeSttKey,
            activeSttProvider,
            activeSttModel
          );
          if (result.error) throw new Error(result.error);

          const transcript = result.text || "";
          const { model, provider, apiKey } = resolveModelAndKey();
          const ghToken = electron.githubGetToken
            ? await electron.githubGetToken()
            : undefined;
          const reply = await electron.chatWithBot(
            messages,
            transcript,
            apiKey,
            contextText,
            githubUrl,
            ghToken,
            model || "gpt-3.5-turbo",
            provider
          );

          setMessages((prev) => [
            ...prev,
            { role: "user", content: `(Audio Transcript): ${transcript}` },
            reply,
          ]);
        } catch (err: unknown) {
          console.error("Processing failed:", err);
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content:
                err instanceof Error
                  ? `STT Error: ${err.message}`
                  : "Sorry, I couldn't process the audio.",
            },
          ]);
        } finally {
          setIsLoading(false);
        }
      }
    };

    const availableModels = getAvailableModels();
    const nvidiaModels = availableModels.filter((m) => m.id.includes("/"));
    const providerModels = availableModels.filter(
      (m) => !m.id.includes("/") && !m.id.startsWith("custom:")
    );
    const customModels = availableModels.filter((m) =>
      m.id.startsWith("custom:")
    );

    return (
      <div className="w-full h-full flex flex-col bg-transparent rounded-3xl border-none shadow-none overflow-hidden animate-in fade-in duration-500 relative">
        {/* Messages List */}
        <div
          ref={chatScrollRef}
          className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth"
        >
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={cn(
                "flex gap-3",
                msg.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              {msg.role === "assistant" && (
                <div className="w-8 h-8 rounded-full bg-zinc-100/80 dark:bg-zinc-800/80 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <Bot size={18} className="text-zinc-600 dark:text-zinc-400" />
                </div>
              )}

              <div
                className={cn(
                  "max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed backdrop-blur-md shadow-sm overflow-hidden",
                  msg.role === "user"
                    ? "bg-zinc-900/90 dark:bg-zinc-50/90 text-white dark:text-zinc-900 rounded-tr-none"
                    : "bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200 rounded-tl-none border border-zinc-200/50 dark:border-zinc-700/50"
                )}
                style={msg.role === "assistant" ? { color: textColor } : {}}
              >
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    code({ className, children, ...props }) {
                      const match = /language-(\w+)/.exec(className || "");
                      const lang = match ? match[1] : "";
                      const isInline = !match && !String(children).includes("\n");

                      if (!isInline && lang === "mermaid") {
                        return (
                          <MermaidDiagram
                            chart={String(children).replace(/\n$/, "")}
                            textColor={textColor}
                          />
                        );
                      }

                      if (!isInline && match) {
                        return (
                          <div className="relative group my-2">
                            <div className="absolute top-2 right-2 text-xs text-zinc-400 bg-zinc-800/80 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                              {lang}
                            </div>
                            <SyntaxHighlighter
                              style={vscDarkPlus}
                              language={lang}
                              PreTag="div"
                              className="rounded-lg text-xs !bg-zinc-900 !my-2"
                              showLineNumbers
                              wrapLongLines
                              codeTagProps={{
                                style: {
                                  whiteSpace: "pre-wrap",
                                  wordBreak: "break-all",
                                  overflowWrap: "anywhere",
                                },
                              }}
                            >
                              {String(children).replace(/\n$/, "")}
                            </SyntaxHighlighter>
                          </div>
                        );
                      }

                      return (
                        <code
                          className={cn(
                            "px-1.5 py-0.5 rounded-md font-mono text-xs",
                            msg.role === "user"
                              ? "bg-zinc-800 text-zinc-200 dark:bg-zinc-200 dark:text-zinc-800"
                              : "bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200"
                          )}
                          {...props}
                        >
                          {children}
                        </code>
                      );
                    },
                    ul: ({ children }) => (
                      <ul className="list-disc pl-4 mb-2 space-y-1">
                        {children}
                      </ul>
                    ),
                    ol: ({ children }) => (
                      <ol className="list-decimal pl-4 mb-2 space-y-1">
                        {children}
                      </ol>
                    ),
                    li: ({ children }) => <li>{children}</li>,
                    p: ({ children }) => (
                      <p className="mb-2 last:mb-0">{children}</p>
                    ),
                    strong: ({ children }) => (
                      <strong className="font-semibold">{children}</strong>
                    ),
                    a: ({ href, children }) => (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 hover:opacity-80"
                      >
                        {children}
                      </a>
                    ),
                  }}
                >
                  {msg.content}
                </ReactMarkdown>
              </div>

              {msg.role === "user" && (
                <div className="w-8 h-8 rounded-full bg-zinc-900/90 dark:bg-zinc-50/90 backdrop-blur-sm flex items-center justify-center shrink-0">
                  <User size={18} className="text-white dark:text-zinc-900" />
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-full bg-zinc-100/80 dark:bg-zinc-800/80 flex items-center justify-center shrink-0">
                <Bot size={18} className="text-zinc-600 dark:text-zinc-400" />
              </div>
              <div className="bg-zinc-50/80 dark:bg-zinc-800/80 p-4 rounded-2xl rounded-tl-none border border-zinc-100 dark:border-zinc-800 flex items-center gap-3 text-zinc-500 backdrop-blur-md min-w-[200px]">
                <Loader2 size={16} className="animate-spin shrink-0" />
                <span className="text-xs animate-pulse">
                  {LOADING_MESSAGES[loadingStep]}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Audio Source Picker Modal */}
        {showSourceModal && (
          <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl w-full max-w-lg shadow-xl max-h-[80%] overflow-hidden flex flex-col">
              <h3 className="text-lg font-bold mb-4">
                Select a Window to Listen To
              </h3>
              <div className="overflow-y-auto grid grid-cols-2 gap-4 p-2">
                {audioSources.map((src) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => {
                      const picked = { id: src.id, name: src.name };
                      setSavedAudioSource(picked);
                      localStorage.setItem(
                        "selected-audio-source",
                        JSON.stringify(picked)
                      );
                      startRecordingForSource(src.id);
                    }}
                    className="flex flex-col items-center gap-2 p-3 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors border border-transparent hover:border-zinc-200 dark:hover:border-zinc-700"
                  >
                    <img
                      src={src.thumbnail}
                      alt={src.name}
                      className="w-full rounded-md shadow-sm"
                    />
                    <span className="text-xs text-center line-clamp-2">
                      {src.name}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowSourceModal(false)}
                className="mt-4 w-full py-2 bg-zinc-200 dark:bg-zinc-800 rounded-lg text-sm font-medium hover:opacity-80"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Set Context Modal */}
        {showContextModal && (
          <div
            className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={async () => {
              if (window.electron?.setFocusable) {
                await window.electron.setFocusable(true);
              }
            }}
          >
            <div className="bg-black p-6 rounded-2xl w-full max-w-3xl shadow-xl max-h-[85%] overflow-hidden flex flex-col border border-zinc-700">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">
                  Set Context for AI Assistant
                </h3>
                {contextText && (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    {contextText.length} characters
                  </span>
                )}
              </div>

              <div className="flex gap-4 mb-4 border-b border-zinc-800">
                <button
                  type="button"
                  onClick={() => setContextTab("text")}
                  className={cn(
                    "pb-2 text-sm font-medium transition-colors relative",
                    contextTab === "text"
                      ? "text-white"
                      : "text-zinc-500 hover:text-zinc-300"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <FileText size={16} />
                    Text Context
                  </div>
                  {contextTab === "text" && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setContextTab("github")}
                  className={cn(
                    "pb-2 text-sm font-medium transition-colors relative",
                    contextTab === "github"
                      ? "text-white"
                      : "text-zinc-500 hover:text-zinc-300"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Github size={16} />
                    GitHub Repo
                  </div>
                  {contextTab === "github" && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500" />
                  )}
                </button>
              </div>

              <div className="flex-1 flex flex-col border border-zinc-200 dark:border-zinc-700 rounded-lg overflow-hidden bg-zinc-50 dark:bg-zinc-800">
                {contextTab === "text" ? (
                  <>
                    <ContextToolbar editor={contextEditor} />
                    <div
                      className="flex-1 overflow-y-auto p-4"
                      onClick={async () => {
                        if (window.electron?.setFocusable) {
                          await window.electron.setFocusable(true);
                        }
                        contextEditor?.commands.focus();
                      }}
                    >
                      <EditorContent editor={contextEditor} />
                    </div>
                  </>
                ) : (
                  <div className="flex-1 p-6 flex flex-col gap-4">
                    <div className="space-y-3">
                      <label className="text-sm text-zinc-400 block">
                        Select Repository
                      </label>
                      <GitHubRepoSelector
                        textColor="#e4e4e7"
                        onRepoSelect={(url) => {
                          setGithubUrl(url);
                          localStorage.setItem("chatbot-github-url", url);
                        }}
                        selectedRepo={githubUrl}
                      />
                    </div>
                    <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                      <p className="text-xs text-blue-400 leading-relaxed">
                        Sign in with GitHub to access your repositories. The AI
                        assistant will use the selected repository to explore
                        the codebase, list files, and read their contents to
                        provide better answers. Both public and private
                        repositories are supported.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => setShowContextModal(false)}
                  className="flex-1 py-2 bg-zinc-900 dark:bg-zinc-50 text-white dark:text-zinc-900 rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
                >
                  Save Context
                </button>
                {(contextText || githubUrl) && (
                  <button
                    type="button"
                    onClick={() => {
                      contextEditor?.commands.clearContent();
                      setContextText("");
                      setGithubUrl("");
                      localStorage.removeItem("chatbot-context");
                      localStorage.removeItem("chatbot-context-html");
                      localStorage.removeItem("chatbot-github-url");
                      setShowContextModal(false);
                    }}
                    className="px-4 py-2 bg-red-500 text-white rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowContextModal(false)}
                  className="px-4 py-2 bg-zinc-200 dark:bg-zinc-800 rounded-lg text-sm font-medium hover:opacity-80 transition-opacity text-white"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Chat Input Bar */}
        <div className="p-4 bg-transparent backdrop-blur-none">
          <form
            onSubmit={handleSubmit}
            className="relative flex items-center gap-2"
          >
            <div
              className="relative flex-1 flex items-center bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-2xl focus-within:ring-2 focus-within:ring-zinc-200 dark:focus-within:ring-zinc-600 transition-all"
              style={{ borderColor: textColor + "40" }}
            >
              <div className="relative pl-3 py-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowModelDropdown(!showModelDropdown);
                  }}
                  disabled={isLoading || focusMode}
                  className={cn(
                    "flex items-center gap-2 pl-3 pr-3 py-2 text-sm rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed",
                    selectedModel
                      ? "bg-zinc-200/80 dark:bg-zinc-700/80 border border-zinc-300 dark:border-zinc-600 hover:bg-zinc-200 dark:hover:bg-zinc-600"
                      : "bg-zinc-200/50 dark:bg-zinc-700/50 border border-dashed border-zinc-300 dark:border-zinc-600 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                  )}
                  style={{
                    color: selectedModel ? textColor : textColor + "80",
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <Sparkles
                      size={13}
                      className={selectedModel ? "" : "opacity-60"}
                    />
                    <span className="max-w-[120px] truncate text-xs font-medium">
                      {selectedModel
                        ? availableModels.find((m) => m.id === selectedModel)
                            ?.name || selectedModel
                        : "Select Model"}
                    </span>
                  </div>
                  <ChevronDown
                    size={11}
                    className={cn(
                      "shrink-0 transition-transform",
                      showModelDropdown ? "rotate-180" : ""
                    )}
                  />
                </button>

                {showModelDropdown && (
                  <div className="absolute bottom-full mb-2 left-2 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-2xl overflow-hidden z-50 min-w-[220px] py-1">
                    {nvidiaModels.length > 0 && (
                      <div className="px-3 py-2 text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-semibold border-b border-zinc-200 dark:border-zinc-700">
                        Available Models
                      </div>
                    )}
                    {nvidiaModels.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          handleModelSelect(m.id);
                        }}
                        className={cn(
                          "w-full px-3 py-2.5 text-left text-sm flex items-center gap-2.5 transition-colors",
                          selectedModel === m.id
                            ? "bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100"
                            : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                        )}
                      >
                        <Sparkles size={13} />
                        <span className="text-xs font-medium">{m.name}</span>
                        {selectedModel === m.id && (
                          <Check size={13} className="ml-auto" />
                        )}
                      </button>
                    ))}

                    {providerModels.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          handleModelSelect(m.id);
                        }}
                        className={cn(
                          "w-full px-3 py-2.5 text-left text-sm flex items-center gap-2.5 transition-colors",
                          selectedModel === m.id
                            ? "bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100"
                            : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                        )}
                      >
                        <Sparkles size={13} />
                        <span className="text-xs font-medium">{m.name}</span>
                        {selectedModel === m.id && (
                          <Check size={13} className="ml-auto" />
                        )}
                      </button>
                    ))}

                    {customModels.length > 0 && (
                      <div className="px-3 py-2 text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-semibold border-b border-zinc-200 dark:border-zinc-700">
                        Custom Models
                      </div>
                    )}
                    {customModels.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          handleModelSelect(m.id);
                        }}
                        className={cn(
                          "w-full px-3 py-2.5 text-left text-sm flex items-center gap-2.5 transition-colors",
                          selectedModel === m.id
                            ? "bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100"
                            : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                        )}
                      >
                        <User size={13} />
                        <span className="text-xs font-medium">{m.name}</span>
                        {selectedModel === m.id && (
                          <Check size={13} className="ml-auto" />
                        )}
                      </button>
                    ))}

                    <div className="border-t border-zinc-200 dark:border-zinc-700 mt-1 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          handleModelSelect("operator");
                        }}
                        className="w-full px-3 py-2.5 text-left text-sm flex items-center gap-2.5 transition-colors text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                      >
                        <Plug size={13} />
                        <div className="flex flex-col">
                          <span className="text-xs font-medium">
                            + Add Custom Model / STT
                          </span>
                          <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                            API keys, models &amp; voice STT
                          </span>
                        </div>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <input
                ref={inputRef}
                type="text"
                value={input}
                onClick={async () => {
                  if (window.electron?.setFocusable) {
                    await window.electron.setFocusable(true);
                    setTimeout(() => inputRef.current?.focus(), 50);
                  }
                }}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  isRecording
                    ? "Refining audio..."
                    : focusMode
                      ? "Focus Mode: Input disabled"
                      : "Send a message..."
                }
                disabled={isRecording || focusMode}
                className="flex-1 pl-2 pr-4 py-3.5 bg-transparent border-none focus:outline-none transition-all text-sm text-zinc-800 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 disabled:opacity-50"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowContextModal(true)}
              disabled={isLoading || focusMode}
              className={cn(
                "p-3.5 rounded-full transition-all flex items-center justify-center shrink-0 disabled:opacity-30 disabled:cursor-not-allowed hover:opacity-90",
                contextText || githubUrl
                  ? "bg-blue-500 text-white hover:bg-blue-600"
                  : ""
              )}
              style={
                contextText || githubUrl
                  ? {}
                  : { backgroundColor: textColor, color: "black" }
              }
            >
              <FileText size={18} />
            </button>

            <button
              type="button"
              onClick={isRecording ? stopRecording : handleMicClick}
              disabled={isLoading}
              className={cn(
                "p-3.5 rounded-full transition-all flex items-center justify-center shrink-0 hover:opacity-90",
                isRecording ? "bg-red-500 text-white animate-pulse" : ""
              )}
              style={
                isRecording ? {} : { backgroundColor: textColor, color: "black" }
              }
            >
              {isRecording ? (
                <div className="w-4 h-4 bg-white rounded-sm" />
              ) : (
                <Mic size={18} />
              )}
            </button>

            {savedAudioSource && !isRecording && (
              <button
                type="button"
                onClick={async () => {
                  setSavedAudioSource(null);
                  localStorage.removeItem("selected-audio-source");
                  if (window.electron) {
                    try {
                      const sources = await window.electron.getSources();
                      setAudioSources(sources);
                      setShowSourceModal(true);
                    } catch (err) {
                      console.error("Failed to get sources:", err);
                    }
                  }
                }}
                disabled={isLoading}
                className="p-3.5 rounded-full transition-all flex items-center justify-center shrink-0 hover:opacity-90"
                style={{ backgroundColor: textColor, color: "black" }}
              >
                <RefreshCw size={18} />
              </button>
            )}

            <button
              type="submit"
              disabled={isLoading || !input.trim() || isRecording}
              className="p-3.5 rounded-full disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity shrink-0"
              style={{ backgroundColor: textColor, color: "black" }}
            >
              <Send size={18} />
            </button>
          </form>
        </div>

        {/* Choose Your Operator Modal */}
        {showOperatorModal && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            style={{ pointerEvents: "auto" }}
          >
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowOperatorModal(false)}
              style={{ pointerEvents: "auto" }}
            />
            <div
              className="relative bg-zinc-800 border border-zinc-700 rounded-2xl p-6 w-full max-w-md shadow-2xl"
              style={{ pointerEvents: "auto" }}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div
                    className="p-2 rounded-lg bg-white/10"
                    style={{ color: textColor }}
                  >
                    {modalTab === "stt" ? <Mic size={20} /> : <Plug size={20} />}
                  </div>
                  <h2 className="text-xl font-bold text-white">
                    {modalTab === "stt"
                      ? "Voice / STT Settings"
                      : "Choose your operator"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOperatorModal(false)}
                  className="p-1.5 rounded-full hover:bg-white/10 transition-colors text-white/60 hover:text-white pointer-events-auto"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex gap-2 mb-5 p-1 bg-zinc-900/60 rounded-xl border border-zinc-700">
                <button
                  type="button"
                  onClick={() => setModalTab("chat")}
                  className={cn(
                    "flex-1 py-2 rounded-lg text-xs font-medium transition-all",
                    modalTab === "chat"
                      ? "bg-zinc-700 text-white shadow"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  Chat Model
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab("stt")}
                  className={cn(
                    "flex-1 py-2 rounded-lg text-xs font-medium transition-all",
                    modalTab === "stt"
                      ? "bg-zinc-700 text-white shadow"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  STT (Voice)
                </button>
              </div>

              {modalTab === "stt" ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2 text-zinc-300">
                      STT Provider
                    </label>
                    <select
                      value={sttProvider}
                      onChange={(e) => {
                        const nextProv = e.target.value as "groq" | "openai";
                        setSttProvider(nextProv);
                        setSttModel(
                          nextProv === "groq" ? "whisper-large-v3" : "whisper-1"
                        );
                      }}
                      className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all"
                    >
                      <option value="groq">Groq</option>
                      <option value="openai">OpenAI</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-zinc-300">
                      STT API Key
                    </label>
                    <input
                      type="text"
                      value={sttApiKey}
                      onChange={(e) => setSttApiKey(e.target.value)}
                      onClick={async () => {
                        if (window.electron?.setFocusable) {
                          await window.electron.setFocusable(true);
                        }
                      }}
                      placeholder={
                        sttProvider === "groq" ? "gsk_..." : "sk-proj-..."
                      }
                      autoComplete="off"
                      className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all placeholder:text-zinc-500 cursor-text"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2 text-zinc-300">
                      STT Model
                    </label>
                    <select
                      value={
                        STT_PRESET_MODELS[sttProvider].some(
                          (m) => m.id === sttModel
                        )
                          ? sttModel
                          : "__custom__"
                      }
                      onChange={(e) => {
                        if (e.target.value === "__custom__") {
                          if (
                            STT_PRESET_MODELS[sttProvider].some(
                              (m) => m.id === sttModel
                            )
                          ) {
                            setSttModel("");
                          }
                        } else {
                          setSttModel(e.target.value);
                        }
                      }}
                      className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all"
                    >
                      {STT_PRESET_MODELS[sttProvider].map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                      <option value="__custom__">
                        Custom (Paste Model ID)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-zinc-400">
                      Or Paste STT Model ID
                    </label>
                    <input
                      type="text"
                      value={sttModel}
                      onChange={(e) => setSttModel(e.target.value)}
                      onClick={async () => {
                        if (window.electron?.setFocusable) {
                          await window.electron.setFocusable(true);
                        }
                      }}
                      placeholder={
                        sttProvider === "groq"
                          ? "e.g., whisper-large-v3-turbo"
                          : "e.g., whisper-1"
                      }
                      autoComplete="off"
                      className="w-full px-4 py-2.5 bg-zinc-700 border border-zinc-600 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all placeholder:text-zinc-500 cursor-text"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const trimmedKey = sttApiKey.trim();
                      const trimmedModel = sttModel.trim();
                      if (!trimmedKey || !trimmedModel) {
                        alert("Please enter both STT API Key and Model Name.");
                        return;
                      }
                      localStorage.setItem("stt-provider", sttProvider);
                      localStorage.setItem("stt-api-key", trimmedKey);
                      localStorage.setItem("stt-model", trimmedModel);
                      setSttApiKey(trimmedKey);
                      setSttModel(trimmedModel);
                      setShowOperatorModal(false);
                    }}
                    className="w-full px-4 py-3 rounded-xl font-medium transition-all cursor-pointer"
                    style={{ backgroundColor: textColor, color: "#000" }}
                  >
                    Save STT Configuration
                  </button>
                </div>
              ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2 text-zinc-300">
                    Provider
                  </label>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowProviderSelect(!showProviderSelect)}
                      className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all flex items-center justify-between"
                    >
                      <span>
                        {operator === "openai"
                          ? "OpenAI"
                          : operator === "gemini"
                            ? "Google Gemini"
                            : operator === "claude"
                              ? "Anthropic Claude"
                              : operator === "groq"
                                ? "Groq"
                                : operator === "custom"
                                  ? "Custom Model"
                                  : "Select provider..."}
                      </span>
                      <ChevronDown
                        size={16}
                        className={cn(
                          "transition-transform",
                          showProviderSelect ? "rotate-180" : ""
                        )}
                      />
                    </button>

                    {showProviderSelect && (
                      <div className="absolute top-full mt-2 left-0 right-0 bg-zinc-700 border border-zinc-600 rounded-xl overflow-hidden z-50">
                        {[
                          { id: "openai", label: "OpenAI" },
                          { id: "gemini", label: "Google Gemini" },
                          { id: "claude", label: "Anthropic Claude" },
                          { id: "groq", label: "Groq" },
                          { id: "custom", label: "Custom Model" },
                        ].map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setOperator(item.id);
                              setApiKeyInput("");
                              setShowProviderSelect(false);
                            }}
                            className="w-full px-4 py-3 text-left text-white hover:bg-zinc-600 transition-colors"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {operator === "custom" && (
                  <>
                    <div>
                      <label className="block text-sm font-medium mb-2 text-zinc-300">
                        Model Provider
                      </label>
                      <select
                        value={customModelProvider}
                        onChange={(e) => setCustomModelProvider(e.target.value)}
                        className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all"
                      >
                        <option value="openai">OpenAI</option>
                        <option value="gemini">Google Gemini</option>
                        <option value="claude">Anthropic Claude</option>
                        <option value="groq">Groq</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2 text-zinc-300">
                        Model Name
                      </label>
                      <input
                        type="text"
                        value={customModelName}
                        onChange={(e) => setCustomModelName(e.target.value)}
                        onClick={async () => {
                          if (window.electron?.setFocusable) {
                            await window.electron.setFocusable(true);
                          }
                        }}
                        placeholder="e.g., gpt-4-turbo"
                        className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all placeholder:text-zinc-500 cursor-text"
                      />
                    </div>
                  </>
                )}

                {operator === "openai" && (
                  <div>
                    <label className="block text-sm font-medium mb-2 text-zinc-300">
                      OpenAI API Key
                    </label>
                    <input
                      type="text"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      onClick={async () => {
                        if (window.electron?.setFocusable) {
                          await window.electron.setFocusable(true);
                        }
                      }}
                      placeholder="sk-proj-..."
                      autoComplete="off"
                      className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all placeholder:text-zinc-500 cursor-text"
                    />
                    <p className="mt-2 text-xs text-zinc-400">
                      Your API key is stored locally and never shared.
                    </p>
                  </div>
                )}

                {operator === "gemini" && (
                  <div>
                    <label className="block text-sm font-medium mb-2 text-zinc-300">
                      Google Gemini API Key
                    </label>
                    <input
                      type="text"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      onClick={async () => {
                        if (window.electron?.setFocusable) {
                          await window.electron.setFocusable(true);
                        }
                      }}
                      placeholder="AIza..."
                      autoComplete="off"
                      className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all placeholder:text-zinc-500 cursor-text"
                    />
                    <p className="mt-2 text-xs text-zinc-400">
                      Get your Gemini API key from Google AI Studio.
                    </p>
                  </div>
                )}

                {operator === "claude" && (
                  <div>
                    <label className="block text-sm font-medium mb-2 text-zinc-300">
                      Anthropic Claude API Key
                    </label>
                    <input
                      type="text"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      onClick={async () => {
                        if (window.electron?.setFocusable) {
                          await window.electron.setFocusable(true);
                        }
                      }}
                      placeholder="sk-ant-..."
                      autoComplete="off"
                      className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all placeholder:text-zinc-500 cursor-text"
                    />
                    <p className="mt-2 text-xs text-zinc-400">
                      Get your Claude API key from Anthropic console.
                    </p>
                  </div>
                )}

                {operator === "groq" && (
                  <div>
                    <label className="block text-sm font-medium mb-2 text-zinc-300">
                      Groq API Key
                    </label>
                    <input
                      type="text"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      onClick={async () => {
                        if (window.electron?.setFocusable) {
                          await window.electron.setFocusable(true);
                        }
                      }}
                      placeholder="gsk_... (leave blank to keep existing key)"
                      autoComplete="off"
                      className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all placeholder:text-zinc-500 cursor-text"
                    />
                    <p className="mt-2 text-xs text-zinc-400">
                      Get your Groq API key from console.groq.com
                    </p>
                    <div className="mt-4">
                      <label className="block text-sm font-medium mb-2 text-zinc-300">
                        Model
                      </label>
                      <select
                        value={
                          GROQ_PRESET_MODELS.some((m) => m.id === groqModel)
                            ? groqModel
                            : "__custom__"
                        }
                        onChange={(e) => {
                          if (e.target.value === "__custom__") {
                            if (
                              GROQ_PRESET_MODELS.some((m) => m.id === groqModel)
                            ) {
                              setGroqModel("");
                            }
                          } else {
                            setGroqModel(e.target.value);
                          }
                        }}
                        className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all"
                      >
                        {GROQ_PRESET_MODELS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                        <option value="__custom__">
                          Custom (Paste Model ID)
                        </option>
                      </select>
                    </div>
                    <div className="mt-3">
                      <label className="block text-xs font-medium mb-1.5 text-zinc-400">
                        Or Paste Groq Model ID
                      </label>
                      <input
                        type="text"
                        value={groqModel}
                        onChange={(e) => setGroqModel(e.target.value)}
                        onClick={async () => {
                          if (window.electron?.setFocusable) {
                            await window.electron.setFocusable(true);
                          }
                        }}
                        placeholder="e.g., llama-3.3-70b-versatile or moonshotai/kimi-k2-instruct"
                        autoComplete="off"
                        className="w-full px-4 py-2.5 bg-zinc-700 border border-zinc-600 rounded-xl text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/30 transition-all placeholder:text-zinc-500 cursor-text"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (operator === "openai" && apiKeyInput) {
                      localStorage.setItem("chat-operator", "openai");
                      localStorage.setItem("openai-api-key", apiKeyInput);
                      localStorage.setItem(
                        "selected-model",
                        "openai:gpt-3.5-turbo"
                      );
                      setSelectedModel("openai:gpt-3.5-turbo");
                    } else if (operator === "gemini" && apiKeyInput) {
                      localStorage.setItem("chat-operator", "gemini");
                      localStorage.setItem("gemini-api-key", apiKeyInput);
                      localStorage.setItem(
                        "selected-model",
                        "gemini:gemini-pro"
                      );
                      setSelectedModel("gemini:gemini-pro");
                    } else if (operator === "claude" && apiKeyInput) {
                      localStorage.setItem("chat-operator", "claude");
                      localStorage.setItem("claude-api-key", apiKeyInput);
                      localStorage.setItem(
                        "selected-model",
                        "claude:claude-3-haiku"
                      );
                      setSelectedModel("claude:claude-3-haiku");
                    } else if (operator === "groq") {
                      const trimmedModel =
                        groqModel.trim() || "llama-3.3-70b-versatile";
                      const finalKey =
                        apiKeyInput.trim() ||
                        localStorage.getItem("groq-api-key") ||
                        "";
                      if (!finalKey) {
                        alert("Please enter your Groq API Key.");
                        return;
                      }
                      localStorage.setItem("chat-operator", "groq");
                      localStorage.setItem("groq-api-key", finalKey);
                      localStorage.setItem("groq-model", trimmedModel);
                      localStorage.setItem(
                        "selected-model",
                        `groq:${trimmedModel}`
                      );
                      setGroqModel(trimmedModel);
                      setSelectedModel(`groq:${trimmedModel}`);
                    } else if (operator === "custom" && customModelName.trim()) {
                      const trimmed = customModelName.trim();
                      localStorage.setItem("chat-operator", "custom");
                      localStorage.setItem("custom-model-name", trimmed);
                      localStorage.setItem(
                        "custom-model-provider",
                        customModelProvider
                      );
                      const entry = {
                        id: `custom:${trimmed.toLowerCase().replace(/\s+/g, "-")}`,
                        name: trimmed,
                      };
                      const existing = getAvailableModels().filter((m) =>
                        m.id.startsWith("custom:")
                      );
                      localStorage.setItem(
                        "custom-models",
                        JSON.stringify([...existing, entry])
                      );
                      setSelectedModel(entry.id);
                      localStorage.setItem("selected-model", entry.id);
                    }
                    setShowOperatorModal(false);
                  }}
                  className="w-full px-4 py-3 rounded-xl font-medium transition-all cursor-pointer"
                  style={{ backgroundColor: textColor, color: "#000" }}
                >
                  Save Configuration
                </button>
              </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
);

Chatbot.displayName = "Chatbot";
