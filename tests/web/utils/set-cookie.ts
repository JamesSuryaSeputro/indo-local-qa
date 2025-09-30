import { BrowserContext } from 'playwright';

export async function setTokenCookie(context: BrowserContext, token: string, domain: string) {
    await context.addCookies([
        {
            name: 'YQG_UNITE_TOKEN_TEST',
            value: token,
            domain: domain,
            path: '/',
            httpOnly: true,
            secure: true,
            sameSite: 'Lax'
        }
    ]);
}