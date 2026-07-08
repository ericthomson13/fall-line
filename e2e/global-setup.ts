import { execSync } from "node:child_process";

export default function globalSetup() {
	execSync("npx wrangler d1 execute fall-line --local --file=e2e/fixtures.sql", { stdio: "inherit" });
}
