import { chromium } from "playwright";
import {PAGES} from "../config";
import {login} from "./api/login-handler";
import {setTokenCookie} from "./utils/set-cookie";
import {PlaywrightAgent} from "@midscene/web";
import dotenv from "dotenv";
import path from "path";

dotenv.config({path: path.resolve(process.cwd(), '../../.env')});

Promise.resolve(
    (async () => {
        const browser = await chromium.launch({
            headless: false,
            slowMo: 500
        });
        const domain = new URL(PAGES.adminTranslationQueryPage).hostname;

        const context = await browser.newContext();
        let token: string | undefined;

        token = await login(process.env.ADMIN_USERNAME!, process.env.ADMIN_PASSWORD!);

        await setTokenCookie(context, token, domain);
        const page = await context.newPage();
        await page.goto(PAGES.adminTranslationQueryPage, { timeout: 90000});

        const agent = new PlaywrightAgent(page);

        await agent.aiWaitFor("wait until the translation query page is displayed and finished loading", { timeoutMs : 15000 });
        await agent.ai("select language dropdown with Indonesia and input the source language (关键字) with 是否可用 then click query (查询) button");
        await agent.ai("wait until it doesn't show the progress bar and finished loading");

        await agent.aiAssert("verify the imported translation '是否可用' is in source language (源语言) list");
        await agent.aiAssert("verify the imported translation 'Ketersediaan' is in target language (目标语言) list");

        await browser.close();
    })()
);