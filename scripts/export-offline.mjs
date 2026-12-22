// Run after npm run build. Keep the hosted build unchanged for /api/customer.
import {readFile,writeFile} from 'node:fs/promises';
const image=async name=>'data:image/webp;base64,'+(await readFile('dist/'+name)).toString('base64');
let html=await readFile('dist/index.html','utf8');
const cover=await image('assets/title-street.webp');
html=html.replaceAll('image-set(url(./assets/title-street.webp) type("image/webp"),url(./assets/title-street.png) type("image/png"))','url('+cover+')');
for(const path of ['assets/dispatch-riders.webp','art/mohalla-panels.webp']){
  html=html.replaceAll(path.startsWith('assets/')?'./'+path:path,await image(path));
}
if(/(?:title-street|dispatch-riders|mohalla-panels)\.(png|webp)/.test(html))throw Error('Unresolved art in offline build');
await writeFile('dist/A-Street-Too-Far.html',html);
