#!/usr/bin/env node
/**
 * Helper to add songs to Sing & Learn (src/modules/songs/catalog.ts).
 * For each candidate it finds an official, embeddable YouTube upload and the LRCLIB synced-lyrics
 * record with the SAME length (±2 s), then measures the lyrics with analyzeLyrics.
 * Only numbers and ids are written: lyrics are never saved.
 *
 * Uso: node scripts/find-songs.mjs scripts/song-candidates.json build/song-research.json
 * (needs internet: run it on your computer or in GitHub Actions → "Investigar canciones")
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';

// --annotate <file> <found|missing>: prints the results as GitHub Actions notices (≤10 per step).
if (process.argv[2] === '--annotate') {
  const data = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  const kind = process.argv[4] === 'missing' ? 'missing' : 'found';
  const list = data[kind].map((x) => (kind === 'missing' ? { ...x, videos: x.videos?.slice(0, 3) } : x));
  const text = JSON.stringify(list).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const size = Math.ceil(text.length / 10);
  for (let i = 0; i < 10 && i * size < text.length; i++) console.log(`::notice title=${kind} ${i}::${text.slice(i * size, (i + 1) * size)}`);
  process.exit(0);
}

const [inFile = 'scripts/song-candidates.json', outFile = 'build/song-research.json'] = process.argv.slice(2);
const candidates = JSON.parse(readFileSync(inFile, 'utf8'));
const UA = 'TechTalkEnglish song research (https://github.com/As-Yung/aprender_ingles)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function lrclibSearch(artist, title) {
  const q = new URLSearchParams({ artist_name: artist, track_name: title });
  for (let i = 0; i < 3; i++) {
    const r = await fetch(`https://lrclib.net/api/search?${q}`, { headers: { 'User-Agent': UA } });
    if (r.status === 429) {
      await sleep(Number(r.headers.get('retry-after') ?? 5) * 1000 + 500);
      continue;
    }
    if (!r.ok) return [];
    return (await r.json()).filter((x) => x.syncedLyrics && !x.instrumental);
  }
  return [];
}

function walk(o, acc) {
  if (!o || typeof o !== 'object') return;
  if (o.videoRenderer) {
    const v = o.videoRenderer;
    const len = v.lengthText?.simpleText ?? '';
    const secs = len.split(':').reduce((a, b) => a * 60 + Number(b), 0);
    acc.push({ id: v.videoId, title: v.title?.runs?.map((r) => r.text).join('') ?? '', channel: v.ownerText?.runs?.[0]?.text ?? '', secs });
    return;
  }
  for (const k in o) walk(o[k], acc);
}

async function youtubeSearch(q) {
  const r = await fetch(`https://www.youtube.com/results?hl=en&gl=US&search_query=${encodeURIComponent(q)}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9', Cookie: 'CONSENT=YES+1; SOCS=CAI' },
  });
  const html = await r.text();
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  const acc = [];
  if (m) walk(JSON.parse(m[1]), acc);
  return acc.slice(0, 8);
}

async function embeddable(id) {
  const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
  return r.status === 200;
}

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
function officialRank(v, artist) {
  const ch = norm(v.channel);
  const a = norm(artist.split(/ ft\.| feat\.| & |,/)[0]);
  const t = v.title.toLowerCase();
  if (/(cover|live|karaoke|remix|sped up|slowed|8d|nightcore|reaction|instrumental|tutorial|tribute)/.test(t)) return -1;
  let rank = 0;
  if (ch.endsWith('topic')) rank += 3;
  if (ch.includes(a) || ch.endsWith('vevo') || a.includes(ch)) rank += 3;
  if (/official audio|\(audio\)/.test(t)) rank += 2;
  if (/lyric/.test(t)) rank += 1;
  if (/official/.test(t)) rank += 1;
  return rank;
}

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const out = { found: [], missing: [] };
try {
  const { parseLrc, analyzeLyrics } = await server.ssrLoadModule('/src/modules/songs/difficulty.ts');
  for (const c of candidates) {
    try {
      const recs = await lrclibSearch(c.artist.split(/ ft\.| feat\./)[0], c.lrcTitle ?? c.title);
      await sleep(400);
      const vids = (await youtubeSearch(`${c.artist} ${c.title} official`))
        .map((v) => ({ ...v, rank: officialRank(v, c.artist) }))
        .filter((v) => v.rank >= 3)
        .sort((a, b) => b.rank - a.rank);
      let pick = null;
      for (const v of vids) {
        const rec = recs.filter((r) => Math.abs(r.duration - v.secs) <= 2).sort((a, b) => Math.abs(a.duration - v.secs) - Math.abs(b.duration - v.secs))[0];
        if (rec && (await embeddable(v.id))) {
          pick = { v, rec };
          break;
        }
      }
      if (!pick) {
        out.missing.push({ ...c, videos: vids.map((v) => `${v.id} ${v.secs}s ${v.channel} | ${v.title}`), lrclib: recs.slice(0, 6).map((r) => `${r.id} ${r.duration}s`) });
        console.log(`✗ ${c.artist} - ${c.title}`);
        continue;
      }
      const s = analyzeLyrics(parseLrc(pick.rec.syncedLyrics));
      out.found.push({ ...c, youtubeId: pick.v.id, video: `${pick.v.channel} | ${pick.v.title}`, lrclibId: pick.rec.id, duration: Math.round(pick.rec.duration), stats: [s.wps, s.peakWps, s.rareShare, s.uniqueRatio, s.slangPer100, s.totalWords] });
      console.log(`✔ ${c.artist} - ${c.title} → ${pick.v.id} / ${pick.rec.id}`);
    } catch (e) {
      out.missing.push({ ...c, error: String(e) });
      console.log(`✗ ${c.artist} - ${c.title}: ${e}`);
    }
    await sleep(600);
  }
} finally {
  await server.close();
}
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`\n${out.found.length} found, ${out.missing.length} missing → ${outFile}`);
