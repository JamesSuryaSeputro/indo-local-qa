import {BaseAgentFlow} from "./web-bridge-base-agent";
import {PAGES} from "../config";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

export class AdminTranslationImport extends BaseAgentFlow {

    async run() {
        await this.agent.connectNewTabWithUrl(PAGES.adminTranslationImportPage);

        await this.agent.aiWaitFor("wait until the page load", { timeoutMs: 15000 });
        await this.agent.ai("click the 'add text in source language' button")
        await this.agent.ai("input the source language (是否可用) field with 是否可用");
        await this.agent.ai("click dropdown with 单选 as the hint then choose the first item (toCustomer) from projects (所属项目) dropdown");
        await this.agent.ai("input indonesian language (印尼语) field with Ketersediaan");
        await this.agent.ai("input english language (英语) field with Availability");
        await this.agent.ai("if the confirm button (确定) is not visible, use the scroll bar in the right to view the confirm button");
        await this.agent.ai("scroll down until the confirm button (确定) is visible then click it");
        await this.agent.ai("if a overwrite (覆盖) popup is appeared, click import (翻译源导入)");
        await this.agent.ai("after the modal is closed, input the source language (关键字) with 是否可用 then click query (查询) button");

        await this.agent.aiAssert("check inside the source language (源语言) column, it should contains the source language that have been added previously");
    }
}

(async () => {
    const flow = new AdminTranslationImport();
    await flow.run();
})();