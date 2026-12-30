// Carries a photo dropped on the front page over to the editor. It stays in this browser.
const KEY = './handoff-photo';
export async function giveHandoff(file) {
  const c = await caches.open('pixel-lab-handoff');
  await c.put(KEY, new Response(file, { headers: { 'Content-Type': file.type } }));
}
export async function takeHandoff() {
  const c = await caches.open('pixel-lab-handoff');
  const r = await c.match(KEY);
  return r ? r.blob() : null; // kept until the next photo, so going back and picking another strip works
}
