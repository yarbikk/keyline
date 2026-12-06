pub fn apply_autostart(enabled: bool) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::ffi::OsStr;
        use std::iter::once;
        use std::os::windows::ffi::OsStrExt;
        use windows::core::PCWSTR;
        use windows::Win32::Foundation::{ERROR_FILE_NOT_FOUND, ERROR_SUCCESS};
        use windows::Win32::System::Registry::{
            RegCloseKey, RegDeleteValueW, RegOpenKeyExW, RegSetValueExW, HKEY, HKEY_CURRENT_USER,
            KEY_SET_VALUE, REG_SZ,
        };

        let subkey_w: Vec<u16> = OsStr::new(r"Software\Microsoft\Windows\CurrentVersion\Run")
            .encode_wide()
            .chain(once(0))
            .collect();
        let value_name_w: Vec<u16> = OsStr::new("Cast").encode_wide().chain(once(0)).collect();

        let mut hkey = HKEY::default();
        let open_res = unsafe {
            RegOpenKeyExW(
                HKEY_CURRENT_USER,
                PCWSTR(subkey_w.as_ptr()),
                0,
                KEY_SET_VALUE,
                &mut hkey,
            )
        };
        if open_res != ERROR_SUCCESS {
            return Err(format!(
                "Failed to open Windows Run registry key (code {})",
                open_res.0
            ));
        }

        let res = if enabled {
            let exe = match std::env::current_exe() {
                Ok(p) => p,
                Err(e) => {
                    unsafe {
                        let _ = RegCloseKey(hkey);
                    }
                    return Err(format!("Failed to locate executable path: {e}"));
                }
            };
            let cmd = format!("\"{}\"", exe.to_string_lossy());
            let cmd_w: Vec<u16> = OsStr::new(&cmd).encode_wide().chain(once(0)).collect();
            let bytes = unsafe {
                std::slice::from_raw_parts(cmd_w.as_ptr() as *const u8, cmd_w.len() * 2)
            };
            let set_res = unsafe {
                RegSetValueExW(
                    hkey,
                    PCWSTR(value_name_w.as_ptr()),
                    0,
                    REG_SZ,
                    Some(bytes),
                )
            };
            if set_res == ERROR_SUCCESS {
                Ok(())
            } else {
                Err(format!(
                    "Failed to save autostart registry entry (code {})",
                    set_res.0
                ))
            }
        } else {
            let del_res = unsafe { RegDeleteValueW(hkey, PCWSTR(value_name_w.as_ptr())) };
            if del_res == ERROR_SUCCESS || del_res == ERROR_FILE_NOT_FOUND {
                Ok(())
            } else {
                Err(format!(
                    "Failed to remove autostart registry entry (code {})",
                    del_res.0
                ))
            }
        };

        unsafe {
            let _ = RegCloseKey(hkey);
        }
        res
    }

    #[cfg(not(windows))]
    {
        let _ = enabled;
        Err("Autostart is only supported on Windows".to_string())
    }
}
