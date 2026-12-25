import { parse } from 'yaml';
import source from '../data/chrome.yml?raw';

export const chrome = parse(source) as { header: string; footer: string; css: string[] };
