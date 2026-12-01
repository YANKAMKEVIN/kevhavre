// Serveur de prévisualisation des parcours (vite preview sur dist/).
// Le port se change avec E2E_PORT : sur une machine partagée, un autre jeu peut déjà occuper le port
// par défaut. On vérifie donc toujours que la page servie est bien Kevhavre avant de jouer.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** @param {number} portParDefaut @returns {Promise<{ url: string, stop: () => void }>} */
export async function serveur(portParDefaut) {
  const port = Number(process.env.E2E_PORT ?? portParDefaut);
  const url = `http://127.0.0.1:${port}/`;
  const proc = spawn(process.execPath, [join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  let fini = false;
  proc.on('exit', () => (fini = true));
  const stop = () => proc.kill();
  const limite = Date.now() + 30000;
  for (;;) {
    if (fini) throw new Error(`le serveur de prévisualisation n'a pas démarré : le port ${port} est sans doute pris (essayez E2E_PORT=…)`);
    try {
      const r = await fetch(url);
      if (r.ok) {
        // Laisse à un serveur refusé (port pris) le temps de s'arrêter avant de croire la réponse.
        await new Promise((ok) => setTimeout(ok, 300));
        if (fini) continue;
        if (!(await r.text()).includes('<title>Kevhavre</title>')) {
          stop();
          throw new Error(`le port ${port} sert une autre page que Kevhavre (essayez E2E_PORT=…)`);
        }
        return { url, stop };
      }
    } catch (e) {
      if (String(e.message).includes('E2E_PORT')) throw e;
    }
    if (Date.now() > limite) {
      stop();
      throw new Error('serveur de prévisualisation muet');
    }
    await new Promise((ok) => setTimeout(ok, 250));
  }
}
