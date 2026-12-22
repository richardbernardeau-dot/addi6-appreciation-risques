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

/// Écrit un export (PDF, Excel) reçu en base64. Même principe : temporaire puis renommage.
#[tauri::command]
fn ecrire_binaire(chemin: String, base64: String) -> Result<(), String> {
    use base64::Engine;
    let octets = base64::engine::general_purpose::STANDARD
        .decode(base64.as_bytes())
        .map_err(|e| format!("Données d'export invalides : {e}"))?;
    let cible = PathBuf::from(&chemin);
    let tmp = cible.with_extension("export.tmp");
    fs::write(&tmp, octets).map_err(|e| format!("Écriture impossible de {chemin} : {e}"))?;
    fs::rename(&tmp, &cible).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("Écriture impossible de {chemin} (fichier ouvert dans un autre logiciel ?) : {e}")
    })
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

/// Sous-dossiers d'un dossier (noms seulement, triés) ; liste vide si le dossier n'existe pas.
#[tauri::command]
fn lister_dossiers(chemin: String) -> Result<Vec<String>, String> {
    let d = Path::new(&chemin);
    if !d.is_dir() {
        return Ok(vec![]);
    }
    let mut noms: Vec<String> = fs::read_dir(d)
        .map_err(|e| format!("Lecture du dossier impossible : {e}"))?
        .filter_map(|e| e.ok())
        .filter(|e| e.path().is_dir())
        .filter_map(|e| e.file_name().to_str().map(|s| s.to_string()))
        .collect();
    noms.sort_by_key(|n| n.to_lowercase());
    Ok(noms)
}

/// Crée un dossier (et ses parents) s'il n'existe pas.
#[tauri::command]
fn creer_dossier(chemin: String) -> Result<(), String> {
    fs::create_dir_all(&chemin).map_err(|e| format!("Création du dossier {chemin} impossible : {e}"))
}

// Base de retour d'expérience : retex.json dans le dossier de données de l'appli
// (%APPDATA%\fr.addi6.appreciation-risques), que les mises à jour ne touchent pas.
fn fichier_retex(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    use tauri::Manager;
    let dossier = app.path().app_data_dir().map_err(|e| format!("Dossier de données introuvable : {e}"))?;
    fs::create_dir_all(&dossier).map_err(|e| format!("Création du dossier de données impossible : {e}"))?;
    Ok(dossier.join("retex.json"))
}

#[tauri::command]
fn chemin_base_retex(app: tauri::AppHandle) -> Result<String, String> {
    Ok(fichier_retex(&app)?.to_string_lossy().into_owned())
}

#[tauri::command]
fn lire_base_retex(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let f = fichier_retex(&app)?;
    if !f.exists() {
        return Ok(None);
    }
    fs::read_to_string(&f).map(Some).map_err(|e| format!("Lecture de la base impossible : {e}"))
}

/// Écrit la base via un fichier temporaire, et garde la version précédente en retex.precedent.json.
#[tauri::command]
fn ecrire_base_retex(app: tauri::AppHandle, contenu: String) -> Result<(), String> {
    let f = fichier_retex(&app)?;
    let tmp = f.with_extension("json.tmp");
    fs::write(&tmp, contenu).map_err(|e| format!("Écriture de la base impossible : {e}"))?;
    if f.exists() {
        let _ = fs::copy(&f, f.with_file_name("retex.precedent.json"));
    }
    fs::rename(&tmp, &f).map_err(|e| format!("Écriture de la base impossible : {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            lire_fichier,
            ecrire_fichier,
            ecrire_binaire,
            archiver_fichier,
            chemin_base_retex,
            lire_base_retex,
            ecrire_base_retex,
            lister_dossiers,
            creer_dossier
        ])
        .run(tauri::generate_context!())
        .expect("erreur au lancement de l'appli");
}
