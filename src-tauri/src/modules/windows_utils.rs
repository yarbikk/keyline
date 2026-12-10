use crate::core::module_trait::CastModule;
use serde::Serialize;
use std::collections::HashMap;
use std::net::UdpSocket;
use tauri::AppHandle;

pub struct WindowsUtilsModule;

impl CastModule for WindowsUtilsModule {
    fn id(&self) -> &'static str {
        "windows-utilities"
    }

    fn name(&self) -> &'static str {
        "Windows Utilities"
    }

    fn version(&self) -> &'static str {
        "0.1.0"
    }

    fn init(&self, _app: &AppHandle) -> Result<(), String> {
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessSummary {
    pub name: String,
    pub count: usize,
    pub memory_kb: u64,
}

#[cfg(windows)]
fn shell_open(target: &str) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::iter::once;
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let open_w: Vec<u16> = OsStr::new("open").encode_wide().chain(once(0)).collect();
    let target_w: Vec<u16> = OsStr::new(target).encode_wide().chain(once(0)).collect();

    let res = unsafe {
        ShellExecuteW(
            HWND(std::ptr::null_mut()),
            PCWSTR(open_w.as_ptr()),
            PCWSTR(target_w.as_ptr()),
            PCWSTR::null(),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        )
    };

    if (res.0 as isize) > 32 {
        Ok(())
    } else {
        Err(format!(
            "Failed to open '{}' (ShellExecuteW code {})",
            target, res.0 as isize
        ))
    }
}

#[cfg(windows)]
fn run_hidden(program: &str, args: &[&str]) -> Result<Vec<u8>, String> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let out = Command::new(program)
        .args(args)
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|e| format!("Failed to execute {program}: {e}"))?;

    if out.status.success() {
        Ok(out.stdout)
    } else {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        Err(if err.is_empty() {
            format!("{program} exited with status {}", out.status)
        } else {
            err
        })
    }
}

#[cfg(windows)]
fn spawn_hidden(program: &str, args: &[&str]) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;

    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    Command::new(program)
        .args(args)
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Failed to launch {program}: {e}"))
}

#[cfg(windows)]
fn empty_recycle_bin() -> Result<String, String> {
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Shell::{
        SHEmptyRecycleBinW, SHERB_NOCONFIRMATION, SHERB_NOPROGRESSUI,
    };

    let _ = unsafe {
        SHEmptyRecycleBinW(
            HWND::default(),
            PCWSTR::null(),
            SHERB_NOCONFIRMATION | SHERB_NOPROGRESSUI,
        )
    };
    Ok("Recycle Bin emptied".to_string())
}

#[tauri::command]
pub fn winutils_run_action(action_id: String) -> Result<String, String> {
    #[cfg(windows)]
    {
        match action_id.as_str() {
            // Power & Session
            "lock" => {
                spawn_hidden("rundll32.exe", &["user32.dll,LockWorkStation"])?;
                Ok("Workstation locked".to_string())
            }
            "sleep" => {
                spawn_hidden("rundll32.exe", &["powrprof.dll,SetSuspendState", "0,1,0"])?;
                Ok("Entering sleep mode".to_string())
            }
            "restart-explorer" => {
                let _ = run_hidden("taskkill.exe", &["/F", "/IM", "explorer.exe"]);
                std::process::Command::new("explorer.exe")
                    .spawn()
                    .map_err(|e| format!("Failed to restart Explorer: {e}"))?;
                Ok("Explorer restarted".to_string())
            }
            "restart" => {
                spawn_hidden("shutdown.exe", &["/r", "/t", "0"])?;
                Ok("Restarting Windows".to_string())
            }
            "shutdown" => {
                spawn_hidden("shutdown.exe", &["/s", "/t", "0"])?;
                Ok("Shutting down Windows".to_string())
            }

            // System Tools
            "taskmgr" => {
                shell_open("taskmgr.exe")?;
                Ok("Opened Task Manager".to_string())
            }
            "devmgmt" => {
                shell_open("devmgmt.msc")?;
                Ok("Opened Device Manager".to_string())
            }
            "diskmgmt" => {
                shell_open("diskmgmt.msc")?;
                Ok("Opened Disk Management".to_string())
            }
            "services" => {
                shell_open("services.msc")?;
                Ok("Opened Services".to_string())
            }
            "regedit" => {
                shell_open("regedit.exe")?;
                Ok("Opened Registry Editor".to_string())
            }
            "resmon" => {
                shell_open("resmon.exe")?;
                Ok("Opened Resource Monitor".to_string())
            }
            "msinfo32" => {
                shell_open("msinfo32.exe")?;
                Ok("Opened System Information".to_string())
            }
            "env-vars" => {
                spawn_hidden("rundll32.exe", &["sysdm.cpl,EditEnvironmentVariables"])?;
                Ok("Opened Environment Variables".to_string())
            }
            "control" => {
                shell_open("control.exe")?;
                Ok("Opened Control Panel".to_string())
            }
            "settings" => {
                shell_open("ms-settings:")?;
                Ok("Opened Windows Settings".to_string())
            }
            "network" => {
                shell_open("ncpa.cpl")?;
                Ok("Opened Network Connections".to_string())
            }
            "sound" => {
                shell_open("mmsys.cpl")?;
                Ok("Opened Sound Settings".to_string())
            }
            "programs" => {
                shell_open("appwiz.cpl")?;
                Ok("Opened Programs and Features".to_string())
            }
            "snip" => {
                shell_open("ms-screenclip:")?;
                Ok("Opened Snipping Overlay".to_string())
            }

            // Quick Actions & Folders
            "empty-bin" => empty_recycle_bin(),
            "flush-dns" => {
                run_hidden("ipconfig.exe", &["/flushdns"])?;
                Ok("DNS cache flushed".to_string())
            }
            "open-appdata" => {
                let p = std::env::var("APPDATA")
                    .map_err(|_| "APPDATA environment variable is not set".to_string())?;
                shell_open(&p)?;
                Ok("Opened AppData Roaming".to_string())
            }
            "open-localappdata" => {
                let p = std::env::var("LOCALAPPDATA")
                    .map_err(|_| "LOCALAPPDATA environment variable is not set".to_string())?;
                shell_open(&p)?;
                Ok("Opened AppData Local".to_string())
            }
            "open-temp" => {
                let p = std::env::var("TEMP")
                    .map_err(|_| "TEMP environment variable is not set".to_string())?;
                shell_open(&p)?;
                Ok("Opened Temp folder".to_string())
            }
            "open-startup" => {
                shell_open("shell:startup")?;
                Ok("Opened Startup folder".to_string())
            }
            "open-hosts" => {
                shell_open(r"C:\Windows\System32\drivers\etc")?;
                Ok("Opened drivers/etc folder".to_string())
            }

            _ => Err(format!("Unknown Windows utility action: {action_id}")),
        }
    }

    #[cfg(not(windows))]
    {
        let _ = action_id;
        Err("Windows Utilities are only supported on Windows".to_string())
    }
}

#[tauri::command]
pub fn winutils_get_local_ip() -> String {
    let Ok(socket) = UdpSocket::bind("0.0.0.0:0") else {
        return "Unavailable".to_string();
    };
    if socket.connect("8.8.8.8:80").is_err() {
        return "Unavailable".to_string();
    }
    socket
        .local_addr()
        .map(|addr| addr.ip().to_string())
        .unwrap_or_else(|_| "Unavailable".to_string())
}

fn parse_csv_fields(line: &str) -> Vec<String> {
    let mut fields = Vec::new();
    let mut current = String::new();
    let mut in_quotes = false;
    let mut chars = line.chars().peekable();

    while let Some(ch) = chars.next() {
        if ch == '"' {
            if in_quotes && chars.peek() == Some(&'"') {
                current.push('"');
                chars.next();
            } else {
                in_quotes = !in_quotes;
            }
        } else if ch == ',' && !in_quotes {
            fields.push(current);
            current = String::new();
        } else {
            current.push(ch);
        }
    }
    fields.push(current);
    fields
}

#[tauri::command]
pub fn winutils_list_processes(query: String) -> Vec<ProcessSummary> {
    #[cfg(windows)]
    {
        let Ok(stdout) = run_hidden("tasklist.exe", &["/FO", "CSV", "/NH"]) else {
            return Vec::new();
        };

        let text = String::from_utf8_lossy(&stdout);
        let filter = query.trim().to_lowercase();
        let mut grouped: HashMap<String, (usize, u64)> = HashMap::new();

        for line in text.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            let fields = parse_csv_fields(trimmed);
            if fields.len() < 5 {
                continue;
            }
            let name = fields[0].trim().to_string();
            if name.is_empty() {
                continue;
            }
            if !filter.is_empty() && !name.to_lowercase().contains(&filter) {
                continue;
            }

            let mem_digits: String = fields[4].chars().filter(|c| c.is_ascii_digit()).collect();
            let mem_kb = mem_digits.parse::<u64>().unwrap_or(0);

            let entry = grouped.entry(name).or_insert((0, 0));
            entry.0 += 1;
            entry.1 = entry.1.saturating_add(mem_kb);
        }

        let mut list: Vec<ProcessSummary> = grouped
            .into_iter()
            .map(|(name, (count, memory_kb))| ProcessSummary {
                name,
                count,
                memory_kb,
            })
            .collect();

        list.sort_by(|a, b| b.memory_kb.cmp(&a.memory_kb).then_with(|| a.name.cmp(&b.name)));
        list.truncate(15);
        list
    }

    #[cfg(not(windows))]
    {
        let _ = query;
        Vec::new()
    }
}

#[tauri::command]
pub fn winutils_kill_process(name: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        let trimmed = name.trim();
        let valid = trimmed.len() >= 5
            && trimmed.to_lowercase().ends_with(".exe")
            && trimmed
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_' | ' '));

        if !valid {
            return Err(format!("Invalid process name '{trimmed}'"));
        }

        run_hidden("taskkill.exe", &["/F", "/IM", trimmed])?;
        Ok(())
    }

    #[cfg(not(windows))]
    {
        let _ = name;
        Err("Process termination is only supported on Windows".to_string())
    }
}

#[cfg(windows)]
fn shell_runas_cmd(trimmed_cmd: &str) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::iter::once;
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let verb_w: Vec<u16> = OsStr::new("runas").encode_wide().chain(once(0)).collect();
    let file_w: Vec<u16> = OsStr::new("cmd.exe").encode_wide().chain(once(0)).collect();
    let params = format!("/K {trimmed_cmd}");
    let params_w: Vec<u16> = OsStr::new(&params).encode_wide().chain(once(0)).collect();

    let res = unsafe {
        ShellExecuteW(
            HWND(std::ptr::null_mut()),
            PCWSTR(verb_w.as_ptr()),
            PCWSTR(file_w.as_ptr()),
            PCWSTR(params_w.as_ptr()),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        )
    };

    if (res.0 as isize) > 32 {
        Ok(())
    } else {
        Err(format!(
            "Failed to elevate command '{}' (ShellExecuteW code {})",
            trimmed_cmd, res.0 as isize
        ))
    }
}

#[cfg(windows)]
fn is_unquoted_fs_path_with_spaces(cmd: &str) -> bool {
    if cmd.starts_with('"') || !cmd.contains(' ') {
        return false;
    }
    let bytes = cmd.as_bytes();
    let has_drive = bytes.len() >= 3
        && bytes[0].is_ascii_alphabetic()
        && bytes[1] == b':'
        && (bytes[2] == b'\\' || bytes[2] == b'/');
    has_drive || cmd.starts_with("\\\\") || cmd.starts_with('%')
}

#[tauri::command]
pub fn winutils_run_cmd(command: String, mode: String) -> Result<String, String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;

        const CREATE_NEW_CONSOLE: u32 = 0x0000_0010;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;

        let trimmed = command.trim();
        if trimmed.is_empty() {
            return Err("Command cannot be empty".to_string());
        }

        match mode.as_str() {
            "terminal" => {
                Command::new("cmd.exe")
                    .raw_arg(format!("/K {trimmed}"))
                    .creation_flags(CREATE_NEW_CONSOLE)
                    .spawn()
                    .map_err(|e| format!("Failed to start CMD: {e}"))?;
                Ok(format!("Started in Command Prompt: {trimmed}"))
            }
            "silent" => {
                Command::new("cmd.exe")
                    .raw_arg(format!("/C {trimmed}"))
                    .creation_flags(CREATE_NO_WINDOW)
                    .spawn()
                    .map_err(|e| format!("Failed to run command silently: {e}"))?;
                Ok(format!("Executed silently: {trimmed}"))
            }
            "admin" => {
                shell_runas_cmd(trimmed)?;
                Ok(format!("Started as Administrator: {trimmed}"))
            }
            "shell" => {
                let arg = if is_unquoted_fs_path_with_spaces(trimmed) {
                    format!("\"{trimmed}\"")
                } else {
                    trimmed.to_string()
                };
                Command::new("cmd.exe")
                    .raw_arg(format!("/C start \"\" {arg}"))
                    .creation_flags(CREATE_NO_WINDOW)
                    .spawn()
                    .map_err(|e| format!("Failed to open via Windows shell: {e}"))?;
                Ok(format!("Launched: {trimmed}"))
            }
            _ => Err(format!("Unknown CMD execution mode: {mode}")),
        }
    }

    #[cfg(not(windows))]
    {
        let _ = (command, mode);
        Err("Windows CMD execution is only supported on Windows".to_string())
    }
}
