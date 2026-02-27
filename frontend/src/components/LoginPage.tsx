"use client";

import { useEffect, useRef, useState } from "react";
import { apiPost } from "@/lib/api";
import { Input, Button } from "@/design-system";

type Mode = "signin" | "register";

export function LoginPage({ onLogin }: { onLogin: (username: string) => void }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const switchTimerRef = useRef<ReturnType<typeof setTimeout>>(null);

  useEffect(() => {
    return () => {
      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    };
  }, []);

  const resetForm = () => {
    setUsername("");
    setPassword("");
    setConfirmPassword("");
    setError("");
    setSuccess("");
  };

  const switchMode = (newMode: Mode) => {
    resetForm();
    setMode(newMode);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      const res = await apiPost("/api/login", { username, password });
      if (res.ok) {
        const data = await res.json();
        onLogin(data.username);
      } else {
        setError("Invalid username or password");
      }
    } catch {
      setError("Connection error. Please try again.");
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    try {
      const res = await apiPost("/api/register", { username, password });
      if (res.ok) {
        setSuccess("Account created! You can now sign in.");
        setPassword("");
        setConfirmPassword("");
        switchTimerRef.current = setTimeout(() => switchMode("signin"), 1500);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.detail || "Registration failed");
      }
    } catch {
      setError("Connection error. Please try again.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--surface)]">
      <div className="w-full max-w-md rounded-3xl border border-[var(--stroke)] bg-white p-8 shadow-[var(--elevation-4)]">
        <h1 className="font-display text-3xl font-semibold text-[var(--navy-dark)]">
          Kanban Studio
        </h1>
        <p className="mt-2 text-sm text-[var(--gray-text)]">
          {mode === "signin" ? "Sign in to continue" : "Create a new account"}
        </p>

        {/* Tabs */}
        <div className="mt-6 flex rounded-xl border border-[var(--stroke)] bg-[var(--surface)] p-1">
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className={`flex-1 rounded-lg py-2.5 text-xs font-semibold uppercase tracking-wide transition-all duration-200 ${
              mode === "signin"
                ? "bg-[var(--secondary-purple)] text-white shadow-[var(--elevation-1)]"
                : "text-[var(--gray-text)] hover:text-[var(--navy-dark)]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => switchMode("register")}
            className={`flex-1 rounded-lg py-2.5 text-xs font-semibold uppercase tracking-wide transition-all duration-200 ${
              mode === "register"
                ? "bg-[var(--secondary-purple)] text-white shadow-[var(--elevation-1)]"
                : "text-[var(--gray-text)] hover:text-[var(--navy-dark)]"
            }`}
          >
            Register
          </button>
        </div>

        {mode === "signin" ? (
          <form onSubmit={handleSignIn} className="mt-6 flex flex-col gap-4">
            <Input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <Input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {error && (
              <p className="text-sm text-red-600" data-testid="login-error">{error}</p>
            )}
            {success && (
              <p className="text-sm text-green-600">{success}</p>
            )}
            <Button
              type="submit"
              variant="filled"
              color="secondary"
              size="large"
              fullWidth
            >
              Sign in
            </Button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="mt-6 flex flex-col gap-4">
            <Input
              type="text"
              placeholder="Username (3-30 characters)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              minLength={3}
              maxLength={30}
            />
            <Input
              type="password"
              placeholder="Password (min 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
            <Input
              type="password"
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={6}
            />
            {error && (
              <p className="text-sm text-red-600" data-testid="register-error">{error}</p>
            )}
            {success && (
              <p className="text-sm text-green-600">{success}</p>
            )}
            <Button
              type="submit"
              variant="filled"
              color="secondary"
              size="large"
              fullWidth
            >
              Create account
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
