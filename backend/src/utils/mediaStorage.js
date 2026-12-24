import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

export const BUCKET = () => process.env.SUPABASE_STORAGE_BUCKET || 'incident-media';

export const supabaseConfigured = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

let supabase = null;

export const getSupabase = () => {
    if (!supabase) {
        supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
            auth: { persistSession: false, autoRefreshToken: false }
        });
    }
    return supabase;
};

const supabasePrefix = () => process.env.SUPABASE_URL
    ? `${process.env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET()}/`
    : null;

const localPrefix = (req) => {
    const base = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
    return `${base.replace(/\/$/, '')}/uploads/`;
};

// URL prefixes of our own storage (Supabase bucket or this API's /uploads)
export const mediaPrefixes = (req) => [supabasePrefix(), localPrefix(req)].filter(Boolean);

/**
 * Delete stored files by public URL. URLs outside our own storage are ignored.
 * Never throws: the report is already gone, so a storage failure is only logged.
 */
export const removeMedia = async (urls, req) => {
    const remote = supabasePrefix();
    const local = localPrefix(req);
    try {
        const objects = remote ? urls.filter(u => u.startsWith(remote)).map(u => u.slice(remote.length)) : [];
        if (objects.length > 0 && supabaseConfigured()) {
            const { error } = await getSupabase().storage.from(BUCKET()).remove(objects);
            if (error) throw error;
        }
        for (const url of urls.filter(u => u.startsWith(local))) {
            // basename: never leave the uploads folder
            await fs.promises.rm(path.join(UPLOAD_DIR, path.basename(url.slice(local.length))), { force: true });
        }
    } catch (error) {
        console.error('Could not delete media:', error.message);
    }
};
