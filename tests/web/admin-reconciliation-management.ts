import {chromium} from "playwright";
import {PAGES} from "../config";
import {login} from "./api/login-handler";
import {setTokenCookie} from "./utils/set-cookie";
import {uploadFile} from "./api/recon-file-upload";
import {PlaywrightAgent} from "@midscene/web";
import config from "./fixtures/flow.config.json";
import dotenv from "dotenv";
import path from "path";

dotenv.config({path: path.resolve(process.cwd(), '../../.env')});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

Promise.resolve(
    (async () => {
        const browser = await chromium.launch({
            headless: false,
            slowMo: 500
        });
        const domain = new URL(PAGES.adminReconciliationManagementPage).hostname;

        const context = await browser.newContext();
        let token: string | undefined;
        let fileName: string | undefined;

        token = await login(process.env.ADMIN_USERNAME!, process.env.ADMIN_PASSWORD!);

        if (config.uploadFile) {
            const file = await uploadFile(config.fileName, config.paymentProvider, token);
            fileName = file.body.fileName;
        }

        await setTokenCookie(context, token, domain);
        const page = await context.newPage();
        await page.goto(PAGES.adminReconciliationManagementPage, { timeout: 90000});

        const agent = new PlaywrightAgent(page);

        await agent.aiWaitFor("wait until the page to load");
        await agent.aiTap("Click the dropdown below Payment Channel text on the right side of bill status", {deepThink: true});
        await agent.ai("type BNI_V2 inside of the dropdown");
        await agent.aiTap("click BNI_V2 from the dropdown", { deepThink: true });
        await agent.aiTap("search button");
        // await agent.aiAssert("verify the uploaded file filename is " + fileName);
        await agent.aiTap("download");
    })()
);