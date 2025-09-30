# Midscene YAML Flows

This folder contains YAML-based Midscene flows mirroring the Android TypeScript flows:

- `registration-login.yaml` → `tests/android/registration-login-flow.ts`
- `ktp-flow.yaml` → `tests/android/ktp-flow.ts`
- `face-api-flow.yaml` → `tests/android/face-api-flow.ts`

How to run:

- Use your existing npm script: `npm run yaml` (equivalent to `midscene tests/yaml`).
- Provide env vars as needed, e.g.:
  - `TEST_PHONE` (e.g., `081492048245`)
  - `TEST_OTP` (default `141212`)
  - `APP_API_BASE_URL` when applicable to API-related steps

Notes:

- The YAML uses action-centric prompts that map to Midscene AI actions (`aiAction`, `aiWaitFor`, `aiAssert`).
- Some API-centric behavior from TS (e.g., KTP/Face API calls) is represented as descriptive steps. If you want fully automated API calls inside YAML, we can extend with a custom runner or add a small TS helper the YAML can invoke.
- These are intended as clear, editable scenarios; tune the wording to match your app’s UI labels.
