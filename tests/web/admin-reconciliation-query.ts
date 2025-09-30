import {BaseAgentFlow} from "../01-bridge-mode/web-bridge-base-agent";
import {PAGES} from "../config";

export class AdminReconciliationQuery extends BaseAgentFlow {
    async run() {
        await this.agent.connectNewTabWithUrl(PAGES.adminReconciliationQueryPage);
    }
}