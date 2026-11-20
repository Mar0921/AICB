
import { agents } from "@/lib/agents/registry";
import { ok } from "@/lib/http";

export async function GET() {
  const publicAgents = agents.map(
    ({ instructions, ...agent }) => agent
  );

  return ok(publicAgents);
}
