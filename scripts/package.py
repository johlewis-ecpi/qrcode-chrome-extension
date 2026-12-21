"""Build and verify a deterministic ZIP from the reviewed release allowlist."""
import argparse
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import stat
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def release_files():
    names = json.loads((ROOT / 'release-files.json').read_text())
    if not isinstance(names, list) or not names or len(set(names)) != len(names):
        raise ValueError('Release allowlist must contain unique file paths')
    for name in names:
        path = PurePosixPath(name)
        if path.is_absolute() or '..' in path.parts or '\\' in name or str(path) != name:
            raise ValueError('Unsafe release path')
        source = ROOT / name
        if not source.is_file() or any(part.is_symlink() for part in [source, *source.parents]):
            raise ValueError(f'Release input is missing or symlinked: {name}')
        source.resolve().relative_to(ROOT)
    return sorted(names)


def archive_path():
    version = json.loads((ROOT / 'manifest.json').read_text())['version']
    if not isinstance(version, str) or not all(c.isdigit() or c == '.' for c in version):
        raise ValueError('Invalid manifest version')
    return ROOT / 'output' / f'page-qr-{version}.zip'


def archive_bytes():
    buffer = io.BytesIO()
    # Stored entries avoid differences between zlib versions on CI and laptops.
    with zipfile.ZipFile(buffer, 'w', compression=zipfile.ZIP_STORED) as archive:
        for name in release_files():
            entry = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = (stat.S_IFREG | 0o644) << 16
            archive.writestr(entry, (ROOT / name).read_bytes())
    return buffer.getvalue()


def build(destination):
    if destination.parent.is_symlink() or destination.is_symlink():
        raise ValueError('Release output must not be a symlink')
    destination.parent.mkdir(exist_ok=True)
    destination.write_bytes(archive_bytes())


def verify(destination):
    with zipfile.ZipFile(destination) as archive:
        if archive.namelist() != release_files() or archive.testzip() is not None:
            raise ValueError('Release ZIP inventory or integrity mismatch')
        for entry in archive.infolist():
            if entry.date_time != (2026, 1, 1, 0, 0, 0) or entry.compress_type != zipfile.ZIP_STORED:
                raise ValueError('Release ZIP metadata mismatch')
            if archive.read(entry) != (ROOT / entry.filename).read_bytes():
                raise ValueError(f'Release ZIP source mismatch: {entry.filename}')
    # This also rejects covert ZIP comments, extra fields, changed modes and
    # trailing bytes that a normal archive-content comparison would miss.
    if destination.read_bytes() != archive_bytes():
        raise ValueError('Release ZIP is not the deterministic source archive')
    return hashlib.sha256(destination.read_bytes()).hexdigest()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    output = archive_path()
    if not args.verify:
        build(output)
    digest = verify(output)
    checksum = output.with_suffix('.zip.sha256')
    if checksum.is_symlink():
        raise ValueError('Release checksum must not be a symlink')
    expected = f'{digest}  {output.name}\n'
    if args.verify:
        if checksum.read_text() != expected:
            raise ValueError('Release checksum file mismatch')
    else:
        checksum.write_text(expected)
    print(f'Verified {output.name}: {len(release_files())} files; SHA256 {digest}')
