
import OpenAI from "openai";
import { getAgent } from "./registry";

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("Falta configurar OPENAI_API_KEY.");
  }

  return new OpenAI({ apiKey });
}

export async function runAgent(
  agentId: string,
  message: string
) {
  const agent = getAgent(agentId);

  if (!agent) {
    throw new Error("AGENT_NOT_FOUND");
  }

  const model = process.env.OPENAI_MODEL;

  if (!model) {
    throw new Error("Falta configurar OPENAI_MODEL.");
  }

  const openai = getOpenAIClient();

  const response = await openai.responses.create({
    model,
    instructions: agent.instructions,
    input: message,
  });

  return {
    agent: {
      id: agent.id,
      name: agent.name,
    },
    model,
    output: response.output_text,
    responseId: response.id,
  };
}
