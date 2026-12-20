"""Exercise normalize-image.py through its CLI without a Docker daemon."""
import gzip
import io
import json
import subprocess
import sys
import tarfile
import tempfile
import unittest
from hashlib import sha256
from pathlib import Path


SCRIPT = Path(__file__).with_name("normalize-image.py")
IMAGE = "example/blog:test"


def add_file(archive, name, data):
    entry = tarfile.TarInfo(name)
    entry.size = len(data)
    archive.addfile(entry, io.BytesIO(data))


class NormalizeImageTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.source = Path(tmp.name) / "save.tar"
        self.output = Path(tmp.name) / "load.tar"

        buffer = io.BytesIO()
        with tarfile.open(fileobj=buffer, mode="w") as layer:
            add_file(layer, "hello.txt", b"hello\n")
        self.layer = buffer.getvalue()
        self.diff_id = sha256(self.layer).hexdigest()
        self.config = json.dumps({
            "rootfs": {"type": "layers", "diff_ids": ["sha256:" + self.diff_id]}
        }).encode()
        self.digest = sha256(self.config).hexdigest()

    def write_save(self, compressed):
        if compressed:
            blob = gzip.compress(self.layer, mtime=0)
            config_path = "blobs/sha256/" + self.digest
            layer_path = "blobs/sha256/" + sha256(blob).hexdigest()
        else:
            blob = self.layer
            config_path = self.digest + ".json"
            layer_path = "original/layer.tar"
        manifest = [{
            "Config": config_path,
            "RepoTags": ["original:latest"],
            "Layers": [layer_path],
        }]
        with tarfile.open(self.source, "w") as archive:
            add_file(archive, "manifest.json", json.dumps(manifest).encode())
            add_file(archive, config_path, self.config)
            add_file(archive, layer_path, blob)

    def normalize(self):
        return subprocess.run(
            [sys.executable, SCRIPT, self.source, self.output, IMAGE],
            capture_output=True, text=True,
        )

    def check_output(self):
        result = self.normalize()
        self.assertEqual(result.stdout.strip(), "sha256:" + self.digest, result.stderr)
        self.assertEqual(result.returncode, 0, result.stderr)
        config = self.digest + ".json"
        layer = self.diff_id + "/layer.tar"
        with tarfile.open(self.output, "r:") as archive:
            self.assertCountEqual(archive.getnames(), ["manifest.json", config, layer])
            self.assertEqual(json.load(archive.extractfile("manifest.json")), [
                {"Config": config, "RepoTags": [IMAGE], "Layers": [layer]}
            ])
            self.assertEqual(archive.extractfile(config).read(), self.config)
            self.assertEqual(archive.extractfile(layer).read(), self.layer)

    def test_gzip_layer(self):
        self.write_save(compressed=True)
        self.check_output()

    def test_uncompressed_layer(self):
        self.write_save(compressed=False)
        self.check_output()

    def test_rejects_damaged_layer(self):
        self.layer += b"broken"
        self.write_save(compressed=True)
        result = self.normalize()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Invalid or unsupported image layer", result.stderr)

    def test_rejects_wrong_config_id(self):
        self.digest = "0" * 64
        self.write_save(compressed=False)
        result = self.normalize()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Unexpected image config", result.stderr)


if __name__ == "__main__":
    unittest.main()
