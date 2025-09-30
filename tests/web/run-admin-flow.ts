import { AgentOverChromeBridge } from "@midscene/web/bridge-mode";
import { AdminTranslationImport } from "../01-bridge-mode/admin-translation-import";
import { AdminTranslationQuery } from "../01-bridge-mode/admin-translation-query";
// import { AdminReconciliationManagement } from "./admin-reconciliation-management";

async function runFullAdminFlow() {
  const agent = new AgentOverChromeBridge({
    cacheId: "admin-full-flow",
  });

  try {
    // const loginFlow = new AdminLoginFlow(agent);
    // await loginFlow.run();

    // const importFlow = new AdminTranslationImport(agent);
    // await importFlow.run();

    // const reconciliationManagementFlow = new AdminReconciliationManagement(agent);
    // await reconciliationManagementFlow.run();


    // const queryFlow = new AdminTranslationQuery(agent);
    // await queryFlow.run();
  } catch (err) {
    console.error("Admin flow run failed:", err);
  } finally {
    await agent.destroy();
  }
}

runFullAdminFlow().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});