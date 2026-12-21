import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root));
const json = async (path) => JSON.parse(await read(path));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

export async function verifyVendor() {
  const metadata = await json('vendor/provenance.json');
  // Fixed paths keep metadata from redirecting validation outside this checkout.
  assert.equal(metadata.name, 'qrcode-generator');
  assert.equal(metadata.file, 'vendor/qrcode.mjs');
  assert.equal(metadata.upstreamFile, 'dist/qrcode.mjs');
  assert.equal(metadata.licenseFile, 'vendor/LICENSE');
  assert.equal(metadata.license, 'MIT');
  const project = await json('package.json');
  const lock = await json('package-lock.json');
  const installed = await json('node_modules/qrcode-generator/package.json');
  const locked = lock.packages['node_modules/qrcode-generator'];
  assert.equal(project.devDependencies[metadata.name], metadata.version);
  assert.equal(locked.version, metadata.version);
  assert.equal(locked.resolved, metadata.archive);
  assert.equal(locked.integrity, metadata.integrity);
  assert.equal(installed.version, metadata.version);
  assert.equal(installed.license, metadata.license);
  assert.equal(metadata.purl, `pkg:npm/qrcode-generator@${metadata.version}`);
  const vendored = await read(metadata.file);
  assert.equal(hash(vendored), metadata.sha256, 'Vendored module checksum mismatch');
  assert.deepEqual(vendored, await read('node_modules/qrcode-generator/dist/qrcode.mjs'), 'Vendored module differs from the installed, integrity-locked package');
  assert.equal(hash(await read(metadata.licenseFile)), metadata.licenseSha256, 'Vendor license checksum mismatch');
  return metadata;
}

if (import.meta.url === new URL(process.argv[1], 'file:').href) {
  await verifyVendor();
  console.log('Vendor version, lock integrity, module bytes and license verified.');
}
