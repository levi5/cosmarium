use crate::platform::paths::validate_name;
use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
use std::fs::{File, OpenOptions};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use zip::{write::SimpleFileOptions, ZipArchive, ZipWriter};

const MAX_ENTRIES: usize = 100_000;
const MAX_EXTRACTED_BYTES: u64 = 20 * 1024 * 1024 * 1024;
const MAX_NESTING: usize = 128;
const SUPPORTED_FORMATS: &str = "Use a .zip, .tar, .tar.gz or .tgz file name.";

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Format {
    Zip,
    Tar,
    TarGz,
}

fn format_of(name: &str) -> Option<Format> {
    let lower = name.to_lowercase();
    if lower.ends_with(".zip") {
        Some(Format::Zip)
    } else if lower.ends_with(".tar.gz") || lower.ends_with(".tgz") {
        Some(Format::TarGz)
    } else if lower.ends_with(".tar") {
        Some(Format::Tar)
    } else {
        None
    }
}

enum ArchiveWriter {
    Zip(Box<ZipWriter<File>>),
    Tar(Box<tar::Builder<Box<dyn Write>>>),
}

impl ArchiveWriter {
    fn create(format: Format, output: File) -> Self {
        match format {
            Format::Zip => ArchiveWriter::Zip(Box::new(ZipWriter::new(output))),
            Format::Tar => ArchiveWriter::Tar(Box::new(tar::Builder::new(
                Box::new(output) as Box<dyn Write>
            ))),
            Format::TarGz => ArchiveWriter::Tar(Box::new(tar::Builder::new(
                Box::new(GzEncoder::new(output, Compression::default())) as Box<dyn Write>,
            ))),
        }
    }

    fn add_directory(&mut self, name: &str, path: &Path) -> Result<(), String> {
        match self {
            ArchiveWriter::Zip(writer) => writer
                .add_directory(format!("{name}/"), zip_options())
                .map_err(|error| error.to_string()),
            ArchiveWriter::Tar(builder) => builder
                .append_dir(name, path)
                .map_err(|error| error.to_string()),
        }
    }

    fn add_file(&mut self, name: &str, path: &Path) -> Result<(), String> {
        match self {
            ArchiveWriter::Zip(writer) => {
                writer
                    .start_file(name, zip_options())
                    .map_err(|error| error.to_string())?;
                let mut input = File::open(path).map_err(|error| error.to_string())?;
                std::io::copy(&mut input, writer.as_mut()).map_err(|error| error.to_string())?;
                Ok(())
            }
            ArchiveWriter::Tar(builder) => {
                let mut input = File::open(path).map_err(|error| error.to_string())?;
                builder
                    .append_file(name, &mut input)
                    .map_err(|error| error.to_string())
            }
        }
    }

    fn finish(self) -> Result<(), String> {
        match self {
            ArchiveWriter::Zip(writer) => writer.finish().map(|_| ()).map_err(stringify),
            ArchiveWriter::Tar(mut builder) => {
                builder.finish().map_err(stringify)?;
                let mut inner = builder.into_inner().map_err(stringify)?;
                inner.flush().map_err(stringify)
            }
        }
    }
}

fn stringify(error: impl std::fmt::Display) -> String {
    error.to_string()
}

fn zip_options() -> SimpleFileOptions {
    SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated)
}

fn add_path(
    writer: &mut ArchiveWriter,
    path: &Path,
    base: &Path,
    count: &mut usize,
) -> Result<(), String> {
    *count += 1;
    if *count > MAX_ENTRIES {
        return Err("Too many archive entries.".into());
    }
    let metadata = path.symlink_metadata().map_err(stringify)?;
    if metadata.file_type().is_symlink() {
        return Err("Symbolic links are not supported in archives.".into());
    }
    let relative = path.strip_prefix(base).map_err(stringify)?;
    if relative.components().count() > MAX_NESTING {
        return Err("The folder nesting exceeds the archive limit (128 levels).".into());
    }
    let name = relative
        .to_str()
        .ok_or("The archive requires UTF-8 file names.")?
        .replace('\\', "/");
    if metadata.is_dir() {
        writer.add_directory(&name, path)?;
        for entry in std::fs::read_dir(path).map_err(stringify)? {
            add_path(writer, &entry.map_err(stringify)?.path(), base, count)?;
        }
    } else if metadata.is_file() {
        writer.add_file(&name, path)?;
    } else {
        return Err("Only regular files and folders can be archived.".into());
    }
    Ok(())
}

pub fn compress(sources: &[String], destination: &str, name: &str) -> Result<String, String> {
    if sources.is_empty() {
        return Err("Nothing selected.".into());
    }
    let directory = std::fs::canonicalize(destination).map_err(stringify)?;
    let name = validate_name(name)?;
    let format = format_of(&name).ok_or(SUPPORTED_FORMATS)?;
    let target = directory.join(name);
    let mut paths = Vec::new();
    let mut names = std::collections::HashSet::new();
    for source in sources {
        if std::fs::symlink_metadata(source)
            .map_err(stringify)?
            .file_type()
            .is_symlink()
        {
            return Err("Symbolic links are not supported in archives.".into());
        }
        let path = std::fs::canonicalize(source).map_err(stringify)?;
        if path.is_dir() && target.starts_with(&path) {
            return Err("The archive cannot be created inside a selected folder.".into());
        }
        if !names.insert(
            path.file_name()
                .ok_or("Cannot archive a root folder.")?
                .to_os_string(),
        ) {
            return Err("Selected items have duplicate names.".into());
        }
        paths.push(path);
    }
    let output = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&target)
        .map_err(stringify)?;
    let result = (|| {
        let mut writer = ArchiveWriter::create(format, output);
        let mut count = 0;
        for path in paths {
            add_path(
                &mut writer,
                &path,
                path.parent().ok_or("Invalid parent.")?,
                &mut count,
            )?;
        }
        writer.finish()?;
        Ok(target.to_string_lossy().into_owned())
    })();
    if result.is_err() {
        let _ = std::fs::remove_file(&target);
    }
    result
}

fn safe_relative_path(relative: &Path) -> Result<PathBuf, String> {
    if relative.components().count() > MAX_NESTING {
        return Err("The archive nesting exceeds the extraction limit (128 levels).".into());
    }
    let mut safe = PathBuf::new();
    for component in relative.components() {
        match component {
            Component::Normal(part) => {
                validate_name(
                    part.to_str()
                        .ok_or("The archive requires UTF-8 file names.")?,
                )?;
                safe.push(part);
            }
            Component::CurDir => {}
            _ => return Err("Unsafe archive path.".into()),
        }
    }
    if safe.as_os_str().is_empty() {
        return Err("Unsafe archive path.".into());
    }
    Ok(safe)
}

fn write_entry(output: &Path, reader: &mut impl Read, total: &mut u64) -> Result<(), String> {
    if let Some(parent) = output.parent() {
        std::fs::create_dir_all(parent).map_err(stringify)?;
    }
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(output)
        .map_err(stringify)?;
    let remaining = MAX_EXTRACTED_BYTES.saturating_sub(*total);
    let bytes = std::io::copy(&mut reader.take(remaining.saturating_add(1)), &mut file)
        .map_err(stringify)?;
    *total = total.saturating_add(bytes);
    if *total > MAX_EXTRACTED_BYTES {
        return Err("The archive exceeds the extraction limit (20 GiB).".into());
    }
    file.flush().map_err(stringify)
}

fn extract_zip(source: &str, target: &Path) -> Result<(), String> {
    let input = File::open(source).map_err(stringify)?;
    let mut archive = ZipArchive::new(input).map_err(stringify)?;
    if archive.len() > MAX_ENTRIES {
        return Err("Too many archive entries.".into());
    }
    let mut total = 0_u64;
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).map_err(stringify)?;
        if entry.is_symlink() {
            return Err("Symbolic links are not allowed in archives.".into());
        }
        let relative = safe_relative_path(&entry.enclosed_name().ok_or("Unsafe archive path.")?)?;
        let output = target.join(relative);
        if entry.is_dir() {
            std::fs::create_dir_all(&output).map_err(stringify)?;
            continue;
        }
        write_entry(&output, &mut entry, &mut total)?;
    }
    Ok(())
}

fn extract_tar(reader: impl Read, target: &Path) -> Result<(), String> {
    let mut archive = tar::Archive::new(reader);
    let mut total = 0_u64;
    let mut count = 0_usize;
    for entry in archive.entries().map_err(stringify)? {
        let mut entry = entry.map_err(stringify)?;
        count += 1;
        if count > MAX_ENTRIES {
            return Err("Too many archive entries.".into());
        }
        let kind = entry.header().entry_type();
        if !kind.is_file() && !kind.is_dir() {
            return Err("Only regular files and folders can be extracted.".into());
        }
        let relative = safe_relative_path(&entry.path().map_err(stringify)?)?;
        let output = target.join(relative);
        if kind.is_dir() {
            std::fs::create_dir_all(&output).map_err(stringify)?;
            continue;
        }
        write_entry(&output, &mut entry, &mut total)?;
    }
    Ok(())
}

pub fn extract(source: &str, destination: &str, name: &str) -> Result<String, String> {
    let format = format_of(source).ok_or(SUPPORTED_FORMATS)?;
    let directory = std::fs::canonicalize(destination).map_err(stringify)?;
    let target = directory.join(validate_name(name)?);
    std::fs::create_dir(&target).map_err(stringify)?;
    let result = (|| {
        match format {
            Format::Zip => extract_zip(source, &target)?,
            Format::Tar => extract_tar(File::open(source).map_err(stringify)?, &target)?,
            Format::TarGz => extract_tar(
                GzDecoder::new(File::open(source).map_err(stringify)?),
                &target,
            )?,
        }
        Ok(target.to_string_lossy().into_owned())
    })();
    if result.is_err() {
        let _ = std::fs::remove_dir_all(&target);
    }
    result
}
