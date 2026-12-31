# Titanchik's brain for the Cosmic Cannon mod: download it and connect it with one command (Windows).
#
#   irm https://danmark-gd.github.io/brain.ps1 | iex                                  the size is chosen by the memory
#   & ([scriptblock]::Create((irm https://danmark-gd.github.io/brain.ps1))) medium    tiny, min, medium or extra
#
# It downloads the brain in pieces from github.com/danmark-gd/titan-brain, checks its SHA-256, keeps it in
# %USERPROFILE%\.cosmiccannon\brains and connects it to every Minecraft folder that has the mod; the booster goes into mods.
# It deletes nothing (but an older booster, which the new one replaces; a brain in mods moves to the brains folder), needs no password and no administrator. If it stops, run it again: it goes on from the same place.
# (The words are English only: Windows PowerShell reads a script from the internet without its Russian letters.)
param([string]$Size = 'auto', [string]$Folder = '')

& {
	param([string]$Size, [string]$Folder)
	$ErrorActionPreference = 'Stop'
	try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }
	$from = 'https://raw.githubusercontent.com/danmark-gd/titan-brain'
	if ($env:COSMIC_FROM) { $from = $env:COSMIC_FROM }
	$part = [long]83886080
	$boost = 'cosmic-cannon-titan-boost-1.0.1.jar'
	$boostSum = 'd5071a53b6352d2761b532f80c30f8bb54011e9ebfc5b04b2c825bfd0c6c6882'
	$all = @{
		'tiny'   = @('tiny-3.1', 'cosmic-cannon-titanchik-brain-tiny-3.1.0.jar', 7, 530493678, '3.3.0', 'b886cff15f6630864cc35950b3b3bcf1b9950f23e418599fb8043ae877e15529')
		'min'    = @('min-3.1', 'cosmic-cannon-titanchik-brain-min-3.1.0.jar', 8, 658485492, '3.3.0', 'b71138866e67249a03893995e15346cf44bc2dd76368045d5fb90ce67a5563e6')
		'medium' = @('medium-3.1', 'cosmic-cannon-titanchik-brain-medium-3.1.0.jar', 16, 1327105268, '3.3.0', '028f884ccc9c63618386339301429d86689034eb3620f57edd9c1d10c659f9e1')
		'extra'  = @('extra-3.4', 'cosmic-cannon-titanchik-brain-extra-3.4.1.jar', 38, 3172319618, '3.4.0', '3670a707e76d2e309f7072cff56c79fbff1957100cbe9e2e6e46454754dc28ec')
	}
	function Length([string]$path) { if (Test-Path -LiteralPath $path -PathType Leaf) { return (Get-Item -LiteralPath $path).Length } return [long]0 }
	function Hash([string]$path) { return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLower() }
	function Fetch([string]$url, [string]$to) {
		$curl = Get-Command curl.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
		if (-not $curl) { $curl = Get-Command curl -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 }
		if ($curl) { $ErrorActionPreference = 'Continue'; & $curl.Source -fL --retry 5 --retry-delay 2 --connect-timeout 20 -C - '-#' -o $to $url; return }
		try { $ProgressPreference = 'SilentlyContinue'; Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $to } catch { Write-Host "  $($_.Exception.Message)" }
	}
	# 1.0.0 (31.12.2026) is the first release that is no beta, and its numbers start again below the betas': a file without "beta" in its
	# name is a release and counts as 1000.X.Y.Z here, above every beta (Shown gives it back as X.Y.Z)
	function ModVersion([string]$game) {
		$best = $null
		foreach ($j in Get-ChildItem -LiteralPath (Join-Path $game 'mods') -Filter '*.jar' -ErrorAction SilentlyContinue) {
			$v = $null
			if ($j.Name -match '^cosmic[-_ ]*cannon[-_ ](\d+[._]\d+[._]\d+)') {
				$num = $Matches[1] -replace '_', '.'
				if ($j.Name -match 'beta') { $v = [version]$num } else { $v = [version]"1000.$num" }
			}
			if ($v -and (-not $best -or $v -gt $best)) { $best = $v }
		}
		return $best
	}
	function Shown($v) { if ($v.Major -ge 1000) { return "$($v.Minor).$($v.Build).$($v.Revision)" } return "$v" }
	# 26.12.2026: the first "extra" (3.4.0) had its size written in a way the game did not read (zip64), so the game passed the brain by.
	# The brain itself is the same: ten bytes of the list at the end of the file are put right in place, and it is 3.4.1.
	function Mend([string]$path) {
		if ($Size -ne 'extra' -or (Length $path) -ne $total) { return }
		$f = [IO.File]::Open($path, 'Open', 'ReadWrite')
		try {
			$b = New-Object byte[] 8
			[void]$f.Seek(3172319459, 'Begin'); [void]$f.Read($b, 0, 8)
			if (@($b | Where-Object { $_ -ne 255 }).Count) { return }
			[void]$f.Seek(3172319459, 'Begin'); $f.Write([byte[]](0x84, 0xB0, 0x14, 0xBD, 0x84, 0xB0, 0x14, 0xBD), 0, 8)
			[void]$f.Seek(3172319500, 'Begin'); $f.Write([byte[]](0x43, 0x43), 0, 2)
		} finally { $f.Dispose() }
	}
	function Link([string]$path, [string]$to) {
		try { New-Item -ItemType HardLink -Path $to -Value $path | Out-Null } catch { Copy-Item -LiteralPath $path -Destination $to }
	}

	if ($Size -eq 'auto') {
		$gb = 0      # (1.0.0: memory unknown: the smallest brain, as brain.sh does; it was 8, so the 1.3 GB one)
		try { $gb = [int][math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB) } catch { }
		if ($gb -ge 8) { $Size = 'medium' } elseif ($gb -ge 6) { $Size = 'min' } else { $Size = 'tiny' }
		Write-Host "This computer has $gb GB of memory. Taking the size: $Size."
	}
	if (-not $all.ContainsKey($Size)) { Write-Host "There is no size ""$Size"". There are: tiny, min, medium, extra."; return }
	$branch, $name, $parts, $total, $need, $sum = $all[$Size]
	$store = Join-Path (Join-Path $HOME '.cosmiccannon') 'brains'
	New-Item -ItemType Directory -Force -Path $store | Out-Null
	$brain = Join-Path $store $name

	$games = @()
	if ($Folder) { $games = @($Folder) }
	else {
		$app = $env:APPDATA
		if (-not $app) { $app = Join-Path $HOME '.local/share' }
		$look = @("$app/net.millida.launcher/minecraft/profiles/*", "$app/net.millida.launcher/minecraft", "$env:LOCALAPPDATA/net.millida.launcher/minecraft/profiles/*", "$app/.minecraft",
			"$app/PrismLauncher/instances/*/.minecraft", "$app/PrismLauncher/instances/*/minecraft", "$app/ModrinthApp/profiles/*", "$app/com.modrinth.theseus/profiles/*",
			"$HOME/curseforge/minecraft/Instances/*", "$HOME/Documents/curseforge/minecraft/Instances/*")
		foreach ($l in $look) { foreach ($d in Get-Item -Path $l -Force -ErrorAction SilentlyContinue) { if ($d.PSIsContainer -and (ModVersion $d.FullName)) { $games += $d.FullName } } }
	}
	# the brain is on this computer already (kept under its old name, or put into the game's folder by hand): it is mended, checked and taken from there
	if ((Length $brain) -ne $total) {
		$old = Join-Path $store ($name -replace 'extra-3\.4\.1', 'extra-3.4.0')
		if ($old -ne $brain) {
			if ((Test-Path -LiteralPath "$old.tmp") -and -not (Test-Path -LiteralPath "$brain.tmp")) { Move-Item -LiteralPath "$old.tmp" -Destination "$brain.tmp" }
			if (Test-Path -LiteralPath "$old.piece") { Remove-Item -LiteralPath "$old.piece" }
		}
		$here = @($old)
		foreach ($g in $games) {
			foreach ($d in @('config/cosmiccannon/titanchik/brains', 'config/cosmiccannon/titanchik', 'mods', '.')) {
				foreach ($f in Get-ChildItem -LiteralPath (Join-Path $g $d) -Filter "*brain-$Size-*" -ErrorAction SilentlyContinue) { $here += $f.FullName }
			}
		}
		foreach ($f in Get-ChildItem -Filter "*brain-$Size-*" -ErrorAction SilentlyContinue) { $here += $f.FullName }
		foreach ($f in $here) {
			if ($f -eq $brain -or (Length $f) -ne $total -or $f -like "*-$Size-3.0.*") { continue }
			Write-Host "The brain is on this computer already: $f"
			Write-Host 'Checking it, nothing to download again...'
			Mend $f
			if ((Hash $f) -ne $sum) { Write-Host 'This file is spoiled, taking another.'; continue }
			if ($f -eq $old) { Move-Item -Force -LiteralPath $f -Destination $brain } else { Link $f $brain }
			break
		}
	}
	if ((Length $brain) -eq $total) { Write-Host 'The brain is here already, nothing to download.' }
	else {
		$tmp = "$brain.tmp"; $piece = "$brain.piece"
		$k = [int][math]::Floor((Length $tmp) / $part)
		Write-Host "Downloading the brain ""$Size"": $([int]($total / 1MB)) MB in $parts pieces."
		$out = [IO.File]::Open($tmp, 'OpenOrCreate', 'Write')
		try {
			$out.SetLength($k * $part)
			[void]$out.Seek(0, 'End')
			while ($k -lt $parts) {
				$k++
				$full = $part
				if ($k -eq $parts) { $full = $total - $part * ($parts - 1) }
				if ((Length $piece) -gt $full) { Remove-Item -LiteralPath $piece }
				Write-Host "  piece $k of $parts"
				$tries = 0
				while ((Length $piece) -ne $full) {
					Fetch ('{0}/{1}/{2}.p{3:00}' -f $from, $branch, $name, $k) $piece
					$tries++
					if ((Length $piece) -ne $full -and $tries -ge 4) {
						Write-Host 'The download does not work. Check the internet and run the same command again: it goes on from here.'
						return
					}
				}
				$in = [IO.File]::OpenRead($piece)
				try { $in.CopyTo($out) } finally { $in.Dispose() }
				Remove-Item -LiteralPath $piece
			}
		} finally { $out.Dispose() }
		Write-Host 'Checking the brain...'
		if ((Hash $tmp) -ne $sum) { Remove-Item -LiteralPath $tmp; Write-Host 'The brain did not download right. Run the command again.'; return }
		Move-Item -Force -LiteralPath $tmp -Destination $brain      # (1.0.0: -Force: a spoiled file of that name stopped it after the whole download)
	}

	$n = 0
	foreach ($g in ($games | Select-Object -Unique)) {
		$v = ModVersion $g
		$short = Split-Path $g -Leaf
		if (-not $v) { Write-Host "There is no Cosmic Cannon in $g."; continue }
		if ($v -lt [version]$need) { Write-Host """$short"": the mod $(Shown $v) is too old, this brain needs $need or newer. Update the mod and run the command again."; continue }
		$to = Join-Path $g 'config/cosmiccannon/titanchik/brains'
		New-Item -ItemType Directory -Force -Path $to | Out-Null
		$file = Join-Path $to $name
		if ((Length $file) -ne $total) {
			if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
			Link $brain $file
		}
		if ($Size -eq 'extra') { foreach ($f in Get-ChildItem -LiteralPath $to -Filter '*brain-extra-3.4.0*') { Mend $f.FullName } }
		else {
			# an older brain of this size would lie beside the new one, and the game might wake the old one. What this command put there is only a
			# second name of the file in the store: that name goes, the file stays
			foreach ($f in Get-ChildItem -LiteralPath $to -Filter "cosmic-cannon-titanchik-brain-$Size-*.jar") {
				if ($f.Name -eq $name) { continue }
				$kept = Join-Path $store $f.Name
				if ($f.LinkType -eq 'HardLink' -and (Length $kept) -eq $f.Length) { Remove-Item -LiteralPath $f.FullName }
				else { Write-Host "  an older brain lies beside it, $($f.Name): delete it so that the new one wakes up" }
			}
		}
		$n++
		Write-Host "Connected to ""$short"" (mod $(Shown $v))."
		$mods = Join-Path $g 'mods'
		# a brain's jar that lies in mods is a mod to the game and asks for a beta's number: with a release the game would not start
		if ($v.Major -ge 1000) {
			foreach ($old in Get-ChildItem -LiteralPath $mods -Filter 'cosmic-cannon-titanchik-brain*.jar') {
				$t = Join-Path $to $old.Name
				if (-not (Test-Path -LiteralPath $t)) {
					Move-Item -LiteralPath $old.FullName -Destination $t
					Write-Host "  moved the brain $($old.Name) from mods to the brains folder: in mods it would keep the game with this mod from starting"
				}
				else { Write-Host "  IMPORTANT: a brain lies in mods, $($old.Name). The game will not start with it and this mod: take it out of mods (it is in the brains folder already)." }
			}
		}
		if ($v -lt [version]'3.4.2' -or (Test-Path -LiteralPath (Join-Path $mods $boost))) { continue }
		$b = Join-Path $store $boost
		if ((Length $b) -eq 0 -or (Hash $b) -ne $boostSum) { if (Test-Path -LiteralPath $b) { Remove-Item -LiteralPath $b }; Fetch "$from/main/$boost" $b }
		if ((Length $b) -gt 0 -and (Hash $b) -eq $boostSum) {
			# the booster of the betas (1.0.0) asks for a mod of 3.4.2 or newer, and release 1.0.0 is a lower number: the game would not start
			# with it. The booster 1.0.1 fits the betas and the releases, so an older one makes way for it
			foreach ($old in Get-ChildItem -LiteralPath $mods -Filter 'cosmic-cannon-titan-boost*.jar') { Remove-Item -LiteralPath $old.FullName }
			Copy-Item -LiteralPath $b -Destination (Join-Path $mods $boost); Write-Host '  and put the booster into mods'
		}
		else {
			Write-Host '  the booster did not download, Titanchik will think slower'
			if ($v.Major -ge 1000) { foreach ($old in Get-ChildItem -LiteralPath $mods -Filter 'cosmic-cannon-titan-boost*.jar') { Write-Host "  IMPORTANT: an old booster lies in mods, $($old.Name). The game will not start with it and this mod: delete it or run the command again." } }
		}
	}
	Write-Host ''
	if ($n) { Write-Host 'Done! Start the game again, press U and ask Titanchik anything.' }
	else {
		Write-Host 'The brain is downloaded, but I found no Minecraft folder with the Cosmic Cannon mod.'
		Write-Host "It is here: $brain"
		Write-Host 'In the game press U, then "Brain", "Folder", and put this file there.'
	}
} $Size $Folder
