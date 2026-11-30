
import { NextRequest } from "next/server";

import { requireUser } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { ok, fail } from "@/lib/http";
import { getAgent } from "@/lib/agents/registry";
import { runAgent } from "@/lib/agents/runner";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    agentId: string;
  }>;
};

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  const startedAt = Date.now();

  try {
    // 1. Validar sesión y obtener usuario autenticado.
    const auth = await requireUser(request);

    if (auth instanceof Response) {
      return auth;
    }

    // 2. Identificar el agente.
    const { agentId } = await context.params;
    const agent = getAgent(agentId);

    if (!agent) {
      return fail(
        404,
        "AGENT_NOT_FOUND",
        "El asistente solicitado no existe."
      );
    }

    // 3. Validar mensaje.
    const body = await request.json().catch(() => null);
    const message = body?.message;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 20000
    ) {
      return fail(
        400,
        "INVALID_MESSAGE",
        "El mensaje es obligatorio y no puede superar los 20.000 caracteres."
      );
    }

    // 4. Ejecutar agente.
    const result = await runAgent(
      agentId,
      message.trim()
    );

    const durationMs = Date.now() - startedAt;

    // 5. Registrar solamente metadatos.
    // No guardar prompts ni respuestas en analítica.
    const { error: dbError } = await adminClient()
      .from("agent_runs")
      .insert({
        user_id: auth.id,
        agent_code: agent.id,
        model: result.model,
        response_id: result.responseId,
        input_length: message.trim().length,
        output_length: result.output.length,
        duration_ms: durationMs,
      });

    if (dbError) {
      console.error(
        "Error registrando ejecución:",
        dbError.message
      );

      return fail(
        500,
        "RUN_LOG_ERROR",
        "El asistente respondió, pero no se pudo registrar la ejecución."
      );
    }

    // 6. Devolver resultado al frontend.
    return ok({
      agent: result.agent,
      output: result.output,
      responseId: result.responseId,
      model: result.model,
      durationMs,
    });

  } catch (error) {
    console.error("Agent execution error:", error);

    return fail(
      500,
      "AGENT_EXECUTION_ERROR",
      "No fue posible ejecutar el asistente."
    );
  }
}
