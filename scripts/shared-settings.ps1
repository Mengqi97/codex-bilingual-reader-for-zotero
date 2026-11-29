param([ValidateSet('read','write')][string]$Action, [ValidateSet('desktop','zotero')][string]$Client)
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Security
$directory = [IO.Path]::Combine([Environment]::GetFolderPath('ApplicationData'), 'PaperLingo', 'Shared')
if ($env:PAPERLINGO_SHARED_DIRECTORY) { $directory = [IO.Path]::GetFullPath($env:PAPERLINGO_SHARED_DIRECTORY) }
$file = [IO.Path]::Combine($directory, "$Client.v1.dpapi")
$entropy = [Text.Encoding]::UTF8.GetBytes('PaperLingo.SharedSettings.v1')
$mutex = [Threading.Mutex]::new($false, 'Local\PaperLingo.SharedSettings.v1')
$locked = $false
try {
  try { $locked = $mutex.WaitOne(15000) } catch [Threading.AbandonedMutexException] { $locked = $true }
  if (-not $locked) { throw 'Shared settings are busy. Please retry.' }
  if ($Action -eq 'read') {
    if (-not [IO.File]::Exists($file)) { [Console]::WriteLine('null'); exit 0 }
    $bytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file), $entropy, [Security.Cryptography.DataProtectionScope]::CurrentUser)
    [Console]::WriteLine([Text.Encoding]::UTF8.GetString($bytes))
  } else {
    $text = [Console]::In.ReadToEnd()
    if ($text.Length -gt 65536) { throw 'Shared configuration is too large.' }
    $value = $text | ConvertFrom-Json
    if ($value.version -ne 1 -or $value.source -ne $Client) { throw 'Invalid shared configuration.' }
    $bytes = [Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($text), $entropy, [Security.Cryptography.DataProtectionScope]::CurrentUser)
    [IO.Directory]::CreateDirectory($directory) | Out-Null
    $temporary = "$file.$([Guid]::NewGuid().ToString('N')).tmp"
    try {
      [IO.File]::WriteAllBytes($temporary, $bytes)
      if ([IO.File]::Exists($file)) {
        $backup = "$temporary.bak"
        try { [IO.File]::Replace($temporary, $file, $backup) } finally { if ([IO.File]::Exists($backup)) { [IO.File]::Delete($backup) } }
      } else { [IO.File]::Move($temporary, $file) }
    } finally { if ([IO.File]::Exists($temporary)) { [IO.File]::Delete($temporary) } }
    [Console]::WriteLine('{"ok":true}')
  }
} catch {
  # Do not include parse errors or configuration content (which may contain keys).
  [Console]::Error.WriteLine('Unable to access encrypted shared configuration for this Windows user.')
  exit 1
} finally { if ($locked) { $mutex.ReleaseMutex() }; $mutex.Dispose() }
