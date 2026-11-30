// Servidor que imita a OpenAI (POST /v1/responses) para probar el backend SIN gastar la API real.
// Uso:  node scripts/mock-openai.mjs            (puerto 4010; cambia con PORT=...)
// El backend lo usa si arranca con OPENAI_BASE_URL=http://localhost:4010/v1 (ver la guía).
import http from 'node:http';

const PORT = Number(process.env.PORT || 4010);
let n = 0;

const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => {
    const url = req.url.split('?')[0];
    if (req.method === 'POST' && url === '/v1/responses') {
      let body = {};
      try { body = JSON.parse(raw || '{}'); } catch { /* cuerpo no JSON */ }
      n += 1;
      const texto =
        `[RESPUESTA DE PRUEBA #${n}] Este texto lo genera el servidor falso, no la IA real.\n` +
        `Modelo pedido: ${body.model ?? '(sin modelo)'} · Caracteres recibidos: ${String(body.input ?? '').length}`;
      const out = {
        id: `resp_mock_${n}`,
        object: 'response',
        created_at: Math.floor(Date.now() / 1000),
        status: 'completed',
        model: body.model ?? 'mock',
        output: [
          {
            id: `msg_mock_${n}`,
            type: 'message',
            status: 'completed',
            role: 'assistant',
            content: [{ type: 'output_text', text: texto, annotations: [] }],
          },
        ],
        usage: { input_tokens: 0, output_tokens: 0, total_tokens: 0 },
      };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(out));
      console.log(`[mock-openai] POST /v1/responses #${n} (modelo: ${body.model ?? '-'})`);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: `Ruta no simulada: ${req.method} ${url}` } }));
  });
});

server.listen(PORT, () => {
  console.log(`[mock-openai] escuchando en http://localhost:${PORT}/v1  (Ctrl+C para detener)`);
});
