use std::fs;
use std::path::{Path, PathBuf};

// Accès aux fichiers d'affaire. Les chemins viennent des fenêtres Ouvrir / Enregistrer
// de Windows (choix de l'utilisateur) ou de la liste des affaires récentes.

#[tauri::command]
fn lire_fichier(chemin: String) -> Result<String, String> {
    fs::read_to_string(&chemin).map_err(|e| format!("Lecture impossible de {chemin} : {e}"))
}

/// Écrit d'abord dans un fichier temporaire puis le renomme : un fichier d'affaire
/// n'est jamais laissé à moitié écrit (coupure, Drive qui synchronise…).
#[tauri::command]
fn ecrire_fichier(chemin: String, contenu: String) -> Result<(), String> {
    let cible = PathBuf::from(&chemin);
    let tmp = cible.with_extension("addi6ar.tmp");
    fs::write(&tmp, contenu).map_err(|e| format!("Écriture impossible de {chemin} : {e}"))?;
    fs::rename(&tmp, &cible).map_err(|e| format!("Écriture impossible de {chemin} : {e}"))
}

/// Copie le fichier dans le sous-dossier « archives » voisin, sans jamais écraser une archive.
#[tauri::command]
fn archiver_fichier(chemin: String) -> Result<String, String> {
    let source = Path::new(&chemin);
    if !source.exists() {
        return Err(format!("Fichier introuvable : {chemin}"));
    }
    let dossier = source.parent().ok_or("Dossier introuvable")?.join("archives");
    fs::create_dir_all(&dossier).map_err(|e| format!("Création du dossier archives impossible : {e}"))?;
    let nom = source.file_stem().and_then(|s| s.to_str()).unwrap_or("affaire");
    let ext = source.extension().and_then(|s| s.to_str()).unwrap_or("addi6ar");
    let mut cible = dossier.join(format!("{nom}.{ext}"));
    let mut n = 2;
    while cible.exists() {
        cible = dossier.join(format!("{nom}_{n}.{ext}"));
        n += 1;
    }
    fs::copy(source, &cible).map_err(|e| format!("Archivage impossible : {e}"))?;
    Ok(cible.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![lire_fichier, ecrire_fichier, archiver_fichier])
        .run(tauri::generate_context!())
        .expect("erreur au lancement de l'appli");
}
