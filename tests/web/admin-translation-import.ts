import {chromium} from "playwright";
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
        const domain = new URL(PAGES.adminTranslationImportPage).hostname;

        const context = await browser.newContext();
        let token: string | undefined;

        token = await login(process.env.ADMIN_USERNAME!, process.env.ADMIN_PASSWORD!);

        await setTokenCookie(context, token, domain);
        const page = await context.newPage();
        await page.goto(PAGES.adminTranslationImportPage, { timeout: 90000});

        const agent = new PlaywrightAgent(page);

        await agent.aiWaitFor("wait until the page load", {timeoutMs: 15000});
        await agent.ai("click the 'add text in source language' button")
        await agent.ai("input the source language (是否可用) field with 是否可用");
        await agent.ai("click dropdown with 单选 as the hint then choose the first item (toCustomer) from projects (所属项目) dropdown");
        await agent.ai("input indonesian language (印尼语) field with Ketersediaan");
        await agent.ai("input english language (英语) field with Availability");
        await agent.ai("if the confirm button (确定) is not visible, use the scroll bar in the right to view the confirm button");
        await agent.ai("scroll down until the confirm button (确定) is visible then click it");
        await agent.ai("if a overwrite (覆盖) popup is appeared, click import (翻译源导入)");
        await agent.ai("after the modal is closed, input the source language (关键字) with 是否可用 then click query (查询) button");

        await agent.aiAssert("check inside the source language (源语言) column, it should contains the source language that have been added previously");

        await browser.close();
    })()
);