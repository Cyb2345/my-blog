"""Write a single-image Docker load archive with uncompressed layers for rsync."""
import gzip
import hashlib
import io
import json
import re
import sys
import tarfile
import tempfile


def add_bytes(archive, name, data):
    entry = tarfile.TarInfo(name)
    entry.size = len(data)
    archive.addfile(entry, io.BytesIO(data))


def normalize(source, destination, image):
    with tarfile.open(source) as src, tarfile.open(destination, "w") as out:
        # Containerd exports compressed blobs, classic Docker exports plain tar.
        manifest, = json.load(src.extractfile("manifest.json"))
        config = src.extractfile(manifest["Config"]).read()
        digest = hashlib.sha256(config).hexdigest()
        # Use the config digest, not the runner's platform/index image ID.
        if manifest["Config"] not in (digest + ".json", "blobs/sha256/" + digest):
            raise ValueError("Unexpected image config")
        config_name = digest + ".json"
        add_bytes(out, config_name, config)
        layers = []
        diff_ids = json.loads(config)["rootfs"]["diff_ids"]
        if len(diff_ids) != len(manifest["Layers"]):
            raise ValueError("Layer count mismatch")
        for path, diff_id in zip(manifest["Layers"], diff_ids):
            if not re.fullmatch("sha256:[0-9a-f]{64}", diff_id):
                raise ValueError("Invalid layer ID")
            name = diff_id.split(":")[1] + "/layer.tar"
            if name not in layers:
                with src.extractfile(path) as blob, tempfile.TemporaryFile() as plain:
                    stream = gzip.GzipFile(fileobj=blob) if blob.peek(2)[:2] == b"\x1f\x8b" else blob
                    checksum = hashlib.sha256()
                    while chunk := stream.read(1024 * 1024):
                        plain.write(chunk)
                        checksum.update(chunk)
                    if "sha256:" + checksum.hexdigest() != diff_id:
                        raise ValueError("Invalid or unsupported image layer: " + path)
                    entry = tarfile.TarInfo(name)
                    entry.size = plain.tell()
                    plain.seek(0)
                    out.addfile(entry, plain)
            layers.append(name)
        result = [{"Config": config_name, "RepoTags": [image], "Layers": layers}]
        add_bytes(out, "manifest.json", json.dumps(result).encode())
    return "sha256:" + digest


if __name__ == "__main__":
    print(normalize(*sys.argv[1:]))
