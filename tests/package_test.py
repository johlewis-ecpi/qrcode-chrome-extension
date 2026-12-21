import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

SPEC = importlib.util.spec_from_file_location('release_package', Path(__file__).resolve().parents[1] / 'scripts/package.py')
release = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(release)


class ReleaseBoundaryTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.old_root = release.ROOT
        self.addCleanup(setattr, release, 'ROOT', self.old_root)
        release.ROOT = Path(self.directory.name).resolve()
        (release.ROOT / 'manifest.json').write_text('{"version":"1.0.0"}')
        (release.ROOT / 'popup.html').write_text('<title>Test</title>')
        self.allowlist(['manifest.json', 'popup.html'])

    def allowlist(self, names):
        (release.ROOT / 'release-files.json').write_text(json.dumps(names))

    def test_reproducible_build_excludes_non_allowlisted_private_files(self):
        (release.ROOT / '.env').write_text('SYNTHETIC_FIXTURE_ONLY=not-a-credential')
        target = release.archive_path()
        release.build(target)
        original = target.read_bytes()
        release.build(target)
        self.assertEqual(original, target.read_bytes())
        release.verify(target)
        with zipfile.ZipFile(target) as archive:
            self.assertEqual(archive.namelist(), ['manifest.json', 'popup.html'])

    def test_added_archive_file_is_rejected(self):
        target = release.archive_path()
        release.build(target)
        with zipfile.ZipFile(target, 'a') as archive:
            archive.writestr('.env', 'SYNTHETIC_FIXTURE_ONLY')
        with self.assertRaises(ValueError):
            release.verify(target)

    def test_source_drift_is_rejected(self):
        target = release.archive_path()
        release.build(target)
        (release.ROOT / 'popup.html').write_text('unexpected change')
        with self.assertRaises(ValueError):
            release.verify(target)

    def test_covert_metadata_and_trailing_bytes_are_rejected(self):
        target = release.archive_path()
        release.build(target)
        with zipfile.ZipFile(target, 'a') as archive:
            archive.comment = b'SYNTHETIC_UNAPPROVED_METADATA'
        with self.assertRaises(ValueError):
            release.verify(target)
        release.build(target)
        with target.open('ab') as file:
            file.write(b'SYNTHETIC_UNAPPROVED_TRAILER')
        with self.assertRaises(ValueError):
            release.verify(target)

    def test_unsafe_allowlist_and_symlinks_are_rejected(self):
        for name in ['../outside', '/outside', 'a/../popup.html', 'a\\popup.html']:
            self.allowlist([name])
            with self.assertRaises(ValueError):
                release.release_files()
        (release.ROOT / 'linked.html').symlink_to(release.ROOT / 'popup.html')
        self.allowlist(['linked.html'])
        with self.assertRaises(ValueError):
            release.release_files()


if __name__ == '__main__':
    unittest.main()
