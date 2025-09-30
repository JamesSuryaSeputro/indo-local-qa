/**
 * Android Test Configuration
 * Centralized configuration for all Android test cases
 */

export const ANDROID_TEST_CONFIG = {
    // App Configuration
    app: {
        packageName: process.env.EASYCASH_PKG || 'com.easycash.test',
        name: 'Easycash Test',
        timeout: 30000, // 30 seconds default timeout
    },

    // Test Data - Based on actual regression test cases
    testData: {
        // User credentials from existing flow
        testUser: {
            phone: '085887083095',
            otp: '141212',
            email: 'testuser@example.com',
            password: 'TestPass123!',
        },

        // Loan test data
        loan: {
            amount: '1000000', // 1,000,000 IDR
            withdrawalAmount: '500000', // 500,000 IDR
            repaymentPeriod: '30', // 30 days
        },

        // Authentication test data
        authentication: {
            workInfo: {
                company: 'Test Company',
                position: 'Software Engineer',
                salary: '5000000', // 5,000,000 IDR
                workAddress: 'Jakarta, Indonesia',
            },
            ktp: {
                number: '1234567890123456',
                name: 'Test User',
                address: 'Test Address, Jakarta',
            },
        },

        // Registration test data
        registration: {
            phone: '081234567890',
            verificationCode: '123456',
            password: 'TestPass123!',
            confirmPassword: 'TestPass123!',
        },
    },

    // Test Settings
    settings: {
        // Screenshot settings
        screenshotOnFailure: true,
        screenshotPath: './midscene_run/screenshots',

        // Retry settings
        maxRetries: 3,
        retryDelay: 2000, // 2 seconds

        // Wait settings
        defaultWaitTime: 5000, // 5 seconds
        longWaitTime: 15000, // 15 seconds
        shortWaitTime: 1000, // 1 second
    },

    // AI Context for different test types
    aiContext: {
        default: 'If any permission, location, user agreement, or notification popup shows up, choose allow/agree/confirm.',
        
        payment: 'If any permission, location, user agreement, or notification popup shows up, choose allow/agree/confirm. Handle payment security dialogs appropriately.',
        
        kyc: 'If any permission, location, user agreement, or notification popup shows up, choose allow/agree/confirm. Handle camera and file permissions gracefully.',
        
        security: 'If any permission, location, user agreement, or notification popup shows up, choose allow/agree/confirm. Handle security dialogs appropriately.',
        
        error: 'If any permission, location, user agreement, or notification popup shows up, choose allow/agree/confirm. Handle error messages appropriately.',
    },

    // Test Environment
    environment: {
        isProduction: process.env.NODE_ENV === 'production',
        isDevelopment: process.env.NODE_ENV === 'development',
        isTest: process.env.NODE_ENV === 'test',
    },
};

export default ANDROID_TEST_CONFIG;
