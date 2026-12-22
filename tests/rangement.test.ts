import { beforeEach, describe, expect, it, vi } from 'vitest';

const appels: string[] = [];
vi.mock('@tauri-apps/api/core', () => ({ invoke: async (_cmd: string, args: { chemin: string }) => void appels.push(args.chemin) }));
vi.mock('../src/storage/fichier', () => ({ estTauri: () => true }));

const stock = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => stock.get(k) ?? null, setItem: (k: string, v: string) => void stock.set(k, v), removeItem: (k: string) => void stock.delete(k) });

const { creerDossierAffaire } = await import('../src/storage/rangement');
const { nouvelleAffaire } = await import('../src/model/affaire');

describe('rangement avec des dossiers quelconques', () => {
  beforeEach(() => {
    appels.length = 0;
    stock.set('addi6ar.profil', JSON.stringify({ dossierClients: 'D:\\OneDrive\\Sécurité machines\\Mes clients', dossierFournisseurs: 'E:\\Partage\\Constructeurs' }));
  });

  it('client : <dossier choisi>\\<client>\\<machine>, sans dépendre des noms de Richard', async () => {
    const a = nouvelleAffaire('x');
    a.identification.type = 'client';
    a.identification.client = 'Client: Exemple?';
    a.identification.dossierMachine = 'Presse PH/200';
    expect(await creerDossierAffaire(a)).toEqual({ dossier: 'D:\\OneDrive\\Sécurité machines\\Mes clients\\Client- Exemple-\\Presse PH-200' });
  });

  it('fournisseur, sans sous-dossier machine', async () => {
    const a = nouvelleAffaire('x');
    a.identification.type = 'fournisseur';
    a.identification.client = 'Constructeur Exemple';
    expect(await creerDossierAffaire(a)).toEqual({ dossier: 'E:\\Partage\\Constructeurs\\Constructeur Exemple' });
    expect(appels).toEqual(['E:\\Partage\\Constructeurs\\Constructeur Exemple']);
  });

  it('dossier non réglé : message clair', async () => {
    stock.set('addi6ar.profil', JSON.stringify({}));
    const a = nouvelleAffaire('x');
    a.identification.client = 'Client Exemple';
    const r = await creerDossierAffaire(a);
    expect('erreur' in r && r.erreur).toMatch(/non réglé dans « Mon profil »/);
  });
});
