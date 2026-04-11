import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const API_KEY = process.env.VITE_MESHY_API_KEY;
const BASE_URL = 'https://api.meshy.ai/openapi/v2';

async function getTaskStatus(taskId) {
  const response = await fetch(`${BASE_URL}/text-to-3d/${taskId}`, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${API_KEY}` }
  });
  return response.json();
}

async function monitor() {
  const tasksPath = path.join(process.cwd(), 'src/data/meshy_batch_status.json');
  if (!fs.existsSync(tasksPath)) {
    console.log('No batch status file found.');
    return;
  }

  let tasks = JSON.parse(fs.readFileSync(tasksPath, 'utf8'));
  let updated = false;

  console.log(`Monitoring ${tasks.length} tasks...`);

  for (let task of tasks) {
    if (task.status === 'SUCCEEDED' || task.status === 'FAILED') continue;

    try {
      const statusData = await getTaskStatus(task.taskId);
      if (statusData.status !== task.status || statusData.progress !== task.progress) {
        task.status = statusData.status;
        task.progress = statusData.progress;
        task.model_urls = statusData.model_urls;
        updated = true;
        console.log(`Task ${task.taskId} (${task.assetId} v${task.variation}): ${task.status} (${task.progress || 0}%)`);
      }
    } catch (e) {
       // Silent error for monitoring
    }
  }

  if (updated) {
    fs.writeFileSync(tasksPath, JSON.stringify(tasks, null, 2));
  }

  const inProgress = tasks.filter(t => t.status !== 'SUCCEEDED' && t.status !== 'FAILED').length;
  console.log(`\nSummary: ${tasks.filter(t => t.status === 'SUCCEEDED').length} Succeeded, ${inProgress} In Progress, ${tasks.filter(t => t.status === 'FAILED').length} Failed.`);

  if (inProgress > 0) {
    console.log('Still monitoring... next check in 30 seconds.');
    setTimeout(monitor, 30000);
  } else {
    console.log('All tasks completed!');
  }
}

monitor();
