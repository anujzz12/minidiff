!macro customInstall
  CreateDirectory "$SMPROGRAMS\MiniDiff"


  WriteIniStr "$SMPROGRAMS\MiniDiff\MiniDiff on GitHub.url" "InternetShortcut" "URL" "https://github.com/anujzz12/minidiff"


  CreateShortCut "$SMPROGRAMS\MiniDiff\Uninstall MiniDiff.lnk" "$INSTDIR\Uninstall MiniDiff.exe"
!macroend

!macro customUnInstall
  Delete "$SMPROGRAMS\MiniDiff\MiniDiff on GitHub.url"
  Delete "$SMPROGRAMS\MiniDiff\Uninstall MiniDiff.lnk"
  RMDir "$SMPROGRAMS\MiniDiff"
!macroend
