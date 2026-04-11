import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

const API_KEY = process.env.VITE_MESHY_API_KEY;
const API_URL = 'https://api.meshy.ai/openapi/v2/text-to-3d';

async function monitorRefineTasks() {
  const statusFilePath = path.join(__dirname, '../data/meshy_refine_status.json');
  if (!fs.existsSync(statusFilePath)) {
    console.error('Refine status file not found.');
    return;
  }

  let tasks = JSON.parse(fs.readFileSync(statusFilePath, 'utf8'));
  let allDone = true;

  console.log(`\n🔍 Monitoring Refine Tasks...`);

  for (let task of tasks) {
    if (task.status === 'SUCCEEDED' || task.status === 'FAILED') continue;

    try {
      const response = await fetch(`${API_URL}/${task.refineTaskId}`, {
        headers: { Authorization: `Bearer ${API_KEY}` }
      });
      const data = await response.json();

      task.status = data.status;
      task.progress = data.progress;
      
      if (data.status === 'SUCCEEDED') {
        task.model_urls = data.model_urls;
        console.log(`✅ ${task.assetId} COMPLETED!`);
      } else if (data.status === 'FAILED') {
        console.error(`❌ ${task.assetId} FAILED: ${data.message}`);
      } else {
        console.log(`⏳ ${task.assetId}: ${data.status} (${data.progress}%)`);
        allDone = false;
      }
    } catch (err) {
      console.error(`Error checking ${task.assetId}:`, err.message);
      allDone = false;
    }
  }

  fs.writeFileSync(statusFilePath, JSON.stringify(tasks, null, 2));

  if (allDone) {
    console.log('\n🎉 ALL REFINE TASKS FINISHED!');
  } else {
    console.log('\n😴 Some tasks still in progress. Run again in a few minutes.');
  }
}

monitorRefineTasks();
