"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import { TextStyle } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";
import {
  Table,
  TableRow,
  TableHeader,
  TableCell,
} from "@tiptap/extension-table";
import {
  Heading1,
  Heading2,
  Heading3,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Image as ImageIcon,
  Table as TableIcon,
  Grid3x3,
  Columns2,
  Rows2,
  SquareMinus,
  Trash2,
  Search,
  X,
  Hash,
  FileText,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Pen,
  Plus,
} from "lucide-react";

interface NoteDocument {
  id: string;
  name: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

interface HeadingItem {
  text: string;
  level: number;
  pos: number;
}

function NotesToolbar({ editor }: { editor: Editor | null }) {
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  const [showInsertModal, setShowInsertModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!editor) return null;

  const btnState = (
    nameOrAttrs: string | Record<string, unknown>,
    attrs?: Record<string, unknown>
  ) =>
    editor.isActive(nameOrAttrs as string, attrs)
      ? "bg-white/20 text-white"
      : "text-white/60 hover:bg-white/10 hover:text-white";

  return (
    <div className="flex flex-wrap gap-1 p-2 mb-2 border-b border-white/10 bg-transparent shrink-0">
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={`p-1.5 rounded transition-colors ${btnState("heading", { level: 1 })}`}
      >
        <Heading1 size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={`p-1.5 rounded transition-colors ${btnState("heading", { level: 2 })}`}
      >
        <Heading2 size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        className={`p-1.5 rounded transition-colors ${btnState("heading", { level: 3 })}`}
      >
        <Heading3 size={16} />
      </button>

      <div className="w-px h-6 bg-white/10 mx-1 self-center" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={`p-1.5 rounded transition-colors ${btnState("bold")}`}
      >
        <Bold size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={`p-1.5 rounded transition-colors ${btnState("italic")}`}
      >
        <Italic size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={`p-1.5 rounded transition-colors ${btnState("underline")}`}
      >
        <UnderlineIcon size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={`p-1.5 rounded transition-colors ${btnState("strike")}`}
      >
        <Strikethrough size={16} />
      </button>

      <div className="w-px h-6 bg-white/10 mx-1 self-center" />

      <button
        type="button"
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
        className={`p-1.5 rounded transition-colors ${btnState({ textAlign: "left" })}`}
      >
        <AlignLeft size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
        className={`p-1.5 rounded transition-colors ${btnState({ textAlign: "center" })}`}
      >
        <AlignCenter size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
        className={`p-1.5 rounded transition-colors ${btnState({ textAlign: "right" })}`}
      >
        <AlignRight size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().setTextAlign("justify").run()}
        className={`p-1.5 rounded transition-colors ${btnState({ textAlign: "justify" })}`}
      >
        <AlignJustify size={16} />
      </button>

      <div className="w-px h-6 bg-white/10 mx-1 self-center" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={`p-1.5 rounded transition-colors ${btnState("bulletList")}`}
      >
        <List size={16} />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={`p-1.5 rounded transition-colors ${btnState("orderedList")}`}
      >
        <ListOrdered size={16} />
      </button>

      <div className="w-px h-6 bg-white/10 mx-1 self-center" />

      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && editor) {
            const reader = new FileReader();
            reader.onload = (ev) => {
              const src = ev.target?.result as string;
              if (src) {
                editor.chain().focus().setImage({ src }).run();
              }
            };
            reader.onerror = (err) => {
              console.error("Error reading file:", err);
              alert("Failed to load image. Please try again.");
            };
            reader.readAsDataURL(file);
          }
          if (fileInputRef.current) {
            fileInputRef.current.value = "";
          }
        }}
        accept="image/*,.svg"
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="p-1.5 rounded transition-colors text-white/60 hover:bg-white/10 hover:text-white"
        title="Upload Image (supports JPG, PNG, GIF, SVG)"
      >
        <ImageIcon size={16} />
      </button>

      <div className="w-px h-6 bg-white/10 mx-1 self-center" />

      <div className="relative">
        <button
          type="button"
          onClick={() => setShowTableMenu(!showTableMenu)}
          className={`p-1.5 rounded transition-colors ${
            editor.isActive("table")
              ? "bg-white/20 text-white"
              : "text-white/60 hover:bg-white/10 hover:text-white"
          }`}
          title="Table Options"
        >
          <TableIcon size={16} />
        </button>

        {showTableMenu && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setShowTableMenu(false)}
            />
            <div className="absolute top-full left-0 mt-1 bg-zinc-900 border border-white/20 rounded-lg shadow-xl z-50 min-w-[200px] p-2">
              <button
                type="button"
                onClick={() => {
                  setShowInsertModal(true);
                  setShowTableMenu(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-white/80 hover:bg-white/10 rounded transition-colors"
              >
                <Grid3x3 size={16} />
                Insert New Table...
              </button>
              <div className="h-px bg-white/10 my-2" />
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().addColumnAfter().run();
                  setShowTableMenu(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-white/80 hover:bg-white/10 rounded transition-colors disabled:opacity-40"
                disabled={!editor.isActive("table")}
              >
                <Columns2 size={16} />
                Add Column After
              </button>
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().addRowAfter().run();
                  setShowTableMenu(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-white/80 hover:bg-white/10 rounded transition-colors disabled:opacity-40"
                disabled={!editor.isActive("table")}
              >
                <Rows2 size={16} />
                Add Row After
              </button>
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().deleteColumn().run();
                  setShowTableMenu(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-white/80 hover:bg-white/10 rounded transition-colors disabled:opacity-40"
                disabled={!editor.isActive("table")}
              >
                <SquareMinus size={16} className="rotate-90" />
                Delete Column
              </button>
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().deleteRow().run();
                  setShowTableMenu(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-white/80 hover:bg-white/10 rounded transition-colors disabled:opacity-40"
                disabled={!editor.isActive("table")}
              >
                <SquareMinus size={16} />
                Delete Row
              </button>
              <button
                type="button"
                onClick={() => {
                  editor.chain().focus().deleteTable().run();
                  setShowTableMenu(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-red-400/10 rounded transition-colors disabled:opacity-40"
                disabled={!editor.isActive("table")}
              >
                <Trash2 size={16} />
                Delete Table
              </button>
            </div>
          </>
        )}
      </div>

      {showInsertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-zinc-900 border border-white/20 rounded-xl p-6 w-80 shadow-2xl">
            <h3 className="text-lg font-semibold text-white mb-4">
              Insert Table
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-white/60 mb-2">
                  Rows: {rows}
                </label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={rows}
                  onChange={(e) => setRows(parseInt(e.target.value))}
                  className="w-full accent-white"
                />
              </div>
              <div>
                <label className="block text-sm text-white/60 mb-2">
                  Columns: {cols}
                </label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={cols}
                  onChange={(e) => setCols(parseInt(e.target.value))}
                  className="w-full accent-white"
                />
              </div>
              <div className="py-2">
                <label className="block text-sm text-white/60 mb-2">
                  Preview:
                </label>
                <div className="inline-block bg-white/5 p-2 rounded">
                  <div
                    className="grid gap-0.5"
                    style={{ gridTemplateColumns: `repeat(${cols}, 20px)` }}
                  >
                    {Array.from({ length: rows * cols }).map((_, idx) => (
                      <div
                        key={idx}
                        className="w-5 h-5 bg-white/20 rounded-sm"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-6">
              <button
                type="button"
                onClick={() => setShowInsertModal(false)}
                className="flex-1 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-white/80 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .insertTable({ rows, cols, withHeaderRow: true })
                    .run();
                  setShowInsertModal(false);
                }}
                className="flex-1 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg text-white transition-colors"
              >
                Insert
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface NotesEditorProps {
  textColor: string;
  focusMode: boolean;
}

export function NotesEditor({ textColor, focusMode }: NotesEditorProps) {
  const [mounted, setMounted] = useState(false);
  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarWidth, setSidebarWidth] = useState(240);
  const [isResizing, setIsResizing] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showDocDropdown, setShowDocDropdown] = useState(false);
  const [documents, setDocuments] = useState<NoteDocument[]>([]);
  const [activeDocId, setActiveDocId] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const updateHeadings = (ed: Editor) => {
    const items: HeadingItem[] = [];
    ed.state.doc.descendants((node, pos) => {
      if (node.type.name === "heading") {
        items.push({
          text: node.textContent,
          level: node.attrs.level as number,
          pos,
        });
      }
    });
    setHeadings(items);
  };

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextStyle,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image.configure({
        inline: true,
        allowBase64: true,
        HTMLAttributes: { class: "editor-image" },
      }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    immediatelyRender: false,
    content: "",
    editable: !focusMode,
    editorProps: {
      attributes: {
        class:
          "prose prose-invert max-w-none focus:outline-none min-h-[400px]",
        style: `color: ${textColor} !important`,
      },
    },
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      if (activeDocId) {
        const updated = documents.map((doc) =>
          doc.id === activeDocId
            ? { ...doc, content: html, updatedAt: Date.now() }
            : doc
        );
        setDocuments(updated);
        localStorage.setItem("notes-documents", JSON.stringify(updated));
      }
      updateHeadings(ed);
    },
  });

  useEffect(() => {
    if (editor) {
      editor.setEditable(!focusMode);
    }
  }, [focusMode, editor]);

  useEffect(() => {
    if (editor) {
      editor.setOptions({
        editorProps: {
          attributes: {
            class:
              "prose prose-invert max-w-none focus:outline-none min-h-[400px]",
            style: `color: ${textColor} !important`,
          },
        },
      });
    }
  }, [textColor, editor]);

  useEffect(() => {
    const saved = localStorage.getItem("notes-documents");
    if (saved) {
      const parsed: NoteDocument[] = JSON.parse(saved);
      setDocuments(parsed);
      if (parsed.length > 0) {
        setActiveDocId(parsed[0].id);
      }
    } else {
      const firstDoc: NoteDocument = {
        id: Date.now().toString(),
        name: "My First Note",
        content: "",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setDocuments([firstDoc]);
      setActiveDocId(firstDoc.id);
      localStorage.setItem("notes-documents", JSON.stringify([firstDoc]));
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (editor && activeDocId && documents.length > 0) {
      const activeDoc = documents.find((d) => d.id === activeDocId);
      if (activeDoc) {
        editor.commands.setContent(activeDoc.content);
        updateHeadings(editor);
      }
    }
  }, [activeDocId, editor, documents.length]);

  const finishRename = () => {
    if (renamingId && renameValue.trim()) {
      const updated = documents.map((d) =>
        d.id === renamingId ? { ...d, name: renameValue.trim() } : d
      );
      setDocuments(updated);
      localStorage.setItem("notes-documents", JSON.stringify(updated));
    }
    setRenamingId(null);
    setRenameValue("");
  };

  const stopResizing = () => setIsResizing(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isResizing) {
        setSidebarWidth(Math.max(160, Math.min(480, e.clientX - 10)));
      }
    };
    if (isResizing) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", stopResizing);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", stopResizing);
    };
  }, [isResizing]);

  const textMatches = useMemo(() => {
    if (!searchQuery || !editor) return [];
    const matches: { text: string; pos: number; type: string }[] = [];
    const q = searchQuery.toLowerCase();
    editor.state.doc.descendants((node, pos) => {
      if (node.isText && (node.text?.toLowerCase() || "").includes(q)) {
        const raw = node.text || "";
        const idx = raw.toLowerCase().indexOf(q);
        const start = Math.max(0, idx - 20);
        const end = Math.min(raw.length, idx + q.length + 20);
        let snippet = raw.substring(start, end);
        if (start > 0) snippet = "..." + snippet;
        if (end < raw.length) snippet += "...";
        matches.push({ text: snippet, pos, type: node.type.name });
      }
    });
    return matches.slice(0, 50);
  }, [searchQuery, editor?.state.doc]);

  const jumpToPos = (pos: number) => {
    if (editor) {
      editor.chain().focus().setTextSelection(pos).scrollIntoView().run();
      setTimeout(() => {
        try {
          const domNode =
            editor.view.nodeDOM(pos) || editor.view.domAtPos(pos).node;
          const el =
            domNode instanceof HTMLElement ? domNode : domNode.parentElement;
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        } catch (err) {
          console.error("Scroll failed", err);
        }
      }, 50);
    }
  };

  if (!mounted) return null;

  const electron = typeof window !== "undefined" ? window.electron : undefined;

  return (
    <div
      className="w-full h-full flex flex-col animate-in fade-in duration-500 overflow-hidden select-none"
      onMouseUp={stopResizing}
    >
      <div
        className="flex-1 relative group flex bg-transparent rounded-3xl border shadow-none overflow-hidden h-full"
        style={{ borderColor: textColor + "33" }}
      >
        {/* Left Sidebar */}
        <div
          className="flex flex-col bg-white/5 backdrop-blur-md shrink-0 h-full overflow-hidden relative transition-all duration-300"
          style={{ width: isCollapsed ? "0px" : `${sidebarWidth}px` }}
        >
          <div
            className="flex flex-col h-full"
            style={{ opacity: isCollapsed ? 0 : 1 }}
          >
            <div
              className="p-4 border-b shrink-0"
              style={{ borderColor: textColor + "20" }}
            >
              <div className="relative group/search">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-white/40 group-focus-within/search:text-white transition-colors" />
                <input
                  type="text"
                  placeholder="Search document..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onClick={async () => {
                    if (electron?.setFocusable) {
                      await electron.setFocusable(true);
                    }
                  }}
                  className="w-full pl-9 pr-9 py-2 bg-white/10 border rounded-xl text-sm focus:outline-none focus:ring-2 transition-all placeholder:text-white/40"
                  style={{ borderColor: textColor + "20", color: textColor }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 hover:bg-white/10 rounded-full text-white/40 hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-4 scrollbar-thin scrollbar-thumb-white/10">
              <div className="space-y-1">
                <div className="px-2 py-2 text-[10px] uppercase tracking-wider font-bold text-white/40 flex items-center gap-2">
                  <Hash size={12} />
                  Table of Contents
                </div>
                {headings.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs text-white/20 italic">
                    No headings yet
                  </div>
                ) : (
                  headings.map((h, idx) => (
                    <button
                      key={`heading-${h.pos}-${idx}`}
                      type="button"
                      onClick={() => jumpToPos(h.pos)}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition-all group/item hover:bg-white/10 ${
                        h.level === 1 ? "font-semibold" : ""
                      } ${h.level === 2 ? "pl-5" : ""} ${
                        h.level === 3 ? "pl-8 text-xs" : ""
                      }`}
                      style={{
                        color: textColor,
                        opacity: h.level === 1 ? 1 : h.level === 2 ? 0.9 : 0.8,
                      }}
                    >
                      <span className="truncate block">
                        {h.text || "Untitled"}
                      </span>
                    </button>
                  ))
                )}
              </div>

              {searchQuery && (
                <div className="space-y-1 border-t border-white/10 pt-4">
                  <div className="px-2 py-2 text-[10px] uppercase tracking-wider font-bold text-white/40 flex items-center gap-2">
                    <Search size={12} />
                    Text Matches ({textMatches.length})
                  </div>
                  {textMatches.length === 0 ? (
                    <div className="px-3 py-8 text-center text-xs text-white/20 italic">
                      No text matches found
                    </div>
                  ) : (
                    textMatches.map((m, idx) => (
                      <button
                        key={`match-${m.pos}-${idx}`}
                        type="button"
                        onClick={() => jumpToPos(m.pos)}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs transition-all hover:bg-white/10 flex items-start gap-2 group/item"
                        style={{ color: textColor, opacity: 0.95 }}
                      >
                        <FileText
                          size={12}
                          className="shrink-0 mt-0.5 opacity-60 group-hover/item:opacity-100"
                        />
                        <span className="line-clamp-2 italic">{m.text}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div
              className="p-3 border-t text-[10px] text-white/40 flex items-center justify-between shrink-0"
              style={{ borderColor: textColor + "20" }}
            >
              <span>{headings.length} sections</span>
              <div className="size-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
            </div>
          </div>

          {!isCollapsed && (
            <div
              onMouseDown={(e) => {
                e.preventDefault();
                setIsResizing(true);
              }}
              className="absolute top-0 right-0 w-1 h-full cursor-col-resize z-30 transition-colors hover:bg-white/20 group-hover:bg-white/10"
              style={{
                backgroundColor: isResizing ? textColor + "50" : "transparent",
              }}
            />
          )}
        </div>

        {/* Collapse Sidebar Button */}
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-40 p-2 rounded-r-lg bg-white/10 backdrop-blur-md border border-l-0 hover:bg-white/20 transition-all"
          style={{ borderColor: textColor + "33", color: textColor }}
        >
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>

        {/* Main Editor Area */}
        <div className="flex-1 flex flex-col bg-transparent overflow-hidden h-full relative">
          {!focusMode && (
            <div className="flex items-center gap-2 p-2 border-b border-white/10">
              {renamingId === activeDocId ? (
                <input
                  type="text"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={finishRename}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") finishRename();
                    if (e.key === "Escape") {
                      setRenamingId(null);
                      setRenameValue("");
                    }
                  }}
                  autoFocus
                  className="flex-1 px-3 py-1.5 bg-white/10 border border-white/20 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-white/30"
                  style={{ color: textColor }}
                />
              ) : (
                <div className="relative flex-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowDocDropdown(!showDocDropdown);
                    }}
                    className="w-full text-left px-3 py-1.5 bg-white/10 border border-white/20 rounded-lg text-sm flex justify-between items-center focus:outline-none focus:ring-2 focus:ring-white/30"
                    style={{ color: textColor }}
                  >
                    <span className="truncate">
                      {documents.find((d) => d.id === activeDocId)?.name ||
                        "Select Note"}
                    </span>
                    <ChevronDown
                      size={14}
                      className="shrink-0 ml-2 opacity-50"
                    />
                  </button>

                  {showDocDropdown && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowDocDropdown(false);
                        }}
                      />
                      <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900 border border-white/20 rounded-lg overflow-hidden z-50 shadow-xl max-h-60 overflow-y-auto">
                        {documents.map((doc) => (
                          <button
                            key={doc.id}
                            type="button"
                            className="w-full text-left px-3 py-2 text-sm hover:bg-white/10 transition-colors"
                            style={{
                              color: textColor,
                              backgroundColor:
                                doc.id === activeDocId
                                  ? "rgba(255,255,255,0.1)"
                                  : "transparent",
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveDocId(doc.id);
                              setShowDocDropdown(false);
                            }}
                          >
                            {doc.name}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={async () => {
                  const doc = documents.find((d) => d.id === activeDocId);
                  if (doc) {
                    if (electron?.setFocusable) {
                      await electron.setFocusable(true);
                    }
                    setRenamingId(activeDocId);
                    setRenameValue(doc.name);
                  }
                }}
                className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                title="Rename Document"
              >
                <Pen size={16} style={{ color: textColor }} />
              </button>

              <button
                type="button"
                onClick={() => {
                  const newDoc: NoteDocument = {
                    id: Date.now().toString(),
                    name: `Note ${documents.length + 1}`,
                    content: "",
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                  };
                  const updated = [...documents, newDoc];
                  setDocuments(updated);
                  setActiveDocId(newDoc.id);
                  localStorage.setItem(
                    "notes-documents",
                    JSON.stringify(updated)
                  );
                }}
                className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                title="New Document"
              >
                <Plus size={16} style={{ color: textColor }} />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (documents.length === 1) {
                    alert("Cannot delete the last document!");
                    return;
                  }
                  const updated = documents.filter((d) => d.id !== activeDocId);
                  setDocuments(updated);
                  setActiveDocId(updated[0].id);
                  localStorage.setItem(
                    "notes-documents",
                    JSON.stringify(updated)
                  );
                }}
                className="p-1.5 bg-white/10 hover:bg-red-500/20 rounded-lg transition-colors"
                title="Delete Document"
                disabled={documents.length === 1}
              >
                <Trash2
                  size={16}
                  style={{
                    color: documents.length === 1 ? textColor + "40" : textColor,
                  }}
                />
              </button>
            </div>
          )}

          {!focusMode && <NotesToolbar editor={editor} />}

          <div
            className="flex-1 overflow-y-auto p-8 pt-4 selection:bg-white/20 h-full scrollbar-thin scrollbar-thumb-white/10"
            onClick={async () => {
              if (!focusMode && electron?.setFocusable) {
                await electron.setFocusable(true);
                editor?.commands.focus();
              }
            }}
          >
            <EditorContent editor={editor} />
            <div className="h-40" />
          </div>

          <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity text-xs text-white/40 pointer-events-none">
            Saved locally
          </div>
        </div>
      </div>
    </div>
  );
}
