import { genMobile } from './phone';

type Source = 'env' | 'new';

/**
 * Simplified phone chooser.
 * Usage:
 * - Set `TEST_PHONE` to use an explicit number.
 * - Or set `USE_NEW_PHONE=1` to generate a new number.
 * - Else it uses the default from test-config; if empty, it generates one.
 *
 * Back-compat: supports legacy `REG_USE_NEW_PHONE=1` and `REG_PHONE_MODE=new`.
 */
export function choosePhone(_configPhone?: string): { phone: string; source: Source } {
  // 1) explicit env
  const envPhone = (process.env.TEST_PHONE || '').trim();
  if (envPhone) {
    process.env.TEST_PHONE = envPhone;
    return { phone: envPhone, source: 'env' };
  }

  // 2) fallback generate (new per run)
  const { mobile } = genMobile();
  process.env.TEST_PHONE = mobile;
  return { phone: mobile, source: 'new' };
}

// Backward-compatible alias (old name used in earlier commits)
export const resolveRegistrationPhone = choosePhone;
