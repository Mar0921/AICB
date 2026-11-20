import { NextResponse } from 'next/server';

/** Respuesta exitosa con la estructura común { data, meta }. */
export function ok<T>(data: T, meta: Record<string, unknown> = {}, init?: ResponseInit) {
  return NextResponse.json({ data, meta: { request_id: crypto.randomUUID(), ...meta } }, init);
}

/** Error con código estable y sin detalles sensibles. */
export function fail(status: number, code: string, message: string, details?: unknown) {
  return NextResponse.json(
    { error: { code, message, details, request_id: crypto.randomUUID() } },
    { status },
  );
}
