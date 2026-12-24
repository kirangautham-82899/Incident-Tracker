/**
 * Removes location and other hidden metadata from media before upload.
 * Uploaded files are public, and phone photos/videos usually embed GPS.
 */

const JPEG_QUALITY = 0.9;

// MP4/MOV boxes that hold metadata (udta: Android GPS, meta: iPhone GPS, uuid: XMP)
const METADATA_BOXES = new Set(['udta', 'meta', 'uuid']);
const CONTAINER_BOXES = new Set(['moov', 'trak']);

const cannotClean = (kind) => new Error(`couldn't remove hidden location data from this ${kind}. Try ${kind === 'photo' ? 'a JPG or PNG' : 'an MP4'} instead`);

/**
 * Blank metadata boxes in an MP4/MOV file, in place. Sizes never change, so
 * the offsets that point at the video data stay valid.
 * Returns false if the bytes aren't a readable MP4/MOV.
 */
export const blankVideoMetadata = (bytes) => {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const typeAt = (pos) => String.fromCharCode(...bytes.subarray(pos, pos + 4));
    let foundMovie = false;

    const walk = (start, end) => {
        let pos = start;
        while (pos + 8 <= end) {
            let size = view.getUint32(pos);
            let header = 8;
            if (size === 1) {
                if (pos + 16 > end) return false;
                size = Number(view.getBigUint64(pos + 8));
                header = 16;
            } else if (size === 0) {
                size = end - pos; // runs to the end of the file
            }
            if (size < header || pos + size > end) return false;

            const type = typeAt(pos + 4);
            if (METADATA_BOXES.has(type)) {
                bytes.set([0x66, 0x72, 0x65, 0x65], pos + 4); // "free": players skip it
                bytes.fill(0, pos + header, pos + size);
            } else if (CONTAINER_BOXES.has(type)) {
                if (type === 'moov') foundMovie = true;
                if (!walk(pos + header, pos + size)) return false;
            }
            pos += size;
        }
        return true;
    };

    return walk(0, bytes.length) && foundMovie;
};

const cleanVideo = async (file) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    // WebM/Matroska (screen and browser recordings) has no standard GPS field
    const isMatroska = bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
    if (isMatroska) return file;
    if (!blankVideoMetadata(bytes)) throw cannotClean('video');
    return new File([bytes], file.name, { type: file.type });
};

// Redrawing keeps only the pixels (and applies the EXIF rotation)
const cleanImage = async (file) => {
    let bitmap;
    try {
        bitmap = await createImageBitmap(file);
    } catch {
        throw cannotClean('photo');
    }
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    bitmap.close();

    // JPEG has no transparency, so formats that may use it become PNG
    const type = ['image/png', 'image/webp', 'image/gif'].includes(file.type) ? 'image/png' : 'image/jpeg';
    const blob = await new Promise(resolve => canvas.toBlob(resolve, type, JPEG_QUALITY));
    if (!blob) throw cannotClean('photo');
    const name = `${file.name.replace(/\.[^.]*$/, '')}.${type === 'image/png' ? 'png' : 'jpg'}`;
    return new File([blob], name, { type });
};

export const stripMetadata = (file) => (file.type.startsWith('video/') ? cleanVideo(file) : cleanImage(file));
