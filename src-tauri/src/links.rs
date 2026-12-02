//! Opening web pages in the system's browser.
//!
//! The app's own window only ever shows the bundle (the content security
//! policy in tauri.conf.json keeps it there), so a page outside it goes to
//! the person's default browser. Only the addresses listed here can be
//! opened: the page asks by address, and the system's opener would just as
//! happily start a program for a `file:` path or another app's protocol.
//! (`app/composables/pixelStitch/desktopHost.ts` is the page's side.)

use std::process::Command;

/// Where Save & Submit sends the learner once the PNG is saved.
const ALLOWED: &[&str] = &["https://studio.endlessstudios.com"];

pub fn is_allowed(url: &str) -> bool {
    ALLOWED.contains(&url)
}

// The system's own opener for an address, called directly so the shell needs
// no extra plugin for one fixed link.
#[cfg(windows)]
fn opener(url: &str) -> Command {
    // rundll32 is a windowed program, so no console flashes up the way it
    // would through `cmd /c start`.
    let mut command = Command::new("rundll32.exe");
    command.args(["url.dll,FileProtocolHandler", url]);
    command
}

#[cfg(target_os = "macos")]
fn opener(url: &str) -> Command {
    let mut command = Command::new("open");
    command.arg(url);
    command
}

#[cfg(all(unix, not(target_os = "macos")))]
fn opener(url: &str) -> Command {
    let mut command = Command::new("xdg-open");
    command.arg(url);
    command
}

/// Opens one of the allowed addresses in the default browser. Waits for the
/// opener to hand it over, so a missing opener comes back as an error the page
/// can show.
#[tauri::command]
pub async fn open_url(url: String) -> Result<(), String> {
    if !is_allowed(&url) {
        return Err(format!("not an address Pixel Stitch opens: {url}"));
    }
    tauri::async_runtime::spawn_blocking(move || {
        let status = opener(&url)
            .status()
            .map_err(|error| format!("couldn't open {url}: {error}"))?;
        if status.success() {
            Ok(())
        } else {
            Err(format!("couldn't open {url}: the opener exited with {status}"))
        }
    })
    .await
    .map_err(|error| error.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_studio_address_is_allowed() {
        assert!(is_allowed("https://studio.endlessstudios.com"));
    }

    #[test]
    fn anything_else_is_refused() {
        assert!(!is_allowed("https://studio.endlessstudios.com.example.com"));
        assert!(!is_allowed("https://studio.endlessstudios.com/../evil"));
        assert!(!is_allowed("http://studio.endlessstudios.com"));
        assert!(!is_allowed("file:///C:/Windows/System32/calc.exe"));
        assert!(!is_allowed("ms-settings:"));
        assert!(!is_allowed(""));
    }
}
