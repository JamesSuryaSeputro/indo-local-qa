import 'dotenv/config';
import { execSync } from 'node:child_process';

type Status = 'PASSED' | 'FAILED';

interface TestCase {
  name: string;
  file: string;
  timeoutMs: number;
}

const TESTS: TestCase[] = [
  { name: 'Registration Login', file: 'registration-login-flow.ts', timeoutMs: 8 * 60_000 },
  { name: 'KTP Flow', file: 'ktp-flow.ts', timeoutMs: 12 * 60_000 },
//   { name: 'KTP Info Form', file: 'ktp-info-form.ts', timeoutMs: 5 * 60_000 },
  { name: 'Face API Flow', file: 'face-api-flow.ts', timeoutMs: 8 * 60_000 },
];

function runOne(test: TestCase): Status {
  const start = Date.now();
  console.log(`\n📱 Running: ${test.name}`);
  console.log(`📄 File: ${test.file}`);
  console.log('─'.repeat(50));
  try {
    execSync(`npx tsx tests/android/${test.file}` , {
      stdio: 'inherit',
      env: process.env,
      timeout: test.timeoutMs,
    });
    const dur = Date.now() - start;
    console.log(`✅ ${test.name} - PASSED (${dur}ms)`);
    return 'PASSED';
  } catch (e: any) {
    const dur = Date.now() - start;
    console.log(`❌ ${test.name} - FAILED (${dur}ms)`);
    console.log(`   Error: ${e?.message || e}`);
    return 'FAILED';
  }
}

async function main() {
  // Always run registration-login first
  const first = TESTS[0];
  const s1 = runOne(first);
  if (s1 !== 'PASSED') {
    process.exitCode = 1;
    return;
  }

  // Continue with KTP Flow if registration-login succeeded
  const second = TESTS[1];
  const s2 = runOne(second);
  process.exitCode = s2 === 'PASSED' ? 0 : 2;
}

main().catch((e) => {
  console.error('Runner error:', e?.stack || e?.message || e);
  process.exit(99);
});

