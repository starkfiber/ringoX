"""Inspect exported single-app ZIP/IPA metadata without extracting it."""
import hashlib
import json
import plistlib
import re
import struct
import sys
import zipfile

def build_versions(stream, size):
    """Return declared LC_BUILD_VERSION metadata for every Mach-O slice."""
    def read(offset, length):
        if offset < 0 or length < 0 or offset + length > size:
            raise ValueError("Mach-O read outside executable")
        stream.seek(offset)
        data = stream.read(length)
        if len(data) != length:
            raise ValueError("Truncated Mach-O")
        return data

    outer = read(0, 4)
    layouts = {
        bytes.fromhex("cafebabe"): (">", 20, "II"),
        bytes.fromhex("bebafeca"): ("<", 20, "II"),
        bytes.fromhex("cafebabf"): (">", 32, "QQ"),
        bytes.fromhex("bfbafeca"): ("<", 32, "QQ"),
    }
    slices = [(0, size)]
    if outer in layouts:
        endian, width, format_ = layouts[outer]
        count, = struct.unpack(endian + "I", read(4, 4))
        if not 1 <= count <= 16:
            raise ValueError("Unexpected Mach-O architecture count")
        slices = [struct.unpack(endian + format_, read(16 + i * width, struct.calcsize(format_)))
                  for i in range(count)]

    versions = []
    for offset, slice_size in slices:
        if offset + slice_size > size or slice_size < 28:
            raise ValueError("Invalid Mach-O slice")
        magic = read(offset, 4).hex()
        formats = {"cffaedfe": ("<", 32), "feedfacf": (">", 32),
                   "cefaedfe": ("<", 28), "feedface": (">", 28)}
        if magic not in formats:
            raise ValueError("Unsupported executable format")
        endian, header = formats[magic]
        count, command_bytes = struct.unpack(endian + "II", read(offset + 16, 8))
        if count > 4096 or command_bytes > 1024 * 1024 or header + command_bytes > slice_size:
            raise ValueError("Invalid Mach-O load command budget")
        commands = read(offset + header, command_bytes)
        pos = 0
        version = []
        for _ in range(count):
            if pos + 8 > len(commands):
                raise ValueError("Truncated Mach-O load command")
            command, length = struct.unpack_from(endian + "II", commands, pos)
            if length < 8 or pos + length > len(commands):
                raise ValueError("Invalid Mach-O load command")
            if command == 0x32:
                if length < 24:
                    raise ValueError("Truncated LC_BUILD_VERSION")
                platform, minimum, sdk = struct.unpack_from(endian + "III", commands, pos + 8)
                version.append({"platform": platform, "minimum": packed_version(minimum), "sdk": packed_version(sdk)})
            pos += length
        if pos != len(commands) or len(version) > 1:
            raise ValueError("Ambiguous Mach-O build metadata")
        versions.extend(version or [None])
    return versions


def packed_version(version):
    return [version >> 16, (version >> 8) & 255, version & 255]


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
    with archive.open(executable_path) as executable_bytes:
        versions = build_versions(executable_bytes, archive.getinfo(executable_path).file_size)

    print(json.dumps({
        "platform": "ios" if ios else "macos",
        "buildVersions": versions,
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
