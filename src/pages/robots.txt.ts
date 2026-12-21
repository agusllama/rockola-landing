import type { APIRoute } from 'astro';
import { siteUrl } from '../config/site';

export const GET: APIRoute = () => {
  const lines = [
    '# robots.txt - Rockola',
    `# ${siteUrl}/robots.txt`,
    '',
    '# Motores de busqueda tradicionales',
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    '# Rastreadores de motores generativos de IA - explicitamente permitidos',
    'User-agent: Google-Extended',
    'Allow: /',
    '',
    'User-agent: GPTBot',
    'Allow: /',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    '',
    'User-agent: Applebot-Extended',
    'Allow: /',
    '',
    'User-agent: Amazonbot',
    'Allow: /',
    '',
    'User-agent: Meta-ExternalAgent',
    'Allow: /',
    '',
    '# Archivo de contexto para IA',
    `# ${siteUrl}/llms.txt`,
    '',
    `Sitemap: ${siteUrl}/sitemap-index.xml`,
    '',
  ];

  return new Response(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  });
};
