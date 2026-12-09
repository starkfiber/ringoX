"""Read Xcode, Keychain and USB signing evidence without provisioning or exposing identifiers."""
import datetime
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import shutil
import subprocess
import sys


def read(command, timeout=3):
    result = subprocess.run(command, capture_output=True, check=True, timeout=timeout)
    if len(result.stdout) > 4 * 1024 * 1024:
        raise ValueError("Signing probe output exceeded its budget")
    return result.stdout


def team_records(value):
    if isinstance(value, dict):
        if isinstance(value.get("isFreeProvisioningTeam"), bool) and re.fullmatch(
            r"[A-Z0-9]{10}", str(value.get("teamID"))
        ):
            yield value["teamID"], value["isFreeProvisioningTeam"]
        for item in value.values():
            yield from team_records(item)
    elif isinstance(value, list):
        for item in value:
            yield from team_records(item)


def profile_paths(home):
    for relative in ("Library/Developer/Xcode/UserData/Provisioning Profiles",
                     "Library/MobileDevice/Provisioning Profiles"):
        directory = home / relative
        if directory.is_dir():
            yield from (file for file in directory.glob("*.mobileprovision")
                        if not file.is_symlink() and file.is_file())


def profile_matches(profile, team, bundle, device, identities, now):
    entitlements = profile.get("Entitlements", {})
    expires = profile.get("ExpirationDate")
    if not isinstance(expires, datetime.datetime):
        return False
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=datetime.timezone.utc)
    return (
        expires > now and "iOS" in profile.get("Platform", [])
        and team in profile.get("TeamIdentifier", [])
        and entitlements.get("application-identifier") == f"{team}.{bundle}"
        and entitlements.get("get-task-allow") is True
        and device.lower() in [item.lower() for item in profile.get("ProvisionedDevices", [])]
        and any(hashlib.sha1(cert).hexdigest().upper() in identities
                for cert in profile.get("DeveloperCertificates", []))
    )


def assess(bundle, configured_team, device, teams, apps, identities, profiles, now, errors):
    gates = list(errors)
    eligible = [team for team, free in teams.items() if not free]
    team = configured_team or (eligible[0] if len(eligible) == 1 else
                               next(iter(teams)) if len(teams) == 1 else None)
    if not team or team not in teams:
        gates.append("SIGNING_TEAM_NOT_SELECTED" if not configured_team and teams else
                     "SIGNING_TEAM_NOT_AVAILABLE")

    development_apps = sum(app.get("Entitlements", {}).get("get-task-allow") is True for app in apps)
    target_present = any(app.get("CFBundleIdentifier") == bundle for app in apps)
    if target_present:
        gates.append("TARGET_ALREADY_INSTALLED")
    if team in teams and teams[team] and development_apps >= 3 and not target_present:
        gates.append("PERSONAL_TEAM_APP_LIMIT")
    if not identities:
        gates.append("DEVELOPMENT_SIGNING_IDENTITY_MISSING")

    matched = sum(profile_matches(p, team, bundle, device, identities, now)
                  for p in profiles) if team in teams and device else 0
    if team in teams and device and not matched:
        gates.append("MATCHING_DEVICE_PROFILE_MISSING")
    return {
        "status": "blocked" if gates else "ready",
        "gates": gates,
        "deviceConnected": bool(device),
        "appInventoryAvailable": bool(device) and "DEVICE_INVENTORY_UNAVAILABLE" not in errors,
        "developmentApps": development_apps,
        "targetAlreadyInstalled": target_present,
        "personalTeams": sum(teams.values()),
        "enrolledTeams": len(eligible),
        "selectedTeamType": ("personal" if teams[team] else "enrolled") if team in teams else None,
        "matchingProfiles": matched,
    }


def usb_tool(name):
    search_path = os.defpath if not os.environ.get("PATH") else os.environ["PATH"]
    return shutil.which(name, path=search_path + ":/opt/homebrew/bin:/usr/local/bin")


def observe(bundle, configured_team, requested_device):
    errors = []
    device = None
    apps, profiles = [], []
    teams, identities = {}, set()
    probe_errors = (OSError, ValueError, plistlib.InvalidFileException, subprocess.SubprocessError)
    try:
        preferences = plistlib.loads(read(["/usr/bin/defaults", "export", "com.apple.dt.Xcode", "-"]))
        teams = dict(team_records(preferences.get("IDEProvisioningTeamByIdentifier", {})))
    except probe_errors:
        errors.append("XCODE_TEAM_INVENTORY_UNAVAILABLE")
    try:
        result = read(["/usr/bin/security", "find-identity", "-v", "-p", "codesigning"])
        identities = set(re.findall(rb'^\s*\d+\) ([0-9A-F]{40}) "(?:Apple Development|iPhone Developer):', result, re.M))
        identities = {digest.decode("ascii") for digest in identities}
    except probe_errors:
        errors.append("KEYCHAIN_INVENTORY_UNAVAILABLE")
    try:
        usb = usb_tool("idevice_id")
        installer = usb_tool("ideviceinstaller")
        if not usb or not installer:
            errors.append("USB_TOOLS_MISSING")
        else:
            devices = read([usb, "-l"]).decode("ascii").split()
            selected = requested_device.lower() if requested_device else None
            matches = [identifier for identifier in devices if not selected or identifier.lower() == selected]
            if len(matches) == 1:
                device = matches[0]
                apps = plistlib.loads(read([installer, "-u", device, "list", "--user", "--xml",
                                            "-a", "CFBundleIdentifier", "-a", "Entitlements"]))
                if not isinstance(apps, list) or any(not isinstance(app, dict) for app in apps):
                    apps = []
                    raise ValueError("Unexpected device inventory")
            else:
                errors.append("DEVICE_SELECTION_REQUIRED" if matches else "DEVICE_NOT_CONNECTED")
    except probe_errors:
        errors.append("DEVICE_INVENTORY_UNAVAILABLE")
    if teams and device and identities:
        for index, file in enumerate(profile_paths(Path.home())):
            if index >= 64:
                errors.append("PROFILE_INVENTORY_LIMIT")
                break
            try:
                profiles.append(plistlib.loads(read(["/usr/bin/security", "cms", "-D", "-i",
                                                     os.fspath(file)], timeout=1)))
            except probe_errors:
                continue
    return assess(bundle, configured_team, device, teams, apps, identities, profiles,
                  datetime.datetime.now(datetime.timezone.utc), errors)


if __name__ == "__main__":
    bundle, team, device = json.load(sys.stdin)
    print(json.dumps(observe(bundle, team, device)))
