import { BaseAgentFlow } from "./web-bridge-base-agent";
import {PAGES} from "../config";
import "dotenv/config";

export class AdminTranslationQuery extends BaseAgentFlow {
    async run() {
        await this.agent.connectNewTabWithUrl(PAGES.adminTranslationQueryPage);

        await this.agent.aiWaitFor("wait until the translation query page is displayed and finished loading", { timeoutMs : 15000 });
        await this.agent.ai("select language dropdown with Indonesia and input the source language (关键字) with 是否可用 then click query (查询) button");
        await this.agent.ai("wait until it doesn't show the progress bar and finished loading");

        await this.agent.aiAssert("verify the imported translation '是否可用' is in source language (源语言) list");
        await this.agent.aiAssert("verify the imported translation 'Ketersediaan' is in target language (目标语言) list");
    }
}

(async () => {
    const flow = new AdminTranslationQuery();
    await flow.run();
})();