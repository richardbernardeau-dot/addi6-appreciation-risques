; Crochets de l'installateur NSIS (tauri.conf.json > bundle > windows > nsis > installerHooks).
;
; Mise à jour : l'installateur de Tauri propose par défaut « Désinstaller avant d'installer »,
; ce qui lance l'ancien désinstallateur et sa case « Supprimer les données de l'application »
; (profil, logo, base de retour d'expérience). Pour éviter toute erreur, quand une version est
; déjà installée, on passe l'installateur en mode mise à jour (comme l'option /UPDATE) :
; l'ancienne version n'est jamais désinstallée, les fichiers sont remplacés et les données restent.
; Les libellés de la page sont adaptés dans French.nsh.

; .onGUIInit est créé par MUI2 à la première page : on y branche notre fonction.
!define MUI_CUSTOMFUNCTION_GUIINIT Addi6MiseAJour

; Les variables de Tauri ($UpdateMode…) sont déclarées après ce fichier : la fonction est
; définie dans le crochet NSIS_HOOK_PREFINISHPAGE, inséré plus loin, au niveau global.
!macro NSIS_HOOK_PREFINISHPAGE
  Function Addi6MiseAJour
    ReadRegStr $0 SHCTX "${UNINSTKEY}" "UninstallString"
    ${If} $0 != ""
      StrCpy $UpdateMode 1
    ${EndIf}
  FunctionEnd
!macroend
