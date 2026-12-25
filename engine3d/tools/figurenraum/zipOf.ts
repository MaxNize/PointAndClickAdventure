// Kleinste ZIP-Datei für die Tests: alle Einträge gespeichert, nicht gepackt.
export function zipOf(files: readonly (readonly [string, Uint8Array])[]): Buffer<ArrayBuffer> {
  const body: Buffer[] = [], list: Buffer[] = [];
  let at = 0;
  for (const [name, data] of files) {
    const local = Buffer.alloc(30), entry = Buffer.alloc(46), label = Buffer.from(name);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(label.length, 26);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt32LE(data.length, 20); entry.writeUInt16LE(label.length, 28); entry.writeUInt32LE(at, 42);
    body.push(local, label, Buffer.from(data)); list.push(entry, label); at += 30 + label.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(at, 16);
  return Buffer.concat([...body, ...list, end]);
}
