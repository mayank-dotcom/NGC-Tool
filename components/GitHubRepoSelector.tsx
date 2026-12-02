"use client";

import { useState, useEffect, useRef } from "react";
import { Github, ChevronDown, RefreshCw, LogOut } from "lucide-react";
import type { GitHubRepo } from "@/types/electron";

interface GitHubRepoSelectorProps {
  textColor: string;
  onRepoSelect: (repoUrl: string) => void;
  selectedRepo: string;
}

export function GitHubRepoSelector({
  textColor,
  onRepoSelect,
  selectedRepo,
}: GitHubRepoSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const checkAuth = async () => {
    const electron = window.electron;
    if (electron?.githubCheckAuth) {
      try {
        const res = await electron.githubCheckAuth();
        setIsAuthenticated(res.isAuthenticated);
        if (res.isAuthenticated) {
          fetchRepos();
        }
      } catch (err) {
        console.error("Auth check error:", err);
      }
    }
  };

  const fetchRepos = async () => {
    const electron = window.electron;
    if (electron?.githubGetRepos) {
      setIsLoadingRepos(true);
      try {
        const res = await electron.githubGetRepos();
        if (res.success && res.repos) {
          setRepos(res.repos);
        } else {
          console.error("Failed to fetch repos:", res.error);
          setIsAuthenticated(false);
        }
      } catch (err) {
        console.error("Fetch repos error:", err);
      } finally {
        setIsLoadingRepos(false);
      }
    }
  };

  const handleLogin = async () => {
    const electron = window.electron;
    if (!electron?.githubLogin) {
      alert("GitHub login is only available in the Electron app");
      return;
    }
    setIsLoggingIn(true);
    try {
      const res = await electron.githubLogin();
      if (res.success) {
        setIsAuthenticated(true);
        fetchRepos();
      }
    } catch (err) {
      console.error("Login error:", err);
      alert("GitHub login failed. Please try again.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    const electron = window.electron;
    if (electron?.githubLogout) {
      try {
        await electron.githubLogout();
        setIsAuthenticated(false);
        setRepos([]);
        onRepoSelect("");
      } catch (err) {
        console.error("Logout error:", err);
      }
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedRepoLabel = selectedRepo
    ? repos.find((r) => r.url === selectedRepo)?.name || "Selected Repository"
    : "Select Repository";

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => (isAuthenticated ? setIsOpen(!isOpen) : handleLogin())}
        disabled={isLoadingRepos || isLoggingIn}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        style={{ color: textColor }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Github size={16} />
          <span className="truncate text-sm">
            {isLoggingIn
              ? "Connecting to GitHub..."
              : isLoadingRepos
                ? "Loading repos..."
                : isAuthenticated
                  ? selectedRepoLabel
                  : "Sign in with GitHub"}
          </span>
        </div>
        {isAuthenticated && (
          <ChevronDown
            size={16}
            className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        )}
      </button>

      {isOpen && isAuthenticated && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-zinc-900/95 backdrop-blur-md rounded-lg border border-white/20 shadow-xl z-50 max-h-64 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
            <span className="text-xs text-white/60">Your Repositories</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fetchRepos();
                }}
                className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                title="Refresh"
              >
                <RefreshCw size={12} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLogout();
                }}
                className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-red-400 transition-colors"
                title="Logout"
              >
                <LogOut size={12} />
              </button>
            </div>
          </div>

          <div className="max-h-48 overflow-y-auto">
            {repos.length === 0 ? (
              <div className="px-3 py-4 text-center text-sm text-white/40">
                No repositories found
              </div>
            ) : (
              repos.map((repo) => (
                <button
                  key={repo.id}
                  type="button"
                  onClick={() => {
                    onRepoSelect(repo.url);
                    setIsOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left hover:bg-white/10 transition-colors flex items-center gap-2 ${
                    selectedRepo === repo.url ? "bg-white/10" : ""
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-white truncate">
                        {repo.name}
                      </span>
                      {repo.private && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-500/20 text-yellow-400">
                          Private
                        </span>
                      )}
                    </div>
                    {repo.description && (
                      <p className="text-xs text-white/40 truncate mt-0.5">
                        {repo.description}
                      </p>
                    )}
                  </div>
                  {selectedRepo === repo.url && (
                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
