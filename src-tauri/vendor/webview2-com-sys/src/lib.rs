pub(crate) mod webview2_dynamic {
    use core::ffi::c_void;
    use std::path::PathBuf;
    use std::sync::OnceLock;

    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryW(lpLibFileName: *const u16) -> *mut c_void;
        fn GetProcAddress(hModule: *mut c_void, lpProcName: *const u8) -> *const c_void;
    }

    #[cfg(target_arch = "x86_64")]
    static EMBEDDED_DLL: &[u8] = include_bytes!("../x64/WebView2Loader.dll");
    #[cfg(target_arch = "x86")]
    static EMBEDDED_DLL: &[u8] = include_bytes!("../x86/WebView2Loader.dll");
    #[cfg(target_arch = "aarch64")]
    static EMBEDDED_DLL: &[u8] = include_bytes!("../arm64/WebView2Loader.dll");

    static MODULE_HANDLE: OnceLock<usize> = OnceLock::new();

    fn ensure_loaded() -> *mut c_void {
        let addr = *MODULE_HANDLE.get_or_init(|| {
            let base_dir = std::env::var_os("LOCALAPPDATA")
                .map(PathBuf::from)
                .unwrap_or_else(std::env::temp_dir)
                .join("Hypercast");
            let _ = std::fs::create_dir_all(&base_dir);
            let dll_path = base_dir.join("WebView2Loader.dll");

            let needs_write = match std::fs::metadata(&dll_path) {
                Ok(meta) => meta.len() != EMBEDDED_DLL.len() as u64,
                Err(_) => true,
            };
            if needs_write {
                let _ = std::fs::write(&dll_path, EMBEDDED_DLL);
            }

            let wide: Vec<u16> = dll_path
                .to_string_lossy()
                .encode_utf16()
                .chain(core::iter::once(0))
                .collect();
            let h = unsafe { LoadLibraryW(wide.as_ptr()) };
            if !h.is_null() {
                return h as usize;
            }

            let fallback: Vec<u16> = "WebView2Loader.dll"
                .encode_utf16()
                .chain(core::iter::once(0))
                .collect();
            unsafe { LoadLibraryW(fallback.as_ptr()) as usize }
        });
        addr as *mut c_void
    }

    pub unsafe fn get_proc(name_with_nul: &str) -> Option<*const c_void> {
        let h = ensure_loaded();
        if h.is_null() {
            return None;
        }
        let p = GetProcAddress(h, name_with_nul.as_ptr());
        if p.is_null() {
            None
        } else {
            Some(p)
        }
    }
}

#[allow(
    non_snake_case,
    non_upper_case_globals,
    non_camel_case_types,
    dead_code,
    clippy::all
)]
pub mod Microsoft {
    pub mod Web {
        pub mod WebView2 {
            pub mod Win32 {
                mod windows_core {
                    macro_rules! link_webview2 {
                        ($library:literal $abi:literal fn $name:ident ($($arg:ident : $arg_ty:ty),* $(,)?) -> $ret:ty) => (
                            #[inline]
                            pub unsafe fn $name($($arg: $arg_ty),*) -> $ret {
                                let Some(ptr) = crate::webview2_dynamic::get_proc(concat!(stringify!($name), "\0")) else {
                                    return windows_core::HRESULT(-2147467259i32);
                                };
                                let f: unsafe extern $abi fn($($arg_ty),*) -> $ret = core::mem::transmute(ptr);
                                f($($arg),*)
                            }
                        )
                    }

                    pub(crate) use ::windows_core::*;
                    pub(crate) use link_webview2 as link;
                }

                include!("bindings.rs");
            }
        }
    }
}

pub mod declared_interfaces;

#[cfg(test)]
mod test {
    use windows_core::w;

    use crate::Microsoft::Web::WebView2::Win32::*;

    #[test]
    fn compare_eq() {
        let mut result = 1;
        unsafe { CompareBrowserVersions(w!("1.0.0"), w!("1.0.0"), &mut result) }.unwrap();
        assert_eq!(0, result);
    }

    #[test]
    fn compare_lt() {
        let mut result = 0;
        unsafe { CompareBrowserVersions(w!("1.0.0"), w!("1.0.1"), &mut result) }.unwrap();
        assert_eq!(-1, result);
    }

    #[test]
    fn compare_gt() {
        let mut result = 0;
        unsafe { CompareBrowserVersions(w!("2.0.0"), w!("1.0.1"), &mut result) }.unwrap();
        assert_eq!(1, result);
    }
}
