// Takes the screenshots listed in shots.json: headless Chrome opens each ?shot= scene from the
// local server (node serve.ts), the game draws the frame and puts its own canvas, as a JPEG, in
// the page; this script cuts it out and writes it to screenshots/.
//   node serve.ts --port 8123 &   then   node shoot.ts [chrome path]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const chrome = process.argv[2] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const shots: { name: string; query: string }[] = JSON.parse(readFileSync('shots.json', 'utf8'));
mkdirSync('screenshots', { recursive: true });
for (const shot of shots) {
  const dom = execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,720',
    '--virtual-time-budget=20000', '--dump-dom', `http://localhost:8123/${shot.query}`,
  ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const match = dom.match(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/);
  if (!match) throw new Error(`no frame for ${shot.name}`);
  const bytes = Buffer.from(match[1], 'base64');
  writeFileSync(`screenshots/${shot.name}`, bytes);
  console.log(`${shot.name}: ${bytes.length} bytes`);
}
