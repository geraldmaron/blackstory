# Where exhibit media is hosted

Decided 2026-12-22, when 32 invention schematics were added.

| Asset | Size | Home | Why |
| --- | --- | --- | --- |
| Stills (WebP) shown on record pages | 3.3 MB, 87 files | The project, `apps/web/public/exhibits/` | They deploy and roll back with the page that captions them, and `proxy.test.ts` checks their digests. |
| Clips (MP4) | 9.4 MB, 32 files | Cloudflare R2 on its own domain | Cloudflare's CDN terms ask non-Enterprise zones to serve video from a paid product such as R2. `blackstory.app` is proxied on the Free plan. |
| `.blend` files and scene scripts | 6.5 MB | Git, `docs/ui/prototypes/` | Source, never served. |
| Mobile | none bundled | Load from the web URLs | Bundling every still and clip would add about 13 MB to each install. |

Not Supabase Storage: it adds no benefit here and has the highest overage rate of the three.

## Cost

List prices read 2026-12-22. The estimate assumes the worst case, that every page view opens an
invention record and plays the clip (about 0.41 MB). The baseline of 1,800 page views in four weeks
is the September 2026 figure in `cost-resource-controls.md`; it has not been measured again.

| | Now (0.7 GB) | 10x (7 GB) | Included each month | Past the allowance |
| --- | --- | --- | --- | --- |
| Project (Vercel Pro) | $0 | $0 | 1 TB and 1M CDN requests on the flat-rate tier | $20 a month for the next tier |
| R2 | $0 | $0 | 10 GB stored, 10M reads, free egress | $0.0185 per GB-month from 2027, $0.36 per million reads |
| Supabase Pro | $0 | $0 | 250 GB egress | $0.09 per GB, $0.03 cached |

Whether this team is on Vercel's flat-rate tier or on-demand pricing was not checked. The R2
allowance is shared with the account's other buckets.

## Invention clips on R2

Until this is done, records show their three captioned stills and no clip.

1. Create a bucket for public media. Do not reuse `blackstory-release-artifacts`.
2. In the bucket's settings, connect the custom domain `media.blackstory.app`. Do not use the
   `r2.dev` address, which is rate limited and not for production.
3. Set the five `R2_*` variables named in `packages/ops-data/scripts/upload-invention-exhibit-videos.ts`,
   check its dry run, then run it with `EXHIBIT_VIDEOS_APPLY=1`.
4. Set `INVENTION_VIDEO_ORIGIN` in `apps/web/src/lib/invention-exhibit-media.ts` to
   `https://media.blackstory.app`. The content security policy follows that value.

The Cabinet Bed and traffic signal clips still ship from the project and have the same terms
problem. Move them in the same change.
