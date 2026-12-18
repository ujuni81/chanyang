import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const BUCKET = 'partituras';
const LADO_MAX = 1600;

function checar({ data, error }) {
  if (error) throw error;
  return data;
}

export async function listar(tabela, ordem = 'criado_em', asc = true) {
  return checar(await supabase.from(tabela).select('*').order(ordem, { ascending: asc }));
}

export async function salvar(tabela, obj) {
  return checar(await supabase.from(tabela).upsert(obj).select().single());
}

export async function apagar(tabela, id) {
  checar(await supabase.from(tabela).delete().eq('id', id));
}

async function reduzirImagem(file) {
  const bmp = await createImageBitmap(file);
  const escala = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise(ok => canvas.toBlob(ok, 'image/jpeg', 0.85));
}

export async function subirArquivo(file) {
  const ehPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const tipo = ehPdf ? 'pdf' : 'img';
  const corpo = ehPdf ? file : await reduzirImagem(file);
  const caminho = `${crypto.randomUUID()}.${ehPdf ? 'pdf' : 'jpg'}`;
  checar(await supabase.storage.from(BUCKET).upload(caminho, corpo, {
    contentType: ehPdf ? 'application/pdf' : 'image/jpeg',
  }));
  return { caminho, tipo };
}

// 화음: gravação (áudio/vídeo) vai como está; foto é reduzida; PDF como está.
export async function subirHwaeum(file) {
  const mime = file.type || '';
  const ext = (file.name?.match(/\.(\w+)$/)?.[1] ?? '').toLowerCase();
  let tipo, corpo = file, contentType = mime, extensao = ext;
  if (mime.startsWith('audio/') || ['m4a', 'mp3', 'wav', 'aac', 'ogg', 'webm'].includes(ext)) tipo = 'audio';
  else if (mime.startsWith('video/') || ['mp4', 'mov'].includes(ext)) tipo = 'video';
  else if (mime === 'application/pdf' || ext === 'pdf') { tipo = 'pdf'; contentType = 'application/pdf'; extensao = 'pdf'; }
  else { tipo = 'img'; corpo = await reduzirImagem(file); contentType = 'image/jpeg'; extensao = 'jpg'; }
  if (!extensao) extensao = (contentType.split('/')[1] ?? 'bin').split(';')[0];
  const caminho = `hwaeum/${crypto.randomUUID()}.${extensao}`;
  checar(await supabase.storage.from(BUCKET).upload(caminho, corpo, { contentType: contentType || undefined }));
  return { caminho, tipo };
}

export async function apagarArquivo(caminho) {
  checar(await supabase.storage.from(BUCKET).remove([caminho]));
}

export async function urlArquivo(caminho) {
  return checar(await supabase.storage.from(BUCKET).createSignedUrl(caminho, 3600)).signedUrl;
}

// id de quem está logado (lido da sessão guardada no aparelho, sem ir à internet)
export async function usuarioId() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.user?.id ?? null;
}

// Configurações (tabela config). Se a tabela não existir, devolve vazio e o app segue.
export async function lerConfig() {
  const { data, error } = await supabase.from('config').select('chave, valor');
  return error ? {} : Object.fromEntries(data.map(r => [r.chave, r.valor]));
}
