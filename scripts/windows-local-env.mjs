import { spawnSync } from "node:child_process";

function runAclScript(path, script, input) {
  const command = Buffer.from(`
    $ErrorActionPreference = 'Stop'
    $path = $env:MAX_FINDER_LOCAL_ENV_PATH
    $user = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
    ${script}
  `, "utf16le").toString("base64");

  // Pass the path as data and any credentials over stdin.
  return spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", command], {
    env: { ...process.env, MAX_FINDER_LOCAL_ENV_PATH: path },
    input,
    stdio: ["pipe", "ignore", "ignore"],
    windowsHide: true,
  }).status === 0;
}

export function assertPrivateWindowsEnv(path) {
  const isPrivate = runAclScript(path, `
    $acl = [System.IO.File]::GetAccessControl($path)
    $sidType = [System.Security.Principal.SecurityIdentifier]
    $rules = $acl.GetAccessRules($true, $true, $sidType)
    if (!$acl.AreAccessRulesProtected -or $acl.GetOwner($sidType) -ne $user -or !$rules.Count) { exit 1 }
    foreach ($rule in $rules) {
      if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference -ne $user) { exit 1 }
    }
  `);
  if (!isPrivate) throw new Error("Restrict .env.local to your Windows account before using local credentials.");
}

export function writePrivateWindowsEnv(path, contents) {
  const created = runAclScript(path, `
    $acl = [System.Security.AccessControl.FileSecurity]::new()
    $acl.SetOwner($user)
    $acl.SetAccessRuleProtection($true, $false)
    $acl.AddAccessRule([System.Security.AccessControl.FileSystemAccessRule]::new($user, 'FullControl', 'Allow'))

    # Apply the ACL when creating the file so credentials are never written under inherited permissions.
    $file = [System.IO.FileStream]::new($path, 'CreateNew', 'Write', 'None', 4096, 'None', $acl)
    try { [Console]::OpenStandardInput().CopyTo($file) }
    finally { $file.Dispose() }
  `, contents);
  if (!created) throw new Error("Could not create a private .env.local on Windows.");
}
