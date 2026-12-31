// Run after editing the kit. The app only loads the small manifest and
// these local previews when browsing, with no runtime geometry to allocate.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const folder = 'src/catalog/riverbank';
await mkdir(folder,{recursive:true});
const server = await createServer({ server:{ host:'127.0.0.1',port:0,hmr:false,open:false } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel:process.env.PLAYWRIGHT_CHANNEL });
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  const entries = await page.evaluate(async()=>{
    const { riverbank,bankKeys } = await import('/src/catalog/riverbank.ts');
    const { compileObject } = await import('/src/editor/objectGeometry.ts');
    const { objectThumbnail } = await import('/src/ui/objectThumbnail.ts');
    return bankKeys.map(key=>{
      const source = riverbank(key);
      const compiled = compileObject(source);
      const size = compiled.bounds.max.clone().sub(compiled.bounds.min).toArray().map(n=>Math.round(n*100)/100);
      const animated = source.paintStrokes.some(s=>s.effect);
      const decorative = !source.sculptEdits.length;
      const preview = objectThumbnail(compiled).toDataURL('image/webp',.92).split(',')[1];
      return {key,count:compiled.baseSplatCount,size,animated,decorative,preview};
    });
  });
  const manifest = {};
  for (const {key,preview,...metadata} of entries) {
    manifest[key]=metadata;
    await writeFile(folder+'/'+key+'.webp',Buffer.from(preview,'base64'));
  }
  await writeFile(folder+'/manifest.json',JSON.stringify(manifest,null,2)+'\n');
} finally {
  await browser?.close();
  await server.close();
}
