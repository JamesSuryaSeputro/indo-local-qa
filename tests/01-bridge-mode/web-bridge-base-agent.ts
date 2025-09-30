import 'dotenv/config';
import { AgentOverChromeBridge } from "@midscene/web/bridge-mode";

export abstract class BaseAgentFlow {
    protected agent: AgentOverChromeBridge;

    constructor(agent?: AgentOverChromeBridge) {
        this.agent = agent ?? new AgentOverChromeBridge();
    }

    abstract run(): Promise<void>;
}