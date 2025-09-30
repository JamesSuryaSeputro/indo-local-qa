# Android Test Suite

This directory contains Android test cases for the Easycash Test app based on the actual regression test cases from the provided documentation.

## Test Cases

### Core Flows
- **`ec-app-flow.ts`** - Main app flow with login functionality
- **`ktp-flow.ts`** - KTP (Indonesian ID card) verification flow

### Loan Operations
- **`loan-confirmation-flow.ts`** - Loan confirmation page flow (借款_确认借款页)
- **`loan-new-homepage-flow.ts`** - New loan homepage flow (借款_新分流首页)

### User Management
- **`registration-login-flow.ts`** - Registration and login flow (注册登录)

### Authentication
- **`authentication-flow.ts`** - Authentication flow (鉴权) including work information and KTP verification

## Configuration

### Test Configuration
- **`test-config.ts`** - Centralized configuration for all test cases
- **`test-runner.ts`** - Test execution runner with reporting

### Environment Variables
```bash
# App package name (default: com.easycash.test)
EASYCASH_PKG=com.easycash.test

# Run specific test flow
RUN_EC_APP_FLOW=1
```

## MySQL Integration

Set these environment variables to enable dynamic data fetching from MySQL:

```bash
# Required DB connection
export MYSQL_HOST=127.0.0.1
export MYSQL_PORT=3306
export MYSQL_USER=root
export MYSQL_PASSWORD=your_password
export MYSQL_DATABASE=easycash
export MYSQL_POOL_LIMIT=10

# Optional fallbacks for login if DB returns no row
export TEST_PHONE=085887083095
export TEST_OTP=141212
```

Schema expectations (adjust queries in `tests/android/db/mysql.ts` and flows accordingly):
- `test_users(phone VARCHAR, otp VARCHAR, active TINYINT, last_used_at DATETIME)`
- `test_work_info(company VARCHAR, position VARCHAR, salary VARCHAR, work_address VARCHAR, active TINYINT, last_used_at DATETIME)`
- `test_ktp_info(ktp_number VARCHAR, full_name VARCHAR, address VARCHAR, active TINYINT, last_used_at DATETIME)`

To run with MySQL-backed data:
```bash
# Example
MYSQL_HOST=... MYSQL_USER=... MYSQL_PASSWORD=... MYSQL_DATABASE=... npm run android:authentication
```

### Connectivity Check and Standalone DB Test

Before running DB-related flows, you can quickly verify reachability:

```bash
npm run db:check
```

To run a standalone connectivity test and optional ad-hoc query:

```bash
# Copy .env.example to .env and fill in values, then
npm run db:test

# Or in one-off fashion
MYSQL_HOST=... MYSQL_USER=... MYSQL_PASSWORD=... MYSQL_DATABASE=... TEST_SQL="SELECT 1 AS ok" npm run db:test
```

If you see ECONNREFUSED/ETIMEDOUT or the host resolves to a private IP (10.x/172.16-31/192.168), connect your corporate VPN or create an SSH tunnel via a bastion:

```bash
ssh -N -L 3306:$MYSQL_HOST:3306 <bastion-user>@<bastion-host>
# Then set MYSQL_HOST=127.0.0.1 and re-run commands
```

## Running Tests

### Run All Tests
```
npm run android:all
```

### Registration/Login: Journey vs. Slices

- Journey (default):
```
npm run android:registration-login
```

- Slices (start mid-flow via deeplinks):
```
REG_LOGIN_MODE=slices npm run android:registration-login
```

Environment options:
- `EASYCASH_SCHEME` (default `easycash`) for deep links
- `EASYCASH_PKG` (default `com.easycash.test`) for app package

State prep is centralized in `tests/android/state-manager.ts`.
