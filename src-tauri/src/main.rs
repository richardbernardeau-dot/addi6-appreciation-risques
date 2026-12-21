// Empêche l'ouverture d'une console Windows en plus de la fenêtre de l'appli.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    addi6_ar_lib::run()
}
