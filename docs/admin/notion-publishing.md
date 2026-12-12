# Publishing stories from Notion

Stories are written and approved in the Notion **Posts** database. On a row whose **Channel** is
`blackstory.app`, the author ticks **Review Checks** (Facts, Rights, Prose) and sets **Status** to
**Publish**.

1. A Notion automation calls `POST /api/notion/publish`. The call carries no content and only means
   "look now".
2. The site reads every row set to Publish with its own token, converts the page
   (`apps/web/src/admin/notion/to-story.ts`) and saves it (`publish.ts`).
3. It records the review and publishes through the studio's own functions. Every existing check
   still applies: sources, citations, credits, rights, signing.
4. It sets the row to **Published** with the live address, or back to **In Review** with the reason
   in **Publish Problem**. A site error leaves the row on Publish; a daily cron tries again.

## Writing a story

- Fill in Title, Summary, Era, Place and Format (Blackstory chapter or Blackstory entry).
- End the page with a **Sources** heading and a numbered list, one link per item. Cite them in the
  text as `[1]` or `[1, 3]`. Every source must be cited. Nothing else goes after the list.
- Upload images into Notion, as PNG, JPEG or WebP up to 5 MB. Caption lines: `Alt: ...`,
  `Credit: ...`, `Rights: public domain` (or `licensed`, `fair use`). Other lines are the caption.
  An image at the very top is the lead image. The Notion page cover is not used.
- Videos need `Title:`, `Credit:` and `Rights:` lines in the caption.
- Tables, pull quotes, nested lists, charts, statistics, timelines and maps stop the publish. Add
  those in the studio and publish there.

## Rules

- The story id comes from the Notion page id. A page can only write its own story, so stories made
  elsewhere are never replaced.
- If the latest revision came from the studio, publishing stops. Typing `overwrite` in **Site
  Version** replaces it, including any evidence blocks added in the studio. Earlier revisions stay
  in the story's history. Tags, theme, collection, linked records and credits are kept.
- The address comes from the first title and does not change. A row with a future **Published
  Date** waits for the daily run on that date (UTC).
- Review Checks are cleared after each publish, so every version is confirmed again.

## Who approved it

The review is recorded under `NOTION_PUBLISH_ACTOR_ID`. Notion does not prove who made an edit:
anyone, or any AI tool, that can edit the Posts database can tick the checks and set Publish. Keep
edit access to people you would let publish.

## Setup

| Variable                  | What it is                                                                                          |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| `NOTION_PUBLISH_TOKEN`    | Token of a Notion integration that can read and update content, shared with the Posts database only |
| `NOTION_PUBLISH_SECRET`   | Random value, at least 16 characters, sent by the Notion automation                                 |
| `CRON_SECRET`             | A different random value, at least 16 characters, sent by Vercel's cron                             |
| `NOTION_PUBLISH_ACTOR_ID` | User id of an active `admin` account                                                                |

Set them on Production only. In Posts, add an automation: when **Status** is set to **Publish** and
**Channel** contains `blackstory.app`, send a webhook to `https://blackstory.app/api/notion/publish`
with the custom header `Authorization: Bearer <NOTION_PUBLISH_SECRET>`.

## Tests

`publish.integration.test.ts` runs the whole path against a local Supabase project with only Notion
simulated. Like the editorial integration tests, it is skipped unless
`BLACKSTORY_TEST_DATABASE_URL` is set.
