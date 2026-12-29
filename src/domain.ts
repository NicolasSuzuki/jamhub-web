import type {StoredMusicMetadata} from './music-metadata.ts';
import type {Preparation} from './preparation.ts';

export const GROUPS = ['Clássicos e MPB', 'Emo e Rock', 'Internacional'] as const;
export const STATUSES = ['Quero tocar', 'Aprendendo', 'Dominada'] as const;
export type Group = string;
export type Status = typeof STATUSES[number];
export type Song = { id: string; title: string; artist: string; playlists: string[]; groups: Group[]; status: Status;
  preparation?: Preparation;
  lastPlayed: string | null; favoriteUrl?: string; musicMetadata?: StoredMusicMetadata };
export type SongFilters = { query: string; status: Status | 'Todos'; playlist: string; onlySavedCharts: boolean } &
  ({groupIds: readonly string[]; includeUngrouped: boolean; group?: never} |
    {group: Group | 'Todos'; groupIds?: never; includeUngrouped?: never});
export type Provider = 'cifra' | 'ultimate' | 'youtube' | 'spotify';
export const normalize = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
export const songKey = (title: string, artist: string) => JSON.stringify([normalize(title), normalize(artist)]);

type ChartProvider = 'cifra' | 'ultimate';
const knownCharts = new Map<string, Readonly<Partial<Record<ChartProvider, string>>>>([
  [songKey('Pontes Indestrutíveis', 'Charlie Brown Jr.'), {
    cifra: 'https://www.cifraclub.com.br/charlie-brown-jr/pontes-indestrutiveis/',
  }],
  [songKey('Cedo ou Tarde', 'NX Zero'), {
    cifra: 'https://www.cifraclub.com.br/nx-zero/cedo-ou-tarde/',
    ultimate: 'https://tabs.ultimate-guitar.com/tab/nx-zero/cedo-ou-tarde-chords-3779402',
  }],
  [songKey('Alguém Que Te Faz Sorrir', 'Fresno'), {
    cifra: 'https://www.cifraclub.com.br/fresno/alguem-que-te-faz-sorrir/simplificada.html',
  }],
  [songKey('Doomed', 'Bring Me The Horizon'), {
    cifra: 'https://www.cifraclub.com.br/bring-me-the-horizon/doomed/',
    ultimate: 'https://tabs.ultimate-guitar.com/tab/bring-me-the-horizon/doomed-chords-1766049',
  }],
  [songKey('Tempo Perdido', 'Legião Urbana'), {
    cifra: 'https://www.cifraclub.com.br/legiao-urbana/tempo-perdido/',
  }],
  [songKey('Yellow', 'Coldplay'), {
    cifra: 'https://www.cifraclub.com.br/coldplay/yellow/',
    ultimate: 'https://tabs.ultimate-guitar.com/tab/coldplay/yellow-chords-16492',
  }],
  [songKey('The Only Exception', 'Paramore'), {
    cifra: 'https://www.cifraclub.com.br/paramore/the-only-exception/',
    ultimate: 'https://tabs.ultimate-guitar.com/tab/paramore/the-only-exception-chords-1203741',
  }],
  [songKey('Página de Amigos', 'Chitãozinho & Xororó'), {
    cifra: 'https://www.cifraclub.com.br/chitaozinho-e-xororo/pagina-de-amigos/',
  }],
  [songKey('Wonderwall', 'Oasis'), {
    cifra: 'https://www.cifraclub.com.br/oasis/wonderwall/',
  }],
  [songKey('Dandelions', 'Ruth B.'), {
    cifra: 'https://www.cifraclub.com.br/ruth-b/dandelions/',
  }],
  [songKey('Endlessly', 'The Cab'), {
    cifra: 'https://www.cifraclub.com.br/the-cab/endlessly/',
  }],
  [songKey('Turning Page', 'Sleeping At Last'), {
    cifra: 'https://www.cifraclub.com.br/sleeping-at-last/turning-page/',
  }],
  [songKey('Vou Deixar', 'Skank'), {
    cifra: 'https://www.cifraclub.com.br/skank/vou-deixar/',
  }],
  [songKey('Me Adora', 'Pitty'), {
    cifra: 'https://www.cifraclub.com.br/pitty/me-adora/',
  }],
  [songKey('Pais e Filhos', 'Legião Urbana'), {
    cifra: 'https://www.cifraclub.com.br/legiao-urbana/pais-filhos/',
  }],
  [songKey('Só os Loucos Sabem', 'Charlie Brown Jr.'), {
    cifra: 'https://www.cifraclub.com.br/charlie-brown-jr/so-os-loucos-sabem/',
  }],
  [songKey('O Sol', 'Vitor Kley'), {
    cifra: 'https://www.cifraclub.com.br/vitor-kley/o-sol/',
  }],
  [songKey('Trem-Bala', 'Ana Vilela'), {
    cifra: 'https://www.cifraclub.com.br/ana-vilela/trem-bala/',
  }],
  [songKey('Evidências', 'Chitãozinho & Xororó'), {
    cifra: 'https://www.cifraclub.com.br/chitaozinho-e-xororo/evidencias/',
  }],
]);

export function sourceLinks(title: string, artist: string) {
  const searches = links(title, artist);
  const clean = chartMetadata(title, artist);
  const charts = knownCharts.get(songKey(title, artist)) ?? knownCharts.get(songKey(clean.title, clean.artist));
  return {
    cifra: {href: charts?.cifra ?? searches.cifra, direct: Boolean(charts?.cifra)},
    ultimate: {href: charts?.ultimate ?? searches.ultimate, direct: Boolean(charts?.ultimate)},
    youtube: {href: searches.youtube, direct: false},
    spotify: {href: searches.spotify, direct: false},
  };
}
export const newSong = (title: string, artist: string, playlist: string): Song => ({ id:songKey(title,artist), title:title.trim(), artist:artist.trim(), playlists:[playlist], groups:[], status:'Quero tocar', lastPlayed:null });
// RFC 4180-style CSV, also accepts semicolon delimiter and BOM. Quoted newlines are preserved.
function csvRecords(text: string) {
  text = text.replace(/^\uFEFF/, '');
  const start = Math.max(0, text.search(/\S/));
  let first = '', quoted = false;
  for (let i=start;i<text.length;i++) { const c=text[i]; if(c==='"') { if(quoted && text[i+1]==='"') {i++;continue;} quoted=!quoted; } else if(!quoted && (c==='\n'||c==='\r')) break; else if(!quoted) first+=c; }
  const sep = (first.match(/;/g)?.length??0) > (first.match(/,/g)?.length??0) ? ';' : ',';
  const rows: {line:number; row:string[]}[] = [];
  let row:string[]=[], field='', inQuotes=false, line=1, firstLine=1;
  function finishRow() {
    row.push(field);
    rows.push({line:firstLine, row});
    row=[]; field=''; firstLine=line;
  }
  for(let i=0;i<text.length;i++) {
    const c=text[i];
    if(c==='"') {
      if(inQuotes && text[i+1]==='"'){field+='"';i++;}
      else if(inQuotes || field==='') inQuotes=!inQuotes;
      else field+=c;
    } else if(!inQuotes && c===sep){row.push(field);field='';}
    else if(c==='\n'||c==='\r'){
      const newline = c==='\r' && text[i+1]==='\n' ? c+text[++i] : c;
      line++;
      if(inQuotes) field+=newline;
      else finishRow();
    } else field+=c;
  }
  if(inQuotes) throw new Error('CSV inválido: aspas não fechadas.');
  if(text && !/[\r\n]$/.test(text)) finishRow();
  return rows;
}
export function parseCsv(text: string): string[][] {
  return csvRecords(text).map(record=>record.row).filter(row=>row.some(x=>x.trim()));
}
export function csvTrackRows(text:string, playlist:string) {
  const rows=csvRecords(text);
  const heading=rows.find(record=>record.row.some(x=>x.trim()));
  if(!heading)throw new Error('Arquivo vazio.');
  const header=heading.row;
  const cols=header.map(normalize); const find=(names:string[])=>cols.findIndex(c=>names.includes(c));
  const ti=find(['track name','track','song','song name','title','name','musica','titulo','nome da faixa','track_name']);
  const ai=find(['artist name(s)','artist name','artists','artist','artista','artistas','nome do artista','artist_name']);
  if(ti<0||ai<0)throw new Error('CSV precisa de colunas de música e artista (ex.: Track Name e Artist Name(s)).');
  const diagnostics:{line:number; reason:string}[]=[];
  const tracks:{song:Song; row:string[]}[]=[];
  for(const record of rows){
    if(record===heading) continue;
    const {row,line}=record;
    const title=row[ti]?.trim(),artist=row[ai]?.trim();
    if(!title||!artist){
      const reason = !row.some(x=>x.trim()) ? 'Linha vazia' :
        !title && !artist ? 'Título e artista ausentes' : !title ? 'Título ausente' : 'Artista ausente';
      diagnostics.push({line,reason});
      continue;
    }
    tracks.push({song:newSong(title,artist,playlist),row});
  }
  return {tracks,cols,skipped:diagnostics.length,diagnostics};
}
export function importCsv(text:string, playlist:string): {songs:Song[]; skipped:number} {
  const {tracks,skipped}=csvTrackRows(text,playlist);
  return {songs:mergeSongs([],tracks.map(track=>track.song)),skipped};
}
export function mergeSongs(existing:Song[], incoming:Song[]):Song[]{const map=new Map(existing.map(s=>[s.id,s]));for(const s of incoming){const old=map.get(s.id);map.set(s.id,old?{...old,playlists:[...new Set([...old.playlists,...s.playlists])]}:s);}return [...map.values()];}
export function matches(song:Song, query:string){return normalize(`${song.title} ${song.artist} ${song.playlists.join(' ')}`).includes(normalize(query));}
export function filterSongs(songs:Song[], filters:SongFilters):Song[]{
  const selected = filters.groupIds === undefined
    ? filters.group === 'Todos' ? new Set<string>() : new Set([filters.group])
    : new Set(filters.groupIds);
  const ungrouped = filters.includeUngrouped ?? false;
  return songs.filter(song=>matches(song,filters.query)
    &&(selected.size === 0 && !ungrouped || song.groups.some(id => selected.has(id)) || ungrouped && song.groups.length === 0)
    &&(filters.status==='Todos'||song.status===filters.status)
    &&(filters.playlist===''||song.playlists.includes(filters.playlist))
    &&(!filters.onlySavedCharts||Boolean(song.favoriteUrl)));
}
const songSearchTerms = (title: string, artist: string) => `${title} ${artist}`.trim();
const youtubeSearchUrl = (terms: string) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(terms);
const spotifySearchUrl = (terms: string) => 'https://open.spotify.com/search/' + encodeURIComponent(terms);

export function listeningSearchLinks(title: string, artist: string) {
  const terms = songSearchTerms(title, artist);
  return {
    youtube: youtubeSearchUrl(terms),
    spotify: spotifySearchUrl(terms),
    karaoke: youtubeSearchUrl(`${terms} karaoke`),
  };
}

function chartMetadata(title: string, artist: string) {
  const compact = (value: string) => value.trim().replace(/\s+/g, ' ');
  const performer = compact(artist).replace(/ [-–—] Topic$/i, '');
  const track = compact(title);
  const noise = /(?:\s*[(\[]\s*| [-–—] )(?:official (?:music |lyric )?(?:video|audio)|(?:v[ií]deo|[aá]udio|clipe) oficial|lyrics?|(?:\d{4} )?remaster(?:ed|izad[oa])?(?: \d{4})?)\s*[)\]]?$/iu;
  let name = track;
  while (noise.test(name)) name = name.replace(noise, '');
  const prefix = name.match(/^(.+?) [-–—] (.+)$/);
  if (prefix && normalize(prefix[1]) === normalize(performer)) name = prefix[2];
  return {title: name || track, artist: performer};
}

export function links(title: string, artist: string): Record<Provider, string> {
  const clean = chartMetadata(title, artist);
  const terms = songSearchTerms(clean.title, clean.artist);
  const listeningTerms = songSearchTerms(title, artist);
  return {
    cifra: 'https://www.google.com/search?q=' + encodeURIComponent(`site:cifraclub.com.br ${terms}`),
    ultimate: 'https://www.google.com/search?q=' + encodeURIComponent(`site:ultimate-guitar.com ${terms}`),
    youtube: youtubeSearchUrl(`${listeningTerms} violão karaoke`),
    spotify: spotifySearchUrl(listeningTerms),
  };
}
export function safeFavorite(raw:string):string|undefined {try{const url=new URL(raw.trim());const host=url.hostname.toLowerCase();if(url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&['cifraclub.com.br','ultimate-guitar.com'].some(domain=>host===domain||host.endsWith('.'+domain)))return url.href;}catch{}return undefined;}

export function favoriteForSave(raw: string): {url: string | undefined} | {error: 'unsafe' | 'root'} {
  if (!raw.trim()) return {url: undefined};
  const url = safeFavorite(raw);
  if (!url) return {error: 'unsafe'};
  if (new URL(url).pathname === '/') return {error: 'root'};
  return {url};
}

export type SuggestionMode = 'discover' | 'review' | 'any';

export function isReviewEligible(song: Song) {
  return song.status !== 'Quero tocar';
}

function practiceOrder(song: Song) {
  const time = song.lastPlayed ? Date.parse(song.lastPlayed) : NaN;
  return Number.isFinite(time) ? time : -Infinity;
}

export function suggest(
  songs: Song[], group: Group | 'Todos', mode: SuggestionMode,
  current?: string, random = Math.random, shown?: ReadonlySet<string>,
  due?: ReadonlyMap<string, string>,
): Song | undefined {
  let pool = songs.filter(song => (group === 'Todos' || song.groups.includes(group))
    && (mode === 'any' || (mode === 'discover' ? song.status !== 'Dominada' : isReviewEligible(song))));
  if (pool.length > 1) pool = pool.filter(song => song.id !== current);
  if (pool.length === 0) return undefined;
  const remaining = pool.filter(song => !shown?.has(song.id));
  if (remaining.length > 0) pool = remaining;
  if (mode !== 'review') return pool[Math.floor(random() * pool.length)];

  // Review the oldest practice first within the remaining round.
  const oldestFirst = (a: Song, b: Song) => {
    const aDue = due?.get(a.id);
    const bDue = due?.get(b.id);
    if (aDue !== bDue) return !aDue ? 1 : !bDue || aDue < bDue ? -1 : 1;
    const first = practiceOrder(a);
    const second = practiceOrder(b);
    return first === second ? 0 : first - second;
  };
  pool.sort(oldestFirst);
  return pool[0];
}
