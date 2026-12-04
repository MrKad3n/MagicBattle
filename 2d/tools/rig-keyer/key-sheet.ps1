# Key a Leonardo parts sheet (flat #00FF00 background) into a transparent strip.
# Every part is one whole painted blob: nothing is cut, each blob becomes one cell.
# Prints the cells' rects (sx, sy, sw, sh) in reading order (top row, then bottom row, left to right),
# and writes a grid view of each cell (grid-<n>.png) so joint pixels can be read.
#
#   powershell -File tools/rig-keyer/key-sheet.ps1 -Src sheet.jpg -Out images/melee/gear/iron-helm.png
#   optional: -Scale 0.5 (default; the base wizard sheet was keyed at 0.5) -MinArea 3000 -Pad 6 -Grids <dir>
param(
	[Parameter(Mandatory=$true)][string]$Src,
	[Parameter(Mandatory=$true)][string]$Out,
	[double]$Scale = 0.5,
	[int]$MinArea = 3000,
	[int]$Pad = 6,
	[string]$Grids = "",
	[int]$KeyLo = 25,
	[int]$KeyHi = 70
)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Add-Type -AssemblyName System.Drawing
Add-Type -Path "$here\Keyer.cs" -ReferencedAssemblies System.Drawing
Add-Type -Path "$here\Grid.cs" -ReferencedAssemblies System.Drawing
$Src = (Resolve-Path $Src).Path
$Out = [IO.Path]::GetFullPath($Out)
[Keyer]::KeyLo = $KeyLo; [Keyer]::KeyHi = $KeyHi
$r = [Keyer]::Run($Src, $Out, $Scale, $MinArea, $Pad)
$r
# the proportions of each piece (height : width), to check against the size table in docs/image-generation.md before it goes in the game
$pieces = ($r -split ' ', 5)[4] | ConvertFrom-Json
for ($i = 0; $i -lt $pieces.Count; $i++) { $p = $pieces[$i]; Write-Host ("piece {0}: {1} x {2} px, height:width {3}" -f $i, $p.sw, $p.sh, [math]::Round($p.sh / $p.sw, 2)) }
if ($Grids -ne "") {
	New-Item -ItemType Directory -Force $Grids | Out-Null
	$cells = ($r -split ' ', 5)[4] | ConvertFrom-Json
	for ($i = 0; $i -lt $cells.Count; $i++) {
		$c = $cells[$i]; $z = 2; if ($c.sw -lt 120) { $z = 3 }
		[Grid]::Cell($Out, (Join-Path $Grids "grid-$i.png"), $c.sx, $c.sy, $c.sw, $c.sh, $z)
	}
}
