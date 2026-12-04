// dist/models altındaki .glb dosyalarını gömülü (base64) glTF JSON'a çevirir.
// Yalnızca .glb sunmayan statik barındırma (ör. claude.ai artifact) için kullanılır.
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2] || 'dist/models';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

for (const file of walk(root).filter((f) => f.endsWith('.glb'))) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('GLB değil: ' + file);
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4);
    const chunk = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8'));
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  if (bin && json.buffers?.length) {
    json.buffers[0] = { byteLength: json.buffers[0].byteLength, uri: 'data:application/octet-stream;base64,' + bin.toString('base64') };
  }
  // GLB içindeki görseller bufferView üzerinden okunur, ayrıca işlem gerekmez
  fs.writeFileSync(file.replace(/\.glb$/, '.json'), JSON.stringify(json));
  fs.unlinkSync(file);
}
console.log('GLB → JSON dönüştürüldü:', root);
