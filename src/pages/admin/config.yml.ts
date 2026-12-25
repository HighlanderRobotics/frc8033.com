import { parse, stringify } from 'yaml';
import template from '../../data/admin-config.yml?raw';
import { withBase } from '../../lib/urls';
import { site, website } from '../../../config/site.mjs';

export function GET() {
  const url = new URL(withBase('/'), site).href;
  const config = parse(template);
  config.backend.repo = website.repository;
  config.public_folder = withBase('/uploads');
  config.site_url = url;
  config.display_url = url;
  return new Response(stringify(config, { aliasDuplicateObjects: false }), {
    headers: { 'Content-Type': 'text/yaml; charset=utf-8' },
  });
}
