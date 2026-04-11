import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';

const TASKS_PATH = path.join(process.cwd(), 'src/data/meshy_batch_status.json');
const ASSETS_ROOT = path.join(process.cwd(), 'public/assets');

async function downloadFile(url, destPath) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Unexpected response ${response.statusText}`);
  const destDir = path.dirname(destPath);
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(destPath));
}

async function deployAssets() {
  if (!fs.existsSync(TASKS_PATH)) {
    console.error('No tasks file found at ' + TASKS_PATH);
    return;
  }

  const tasks = JSON.parse(fs.readFileSync(TASKS_PATH, 'utf8'));
  const successfulTasks = tasks.filter(t => t.status === 'SUCCEEDED' && t.model_urls?.glb);

  console.log(`Starting deployment of ${successfulTasks.length} successful assets...`);

  for (const task of successfulTasks) {
    const fileName = `${task.assetId}_v${task.variation}.glb`;
    const destPath = path.join(ASSETS_ROOT, task.category, fileName);

    process.stdout.write(`  Downloading ${fileName}... `);
    
    if (fs.existsSync(destPath)) {
        console.log('Already exists, skipping.');
        continue;
    }

    try {
      await downloadFile(task.model_urls.glb, destPath);
      console.log('Done.');
    } catch (err) {
      console.log('Failed: ' + err.message);
    }
  }

  console.log('\nDeployment process complete!');
}

deployAssets();
