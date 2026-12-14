// Static media only. The last segment includes the digest of the sorted names and bytes.
// proxy.test.ts checks the files and digest before a changed set can reuse an immutable URL.
export const ATLAS_MEDIA = '/exhibits/atlas-bd1102c9186b';
export const CABINET_MEDIA = '/exhibits/cabinet-bed-1e40075d65b3';

export const EXHIBIT_MEDIA = new Set([
  ...['chapters.webp', 'dot.webp', 'none.webp', 'ring.webp'].map(
    (file) => ATLAS_MEDIA + '/' + file,
  ),
  ...['bed.webp', 'cabinet-bed.mp4', 'desk.webp', 'opening.webp'].map(
    (file) => CABINET_MEDIA + '/' + file,
  ),
]);
