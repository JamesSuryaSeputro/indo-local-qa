import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'midscene_run';
const FILE = join(DIR, 'registration-cache.json');

export interface RegistrationCache {
  lastPhone?: string;
  lastOtp?: string;
  lastSuccessAt?: string; // ISO timestamp
}

export function loadRegistrationCache(): RegistrationCache {
  try {
    if (existsSync(FILE)) {
      const raw = readFileSync(FILE, 'utf8');
      return JSON.parse(raw || '{}');
    }
  } catch {}
  return {};
}

export function saveRegistrationCache(data: RegistrationCache) {
  try {
    if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
    writeFileSync(FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {}
}

