use crate::platform::volumes::{self, Volume};
use std::process::{Command, Stdio};

pub fn eject(mount_point: &str) -> Result<(), String> {
    let volume = volumes::find_ejectable(mount_point)
        .ok_or_else(|| "This drive is not removable, so it cannot be ejected.".to_string())?;
    flush_pending_writes();
    platform_eject(&volume)
}

fn flush_pending_writes() {
    #[cfg(not(target_os = "windows"))]
    let _ = run("sync", &[]);
}

fn run(program: &str, args: &[&str]) -> Result<(), String> {
    let output = Command::new(program)
        .args(args)
        .stdin(Stdio::null())
        .output()
        .map_err(|error| format!("{program}: {error}"))?;
    if output.status.success() {
        return Ok(());
    }
    let message = String::from_utf8_lossy(&output.stderr).trim().to_string();
    Err(if message.is_empty() {
        format!("{program} could not eject this drive.")
    } else {
        message
    })
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn report(errors: Vec<String>) -> String {
    errors
        .into_iter()
        .next()
        .unwrap_or_else(|| "No tool for ejecting drives was found.".into())
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
fn platform_eject(volume: &Volume) -> Result<(), String> {
    let mut errors = Vec::new();
    if volume.name.starts_with("/dev/") {
        match run(
            "udisksctl",
            &["unmount", "--no-user-interaction", "-b", &volume.name],
        ) {
            Ok(()) => {
                let _ = run(
                    "udisksctl",
                    &["power-off", "--no-user-interaction", "-b", &volume.name],
                );
                return Ok(());
            }
            Err(error) => errors.push(error),
        }
    }
    for (program, args) in [
        ("gio", vec!["mount", "-e", volume.mount_point.as_str()]),
        ("udiskie-umount", vec![volume.mount_point.as_str()]),
        ("umount", vec![volume.mount_point.as_str()]),
    ] {
        match run(program, &args) {
            Ok(()) => return Ok(()),
            Err(error) => errors.push(error),
        }
    }
    Err(report(errors))
}

#[cfg(target_os = "macos")]
fn platform_eject(volume: &Volume) -> Result<(), String> {
    run("diskutil", &["eject", &volume.mount_point])
}

#[cfg(target_os = "windows")]
fn platform_eject(volume: &Volume) -> Result<(), String> {
    let letter = drive_letter(&volume.mount_point)
        .ok_or_else(|| "Only whole drives can be ejected.".to_string())?;
    run(
        "powershell.exe",
        &[
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            &format!(
                "(New-Object -comObject Shell.Application).NameSpace(17).ParseName('{letter}:').InvokeVerb('Eject')"
            ),
        ],
    )
}

#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn drive_letter(mount_point: &str) -> Option<char> {
    let trimmed = mount_point.trim_end_matches(['\\', '/']);
    let mut characters = trimmed.chars();
    let letter = characters.next()?;
    if !letter.is_ascii_alphabetic()
        || characters.next() != Some(':')
        || characters.next().is_some()
    {
        return None;
    }
    Some(letter.to_ascii_uppercase())
}

#[cfg(test)]
mod tests {
    use super::{drive_letter, eject};

    #[test]
    fn refuses_paths_that_are_not_removable_drives() {
        for path in ["/", "/home", "/etc/passwd", "", "/media/user/; rm -rf /"] {
            assert!(eject(path).is_err(), "{path}");
        }
    }

    #[test]
    fn accepts_only_plain_drive_letters() {
        assert_eq!(drive_letter("E:\\"), Some('E'));
        assert_eq!(drive_letter("e:"), Some('E'));
        for value in [
            "E:\\folder",
            "C:\\Users",
            "\\\\server\\share",
            "'); calc.exe; ('",
            "",
            "1:",
        ] {
            assert_eq!(drive_letter(value), None, "{value}");
        }
    }
}
