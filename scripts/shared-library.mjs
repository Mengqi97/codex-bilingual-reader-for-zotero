import { createReadStream, constants } from 'node:fs';
import { access, copyFile, cp, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
export async function hashFile(file) {
  const hash = createHash('sha256'); for await (const part of createReadStream(file)) hash.update(part); return hash.digest('hex');
}
async function json(file, value) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(value, null, 2)); await rename(temporary, file);
}
async function copyOnce(source, destination) {
  try { await copyFile(source, destination, constants.COPYFILE_EXCL); } catch (error) { if (error.code !== 'EEXIST') throw error; }
}
function within(root, file) { const rel = relative(resolve(root), resolve(file)); return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel); }
export async function publishPaper({ root, sourcePdf, translatedPdf, archiveDirectory, title = '', origin = 'desktop' }) {
  if (!['desktop', 'zotero'].includes(origin)) throw new Error('Invalid library origin');
  root = resolve(root);
  const sha = await hashFile(sourcePdf); const paper = join(root, 'papers', sha);
  await mkdir(join(paper, 'translations'), { recursive: true }); await mkdir(join(paper, 'archives'), { recursive: true });
  await copyOnce(sourcePdf, join(paper, 'source.pdf'));
  await json(join(paper, `metadata.${origin}.json`), { sha256: sha, title: title || basename(sourcePdf), origin, updatedAt: new Date().toISOString() });
  if (translatedPdf) await copyOnce(translatedPdf, join(paper, 'translations', `${await hashFile(translatedPdf)}.pdf`));
  if (archiveDirectory) {
    const manifest = JSON.parse(await readFile(join(archiveDirectory, 'manifest.json'), 'utf8'));
    if (manifest.source?.sha256 !== sha) throw new Error('Archive PDF fingerprint does not match');
    let destination = resolve(archiveDirectory);
    if (!within(join(root, 'archives'), destination)) {
      destination = join(root, 'archives', 'imported', createHash('sha256').update(resolve(archiveDirectory)).digest('hex'), sha);
      await cp(archiveDirectory, destination, { recursive: true, force: false, errorOnExist: false });
    }
    const id = createHash('sha256').update(destination).digest('hex');
    await json(join(paper, 'archives', `${id}.json`), { path: relative(root, destination), origin, updatedAt: new Date().toISOString() });
  }
  return { sha256: sha, directory: paper };
}
export async function listLibrary(root) {
  const directory = join(root, 'papers');
  let names; try { names = await readdir(directory); } catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const result = [];
  for (const sha of names.filter(name => /^[a-f0-9]{64}$/.test(name))) {
    const paper = join(directory, sha);
    try {
      const metadata = [];
      for (const origin of ['desktop', 'zotero']) { try { metadata.push(JSON.parse(await readFile(join(paper, `metadata.${origin}.json`), 'utf8'))); } catch {} }
      metadata.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
      const translations = (await readdir(join(paper, 'translations'))).filter(name => /^[a-f0-9]{64}\.pdf$/.test(name)).map(name => join(paper, 'translations', name));
      const archives = [];
      for (const name of await readdir(join(paper, 'archives'))) {
        if (!/^[a-f0-9]{64}\.json$/.test(name)) continue;
        const entry = JSON.parse(await readFile(join(paper, 'archives', name), 'utf8'));
        const target = resolve(root, entry.path);
        if (within(join(root, 'archives'), target)) { await access(join(target, 'manifest.json')); archives.push(target); }
      }
      result.push({ sha256: sha, title: metadata[0]?.title || sha, source: join(paper, 'source.pdf'), translations, archives });
    } catch { /* An interrupted import must not hide other papers. */ }
  }
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  let input = ''; for await (const chunk of process.stdin) input += chunk;
  const request = JSON.parse(input);
  const result = request.action === 'publish' ? await publishPaper(request) : await listLibrary(request.root);
  console.log(JSON.stringify(result));
}
