import { ruToEn } from "../../core/utils/keyboardLayout";

export type CmdExecutionMode = "terminal" | "shell" | "silent" | "admin";

export interface CmdQueryMatch {
  command: string;
  tier: "explicit" | "known" | "fallback";
  defaultMode: "terminal" | "shell";
  score: number;
  dangerous: boolean;
  label: string;
}

const WINDOWS_EXECUTABLE_EXTS = new Set([
  "exe",
  "msc",
  "cpl",
  "bat",
  "cmd",
  "ps1",
  "lnk",
]);

const KNOWN_SHELL_TOOLS = new Set([
  "winver",
  "dxdiag",
  "mstsc",
  "notepad",
  "calc",
  "mspaint",
  "explorer",
  "charmap",
  "cleanmgr",
  "eventvwr",
  "perfmon",
  "msconfig",
  "resmon",
  "regedit",
  "taskmgr",
  "control",
  "cmd",
  "powershell",
  "pwsh",
  "wt",
  "code",
  "snippingtool",
  "osk",
  "magnify",
  "rstrui",
  "sndvol",
  "optionalfeatures",
]);

const KNOWN_CLI_COMMANDS = new Set([
  "ipconfig",
  "ping",
  "tracert",
  "pathping",
  "nslookup",
  "netstat",
  "arp",
  "route",
  "systeminfo",
  "whoami",
  "hostname",
  "ver",
  "tasklist",
  "taskkill",
  "sfc",
  "chkdsk",
  "dism",
  "winget",
  "choco",
  "scoop",
  "git",
  "npm",
  "npx",
  "node",
  "pnpm",
  "yarn",
  "bun",
  "deno",
  "python",
  "py",
  "pip",
  "uv",
  "cargo",
  "rustc",
  "go",
  "docker",
  "kubectl",
  "ssh",
  "scp",
  "curl",
  "wget",
  "wsl",
  "dir",
  "tree",
  "echo",
  "set",
  "where",
  "net",
  "netsh",
  "sc",
  "reg",
  "bcdedit",
  "diskpart",
  "powercfg",
  "gpupdate",
  "gpresult",
  "cipher",
  "attrib",
  "icacls",
  "robocopy",
  "xcopy",
  "mklink",
  "shutdown",
  "logoff",
  "start",
  "assoc",
  "ftype",
  "fsutil",
  "wmic",
  "certutil",
  "bitsadmin",
  "schtasks",
  "driverquery",
  "getmac",
  "quser",
  "qwinsta",
]);

const WEB_PREFIXES = new Set([
  "g",
  "г",
  "yt",
  "ют",
  "gh",
  "tr",
  "пер",
  "wiki",
  "вики",
  "ddg",
  "ya",
  "я",
]);

const PROCESS_KILL_PREFIXES = new Set(["kill", "убить", "процесс"]);

const CORE_BUILTIN_WORDS = new Set([
  "info",
  "about",
  "version",
  "guide",
  "help",
  "welcome",
  "modules",
  "extensions",
  "plugins",
  "settings",
]);

const DANGEROUS_CMD_REGEX =
  /\b(shutdown|format|diskpart|bcdedit|takeown)\b|\bcipher\s+\/w\b|\breg\s+delete\b|\b(del|erase)\b[^\n]*\/[sfq]|\b(rmdir|rd)\b[^\n]*\/s|\brm\s+-rf\b/i;

function isWindowsPathOrUri(value: string): boolean {
  if (/^[a-z]:[\\/]/i.test(value)) return true;
  if (value.startsWith("\\\\")) return true;
  if (/^%[a-z0-9_()-]+%/i.test(value)) return true;
  if (/^(shell|ms-settings|ms-screenclip):/i.test(value)) return true;
  return false;
}

function isUrlLike(value: string): boolean {
  if (/\s/.test(value)) return false;
  const candidate = /[а-яё]/i.test(value) ? ruToEn(value) : value;

  if (/^https?:\/\/\S+$/i.test(candidate)) return true;
  if (/^localhost(:\d{1,5})?(\/.*)?$/i.test(candidate)) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d{1,5})?(\/.*)?$/.test(candidate)) return true;

  const domainMatch = candidate.match(
    /^([a-z0-9-]+(?:\.[a-z0-9-]+)+)(:\d{1,5})?(\/.*)?$/i,
  );
  if (!domainMatch) return false;

  const tld = domainMatch[1].split(".").pop()?.toLowerCase() ?? "";
  if (WINDOWS_EXECUTABLE_EXTS.has(tld) && !domainMatch[3]) {
    return false;
  }
  return tld.length >= 2 && tld.length <= 10 && /^[a-z]+$/.test(tld);
}

function extractFirstToken(command: string): string {
  const trimmed = command.trim();
  if (trimmed.startsWith('"')) {
    const endQuote = trimmed.indexOf('"', 1);
    return endQuote > 1 ? trimmed.slice(1, endQuote) : trimmed.slice(1);
  }
  const spaceIdx = trimmed.search(/\s/);
  return spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx);
}

function resolveDefaultModeForCommand(command: string): {
  known: boolean;
  defaultMode: "terminal" | "shell";
} {
  if (isWindowsPathOrUri(command)) {
    return { known: true, defaultMode: "shell" };
  }

  const firstToken = extractFirstToken(command).toLowerCase();
  const baseName = firstToken.replace(/\.(exe|msc|cpl|bat|cmd|ps1|lnk)$/i, "");

  if (/\.(msc|cpl|lnk)$/i.test(firstToken) || KNOWN_SHELL_TOOLS.has(baseName)) {
    return { known: true, defaultMode: "shell" };
  }

  if (
    /\.(exe|bat|cmd|ps1)$/i.test(firstToken) ||
    KNOWN_CLI_COMMANDS.has(baseName)
  ) {
    return { known: true, defaultMode: "terminal" };
  }

  return { known: false, defaultMode: "terminal" };
}

function isDangerousCommand(command: string): boolean {
  return DANGEROUS_CMD_REGEX.test(command);
}

function buildExplicitMatch(rawCommand: string): CmdQueryMatch | null {
  const command = rawCommand.trim();
  if (!command) return null;
  const resolved = resolveDefaultModeForCommand(command);
  const mode = resolved.known && resolved.defaultMode === "shell" ? "shell" : "terminal";
  return {
    command,
    tier: "explicit",
    defaultMode: mode,
    score: 940,
    dangerous: isDangerousCommand(command),
    label: "Run CMD command",
  };
}

export function analyzeCmdQuery(query: string): CmdQueryMatch | null {
  const trimmed = query.trim();
  if (!trimmed) {
    return null;
  }

  // 1. Explicit prefix: "> cmd", "cmd ...", "cmd: ...", "кмд ..."
  if (trimmed.startsWith(">")) {
    return buildExplicitMatch(trimmed.slice(1));
  }
  const explicitPrefix = trimmed.match(/^(?:cmd|кмд)\s*:?\s+(.+)$/i);
  if (explicitPrefix) {
    return buildExplicitMatch(explicitPrefix[1]);
  }

  if (trimmed.length < 2) {
    return null;
  }

  const pathLike = isWindowsPathOrUri(trimmed);

  // 2. Exclusions when not explicitly invoked
  if (!pathLike) {
    if (isUrlLike(trimmed)) {
      return null;
    }

    const spaceIdx = trimmed.search(/\s+/);
    if (spaceIdx > 0) {
      const firstWord = trimmed.slice(0, spaceIdx).toLowerCase();
      if (WEB_PREFIXES.has(firstWord) || PROCESS_KILL_PREFIXES.has(firstWord)) {
        return null;
      }
    }

    // Pure math expressions (handled by utilities calculator)
    if (/^[\d\s+\-*/%^().,]+$/.test(trimmed)) {
      return null;
    }

    // Core built-in single-word commands
    if (CORE_BUILTIN_WORDS.has(trimmed.toLowerCase())) {
      return null;
    }

    // Non-path queries containing Cyrillic stay out of CMD fallback
    if (/[а-яё]/i.test(trimmed)) {
      return null;
    }
  }

  // 3. Known Windows commands / GUI tools / paths
  const resolved = resolveDefaultModeForCommand(trimmed);
  if (resolved.known) {
    return {
      command: trimmed,
      tier: "known",
      defaultMode: resolved.defaultMode,
      score: 830,
      dangerous: isDangerousCommand(trimmed),
      label:
        resolved.defaultMode === "shell"
          ? "Windows Run / Path"
          : "Windows CMD Command",
    };
  }

  // 4. Generic fallback for any unrecognized ASCII command
  return {
    command: trimmed,
    tier: "fallback",
    defaultMode: "terminal",
    score: 160,
    dangerous: isDangerousCommand(trimmed),
    label: "Run as Windows CMD",
  };
}
