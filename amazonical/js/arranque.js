// Ajustes guardados y calidad: se definen antes de que cargue el motor de la selva, que los lee una sola vez.
const CALIDAD = {
  fluido: { tex: 512, cliff: [2048, 512], cliffGrid: [230, 52], ground: 0.8, shadow: 1536, dpr: 1, msaa: 0, grass: 5200, ferns: 230, bushes: 150, broad: 90, palms: 26, cover: 420, pebbles: 260, vines: 90, litter: 420, treeDepth: 4, treeCards: 0.8, rimTrees: 28, midTrees: 22, farTrees: 40, sideTrees: 34, refl: 0.3, half: 0.5, vol: 6, ao: [1, 3], pcss: [4, 6], mist: 60, spray: 200, motes: 60, lambert: true, bloom: false, efectos: 0, cerca: 15, lejos: 0.75 },
  equilibrado: { tex: 1024, cliff: [4096, 1024], cliffGrid: [360, 80], ground: 0.6, shadow: 2048, dpr: 1.3, msaa: 0, grass: 9000, ferns: 330, bushes: 210, broad: 130, palms: 30, cover: 700, pebbles: 500, vines: 150, litter: 900, treeDepth: 5, treeCards: 0.55, rimTrees: 32, midTrees: 30, farTrees: 60, sideTrees: 38, refl: 0.3, half: 0.5, vol: 8, ao: [1, 4], pcss: [5, 8], mist: 160, spray: 700, motes: 160, lambert: true, bloom: true, efectos: 1, cerca: 20, lejos: 1 },
  alto: { tex: 1024, cliff: [4096, 1024], cliffGrid: [520, 110], ground: 0.45, shadow: 4096, dpr: 1.8, msaa: 4, grass: 15000, ferns: 480, bushes: 280, broad: 190, palms: 40, cover: 1100, pebbles: 900, vines: 220, litter: 1700, treeDepth: 5, treeCards: 0.8, rimTrees: 36, midTrees: 44, farTrees: 90, sideTrees: 42, refl: 0.35, half: 0.5, vol: 14, ao: [2, 4], pcss: [8, 12], mist: 260, spray: 1200, motes: 260, lambert: false, bloom: true, efectos: 2, cerca: 32, lejos: 1.4 },
};
export const OPCIONES = { sombras: ['apagadas', 'duras', 'suaves'], rendimiento: Object.keys(CALIDAD), dificultad: ['explorador', 'superviviente', 'amazonico'] };
export const guardado = {
  leer(k) { try { return JSON.parse(localStorage.getItem('amazonical-' + k)); } catch { return null; } },
  poner(k, v) { try { if (v === null) localStorage.removeItem('amazonical-' + k); else localStorage.setItem('amazonical-' + k, JSON.stringify(v)); } catch { /* sin almacenamiento la partida dura lo que dura la pantalla */ } },
};
export const ajustes = { sombras: 'suaves', rendimiento: (navigator.deviceMemory ?? 8) <= 4 ? 'fluido' : 'equilibrado', dificultad: 'superviviente' };
{ const v = { ...guardado.leer('ajustes'), ...Object.fromEntries(new URLSearchParams(location.search)) }; for (const k in OPCIONES) if (OPCIONES[k].includes(v[k])) ajustes[k] = v[k]; }
// Si dos veces seguidas no terminó de abrir, al teléfono no le alcanzó la memoria (Safari cierra la página sin avisar): baja la calidad.
{ const n = (guardado.leer('abriendo') || 0) + 1; if (n > 2 && ajustes.rendimiento !== 'fluido') { ajustes.rendimiento = 'fluido'; guardado.poner('ajustes', ajustes); } guardado.poner('abriendo', n); }
globalThis.SELVA = { ...CALIDAD[ajustes.rendimiento], name: ajustes.rendimiento === 'fluido' ? 'baja' : 'media', game: true };

import('./juego.js').then(() => {
  guardado.poner('abriendo', null); if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http') || new URLSearchParams(location.search).has('manual') || new URLSearchParams(location.search).has('apk')) return; // el APK ya trae todo adentro
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(async (r) => { const { TODOS } = await import('./sonido.js'), l = performance.getEntriesByType('resource').map((e) => e.name.split('?')[0]).filter((u) => u.startsWith(location.origin)); r.active.postMessage([location.origin + location.pathname, ...l, ...TODOS.map((s) => new URL(`sonidos/${s}.mp3`, location.href).href)]); }).catch(() => {}); // sin permiso para guardar se juega igual, con internet
}, (e) => { document.getElementById('cargaMsg').textContent = 'No se pudo abrir el juego. Actualizá el navegador (en Android, Chrome y Android System WebView) y probá de nuevo. (' + e.message + ')'; throw e; });
