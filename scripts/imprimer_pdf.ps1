<#
.SYNOPSIS
  Imprime un fichier PDF vers une imprimante Windows réelle (ou ouvre le dialogue système Windows).
  Utilise uniquement les API natives Windows (.NET PrintDocument + WinRT Windows.Data.Pdf).
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$PdfPath,
    [string]$Imprimante = '',
    [int]$Copies = 1,
    [string]$PlagePages = '',
    [switch]$Paysage,
    [switch]$NoirEtBlanc,
    [switch]$DialogueSysteme,
    [switch]$TestRendu,
    [switch]$SupprimerApres
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

function Retourner-Json {
    param([hashtable]$Obj, [int]$Code = 0)
    Write-Output ($Obj | ConvertTo-Json -Compress -Depth 4)
    exit $Code
}

$docPdf = $null
$docImpr = $null

try {
    if (-not (Test-Path -LiteralPath $PdfPath)) {
        Retourner-Json @{ ok = $false; erreur = "Fichier PDF introuvable : $PdfPath" } 1
    }
    $cheminAbs = (Resolve-Path -LiteralPath $PdfPath).Path

    Add-Type -AssemblyName System.Drawing
    Add-Type -AssemblyName System.Windows.Forms
    Add-Type -AssemblyName System.Runtime.WindowsRuntime

    [void][Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
    [void][Windows.Data.Pdf.PdfPageRenderOptions, Windows.Data.Pdf, ContentType = WindowsRuntime]
    [void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
    [void][Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]

    $asTaskOp = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
    })[0]
    $asTaskAction = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and (-not $_.IsGenericMethodDefinition) -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction'
    })[0]

    function Await-WinRtOp($op, [Type]$ResultType) {
        $t = $asTaskOp.MakeGenericMethod(@($ResultType)).Invoke($null, @($op))
        $t.Wait()
        return $t.Result
    }

    function Await-WinRtAction($act) {
        $t = $asTaskAction.Invoke($null, @($act))
        $t.Wait()
    }

    function Render-PdfPageBitmap($pdfDoc, [uint32]$indexPage, [int]$dpi) {
        $page = $pdfDoc.GetPage($indexPage)
        try {
            $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
            try {
                $opts = New-Object Windows.Data.Pdf.PdfPageRenderOptions
                $ratio = [double]$dpi / 96.0
                $opts.DestinationWidth = [uint32][Math]::Max(100, [Math]::Round($page.Size.Width * $ratio))
                $opts.DestinationHeight = [uint32][Math]::Max(100, [Math]::Round($page.Size.Height * $ratio))
                $opts.BackgroundColor = [Windows.UI.Color]::FromArgb(255, 255, 255, 255)
                Await-WinRtAction ($page.RenderToStreamAsync($stream, $opts))

                $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
                $netStream.Position = 0
                $ms = New-Object System.IO.MemoryStream
                $netStream.CopyTo($ms)
                $netStream.Dispose()
                $ms.Position = 0
                $bmpTmp = New-Object System.Drawing.Bitmap($ms)
                $bmpClone = New-Object System.Drawing.Bitmap($bmpTmp)
                $bmpTmp.Dispose()
                $ms.Dispose()
                return $bmpClone
            } finally {
                $stream.Dispose()
            }
        } finally {
            $page.Dispose()
        }
    }

    $stFile = Await-WinRtOp ([Windows.Storage.StorageFile]::GetFileFromPathAsync($cheminAbs)) ([Windows.Storage.StorageFile])
    $docPdf = Await-WinRtOp ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($stFile)) ([Windows.Data.Pdf.PdfDocument])
    $nbPages = [int]$docPdf.PageCount
    if ($nbPages -le 0) {
        Retourner-Json @{ ok = $false; erreur = 'Le document PDF ne contient aucune page.' } 1
    }

    $docImpr = New-Object System.Drawing.Printing.PrintDocument
    $docImpr.DocumentName = 'Navigateur Maison - Impression'
    if ($Imprimante -and $Imprimante.Trim()) {
        $docImpr.PrinterSettings.PrinterName = $Imprimante.Trim()
    }
    if (-not $docImpr.PrinterSettings.IsValid) {
        Retourner-Json @{ ok = $false; erreur = "Imprimante introuvable ou invalide : $($docImpr.PrinterSettings.PrinterName)" } 1
    }

    $nbCopies = [Math]::Max(1, [Math]::Min(99, $Copies))
    $docImpr.PrinterSettings.Copies = [int16]$nbCopies
    $docImpr.PrinterSettings.MinimumPage = 1
    $docImpr.PrinterSettings.MaximumPage = $nbPages
    $docImpr.PrinterSettings.FromPage = 1
    $docImpr.PrinterSettings.ToPage = $nbPages
    $docImpr.DefaultPageSettings.Landscape = [bool]$Paysage
    $docImpr.DefaultPageSettings.Color = (-not [bool]$NoirEtBlanc)

    $nomImprimanteFinale = $docImpr.PrinterSettings.PrinterName

    function Convertir-PlagePages {
        param([string]$Plage, [int]$Total)
        if (-not $Plage -or -not $Plage.Trim()) {
            return @(0..($Total - 1))
        }
        $ensemble = New-Object 'System.Collections.Generic.SortedSet[int]'
        foreach ($morceau in ($Plage -split ',')) {
            $m = $morceau.Trim()
            if (-not $m) { continue }
            if ($m -match '^(\d+)-(\d+)$') {
                $a = [int]$matches[1]
                $b = [int]$matches[2]
                if ($b -lt $a) { $tmp = $a; $a = $b; $b = $tmp }
                for ($p = [Math]::Max(1, $a); $p -le [Math]::Min($Total, $b); $p++) {
                    [void]$ensemble.Add($p - 1)
                }
            } elseif ($m -match '^(\d+)$') {
                $p = [int]$matches[1]
                if ($p -ge 1 -and $p -le $Total) {
                    [void]$ensemble.Add($p - 1)
                }
            }
        }
        return @($ensemble)
    }

    $indicesPages = @(Convertir-PlagePages -Plage $PlagePages -Total $nbPages)
    if ($indicesPages.Count -le 0) {
        Retourner-Json @{ ok = $false; erreur = "Aucune page valide dans la plage demandée ($PlagePages) sur $nbPages page(s)." } 1
    }

    # Mode contrôle à blanc (100 % sans papier) pour valider le rendu PDF + imprimante
    if ($TestRendu) {
        $bmpTest = Render-PdfPageBitmap $docPdf ([uint32]$indicesPages[0]) 200
        try {
            $w = $bmpTest.Width
            $h = $bmpTest.Height
        } finally {
            $bmpTest.Dispose()
        }
        Retourner-Json @{
            ok = $true
            test_rendu = $true
            imprimante = $nomImprimanteFinale
            pages = $indicesPages.Count
            largeur_px = $w
            hauteur_px = $h
        } 0
    }

    if ($DialogueSysteme) {
        $dlg = New-Object System.Windows.Forms.PrintDialog
        $dlg.UseEXDialog = $true
        $dlg.AllowSomePages = $true
        $dlg.AllowCurrentPage = $false
        $dlg.AllowSelection = $false
        $dlg.Document = $docImpr

        $owner = New-Object System.Windows.Forms.Form
        $owner.TopMost = $true
        $owner.ShowInTaskbar = $false
        $owner.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
        $owner.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
        $owner.Size = New-Object System.Drawing.Size(1, 1)
        $owner.Opacity = 0.01
        $owner.Show()
        try {
            $owner.Activate()
            $resDlg = $dlg.ShowDialog($owner)
        } finally {
            $owner.Dispose()
        }
        if ($resDlg -ne [System.Windows.Forms.DialogResult]::OK) {
            Retourner-Json @{ ok = $true; annule = $true; imprimante = $docImpr.PrinterSettings.PrinterName } 0
        }
        $nomImprimanteFinale = $docImpr.PrinterSettings.PrinterName
    } else {
        $docImpr.PrintController = New-Object System.Drawing.Printing.StandardPrintController
    }

    # Déterminer les indices de pages finaux (0-based)
    if ($DialogueSysteme -and ($docImpr.PrinterSettings.PrintRange -eq [System.Drawing.Printing.PrintRange]::SomePages)) {
        $pageDebut = [Math]::Max(1, $docImpr.PrinterSettings.FromPage)
        $pageFin = [Math]::Min($nbPages, $docImpr.PrinterSettings.ToPage)
        if ($pageFin -lt $pageDebut) { $pageFin = $pageDebut }
        $indicesPages = @(($pageDebut - 1)..($pageFin - 1))
    }

    $etatImp = @{ pos = 0; indices = $indicesPages }
    $docImpr.add_PrintPage({
        param($sender, $e)
        $posCourante = [int]$etatImp.pos
        $idx = [int]$etatImp.indices[$posCourante]
        $bmp = Render-PdfPageBitmap $docPdf ([uint32]$idx) 250
        try {
            $e.Graphics.Clear([System.Drawing.Color]::White)
            $e.Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $zone = $e.PageBounds
            $ratioX = [double]$zone.Width / [double]$bmp.Width
            $ratioY = [double]$zone.Height / [double]$bmp.Height
            $echelle = [Math]::Min($ratioX, $ratioY)
            $destW = [float]($bmp.Width * $echelle)
            $destH = [float]($bmp.Height * $echelle)
            $destX = [float]($zone.Left + ($zone.Width - $destW) / 2.0)
            $destY = [float]($zone.Top + ($zone.Height - $destH) / 2.0)
            $e.Graphics.DrawImage($bmp, $destX, $destY, $destW, $destH)
        } finally {
            $bmp.Dispose()
        }
        $etatImp.pos = $posCourante + 1
        $e.HasMorePages = ($etatImp.pos -lt $etatImp.indices.Count)
    })

    $docImpr.Print()

    Retourner-Json @{
        ok = $true
        imprime = $true
        imprimante = $nomImprimanteFinale
        pages = $indicesPages.Count
        copies = [int]$docImpr.PrinterSettings.Copies
    } 0
} catch {
    Retourner-Json @{ ok = $false; erreur = $_.Exception.Message } 1
} finally {
    if ($docImpr) { try { $docImpr.Dispose() } catch {} }
    if ($docPdf -and ($docPdf -is [System.IDisposable])) { try { $docPdf.Dispose() } catch {} }
    if ($SupprimerApres -and $PdfPath -and (Test-Path -LiteralPath $PdfPath)) {
        Remove-Item -LiteralPath $PdfPath -Force -ErrorAction SilentlyContinue
    }
}
