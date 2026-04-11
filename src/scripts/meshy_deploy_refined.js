import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';

const REFINE_STATUS_PATH = path.join(process.cwd(), 'src/data/meshy_refine_status.json');
const ASSETS_ROOT = path.join(process.cwd(), 'public/assets');

const CATEGORY_MAP = {
  flower1: 'flowers', flower2: 'flowers', flower3: 'flowers',
  stone1: 'stones', stone2: 'stones',
  rock1: 'rocks', rock2: 'rocks',
  tree1: 'trees', tree2: 'trees'
};

async function downloadFile(url, destPath) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Unexpected response ${response.statusText}`);
  const destDir = path.dirname(destPath);
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(destPath));
}

async function deployRefinedAssets() {
  if (!fs.existsSync(REFINE_STATUS_PATH)) {
    console.error('No refine status file found.');
    return;
  }

  const tasks = JSON.parse(fs.readFileSync(REFINE_STATUS_PATH, 'utf8'));
  const successfulTasks = tasks.filter(t => t.status === 'SUCCEEDED' && t.model_urls?.glb);

  console.log(`🚀 Starting deployment of ${successfulTasks.length} REFINED assets...`);

  for (const task of successfulTasks) {
    const category = CATEGORY_MAP[task.assetId];
    const fileName = `${task.assetId}.glb`; // Overwrite the main file
    const destPath = path.join(ASSETS_ROOT, category, fileName);

    console.log(`  Replacing ${category}/${fileName} with refined version...`);
    
    try {
      await downloadFile(task.model_urls.glb, destPath);
      console.log(`  ✅ ${fileName} Updated!`);
    } catch (err) {
      console.error(`  ❌ Failed to download refined ${task.assetId}:`, err.message);
    }
  }

  console.log('\n✨ Refined assets are now live in the project!');
}

deployRefinedAssets();
