import { analyzeFiveSEvidence, AnalyzerHttpError } from '../../server/fiveSAnalyzer.ts';

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  if (req.method !== 'POST') {
    return Response.json(
      { error: 'Método não permitido. Utilize POST.' },
      { status: 405 }
    );
  }

  try {
    const body = await req.json();
    const result = await analyzeFiveSEvidence(body);
    return Response.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof AnalyzerHttpError) {
      return Response.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof SyntaxError) {
      return Response.json({ error: 'Corpo JSON inválido.' }, { status: 400 });
    }
    console.error('[Netlify Function analyze-5s] Unexpected error:', err);
    return Response.json(
      { error: 'Erro interno ao analisar a evidência 5S.' },
      { status: 500 }
    );
  }
};
