# Validate only by default. Use -Publish from the source commit used for this build.
[CmdletBinding()]
param(
    [string]$Apk = "$PSScriptRoot/../android/app/build/outputs/apk/release/app-release.apk",
    [switch]$Publish
)
$ErrorActionPreference = 'Stop'
$repo = 'Vansh2802/spendwise'
$signer = 'd06c8aace19bc13d97e5bbf42284fc518d14293450e41c6f4f59c73b079f9dfa'
$tools = Join-Path $env:ANDROID_HOME 'build-tools/36.0.0'
$source = (Resolve-Path -LiteralPath $Apk).Path
$stage = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $stage | Out-Null
$asset = Join-Path $stage 'SpendWise.apk'
try {
    Copy-Item -LiteralPath $source -Destination $asset
    $certs = & "$tools/apksigner.bat" verify --print-certs $asset
    if ($LASTEXITCODE -ne 0 -or $certs -notcontains "Signer #1 certificate SHA-256 digest: $signer") {
        throw 'APK signature is invalid or the signing certificate does not match SpendWise.'
    }
    $info = & "$tools/aapt.exe" dump badging $asset
    if ($LASTEXITCODE -ne 0 -or $info -match '^application-debuggable' -or
        $info[0] -notmatch "^package: name='com\.spendwise\.app' versionCode='[0-9]+' versionName='([0-9]+\.[0-9]+\.[0-9]+)'") {
        throw 'Expected a SpendWise release APK with a stable major.minor.patch version.'
    }
    $tag = "v$($Matches[1])"
    $hash = (Get-FileHash -LiteralPath $asset -Algorithm SHA256).Hash
    Write-Output "Verified SpendWise.apk $tag SHA-256 $hash"
    if (!$Publish) { return }

    $commit = git -C $PSScriptRoot rev-parse HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Cannot determine release commit.' }
    $head = gh api "repos/$repo/commits/main" --jq .sha
    if ($LASTEXITCODE -ne 0 -or $head -ne $commit) { throw 'Publish from the pushed main commit.' }
    $current = gh api "repos/$repo/releases/latest" --jq .tag_name
    if ($LASTEXITCODE -ne 0 -or [version]$tag.Substring(1) -le [version]$current.TrimStart('v')) {
        throw 'Expected a newer release than the current public version.'
    }
    gh release create $tag $asset --repo $repo --target $commit --latest --title "SpendWise $tag for Android" --notes "Download SpendWise.apk for Android. SHA-256: $hash"
    if ($LASTEXITCODE -ne 0) { throw 'Release creation failed. Check GitHub for a partial draft.' }
    $latest = gh api "repos/$repo/releases/latest" | ConvertFrom-Json
    $published = $latest.assets | Where-Object name -eq 'SpendWise.apk'
    if ($LASTEXITCODE -ne 0 -or $latest.tag_name -ne $tag -or $published.digest -ne "sha256:$hash") {
        throw 'Release created, but the latest APK checksum could not be confirmed.'
    }
    Write-Output "https://github.com/$repo/releases/latest/download/SpendWise.apk"
} finally {
    if (Test-Path -LiteralPath $asset) { Remove-Item -LiteralPath $asset }
    [IO.Directory]::Delete($stage)
}
