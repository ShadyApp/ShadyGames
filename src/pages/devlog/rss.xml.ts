import type { APIRoute } from 'astro';
import { devlogFeed } from '../../data/rss';
export const GET: APIRoute = ({ site }) => devlogFeed('fr', site!);
