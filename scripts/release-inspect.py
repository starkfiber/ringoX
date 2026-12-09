"""Inspect exported single-app ZIP/IPA metadata without extracting it."""
import hashlib
import json
import plistlib
import re
import sys
import zipfile

with zipfile.ZipFile(sys.argv[1]) as archive:
    names = archive.namelist()
    if len(names) > 100000 or len(set(names)) != len(names):
        raise ValueError("Duplicate or excessive archive entries")
    if any(name.startswith("/") or "\\" in name or ".." in name.split("/") for name in names):
        raise ValueError("Unsafe archive paths")
    manifest = [name for name in names if re.fullmatch(
        r"(?:Payload/[^/]+\.app/Info\.plist|[^/]+\.app/Contents/Info\.plist)", name)]
    if len(manifest) != 1 or archive.getinfo(manifest[0]).file_size > 262144:
        raise ValueError("Expected one bounded app Info.plist")
    p = plistlib.loads(archive.read(manifest[0]))
    ios = manifest[0].startswith("Payload/")
    root = manifest[0].rsplit("/", 1)[0] + "/"
    signed = root + "_CodeSignature/CodeResources" in names
    executable = p.get("CFBundleExecutable", "")
    if not re.fullmatch(r"[A-Za-z0-9_.-]{1,128}", executable) or executable in (".", ".."):
        raise ValueError("Invalid executable name")
    executable_path = root + ("" if ios else "MacOS/") + executable
    if executable_path not in names or archive.getinfo(executable_path).file_size > 512 * 1024**2:
        raise ValueError("Missing or oversized executable")

    def digest(entry):
        value = hashlib.sha256()
        with archive.open(entry) as input_file:
            for chunk in iter(lambda: input_file.read(1024 * 1024), b""):
                value.update(chunk)
        return value.hexdigest()

    privacy = any(name.startswith(root) and name.endswith("/PrivacyInfo.xcprivacy") for name in names)
    print(json.dumps({
        "platform": "ios" if ios else "macos",
        "bundleID": p.get("CFBundleIdentifier"),
        "version": p.get("CFBundleShortVersionString"),
        "build": p.get("CFBundleVersion"),
        "signatureResourcesPresent": signed,
        "executable": executable,
        "executableSHA256": digest(executable_path),
        "infoSHA256": digest(manifest[0]),
        "resourcesSHA256": digest(root + "_CodeSignature/CodeResources") if signed else None,
        "privacyManifestPresent": privacy,
    }))
