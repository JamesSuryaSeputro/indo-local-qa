import dotenv from "dotenv";
dotenv.config();

export const BASE_URLS = {
adminBaseUrl: process.env.BASE_URL || "https://test-indo-admin.fintopia.tech",
paymentAdminBaseUrl: process.env.PAYMENT_ADMIN_BASE_URL || "https://test-indo-payment-admin.fintopia.tech",
chidoriBaseUrl: process.env.CHIDORI_BASE_URL || "https://chidori-admin-test.yangqianguan.com"
}

export const PAGES = {
    adminReconciliationManagementPage: `${BASE_URLS.adminBaseUrl}/cash-loan/asset/reconcile`,
    adminReconciliationQueryPage: `${BASE_URLS.adminBaseUrl}/cash-loan/asset/reconcile-search`,
    adminTranslationImportPage: `${BASE_URLS.adminBaseUrl}/globalization/translate-source`,
    adminTranslationQueryPage: `${BASE_URLS.adminBaseUrl}/globalization/translate`,
}

export const API = {
    loginAdminApi: `${BASE_URLS.chidoriBaseUrl}/admin/user/login`,
    paymentAdminReconcileApi: `${BASE_URLS.paymentAdminBaseUrl}/admin/reconcile`
}