-- Cap public read statements on the role itself.
--
-- The web app sends statement_timeout as a connection startup option. That only works while the
-- public pool uses the pooler's session mode, whose 15 client slots are what refuses visitors
-- under a burst (EMAXCONNSESSION). In transaction mode backends are shared between clients, so the
-- cap has to live on the role. Same 10s the app has been sending
-- (apps/web/src/lib/postgres-pool-settings.ts). Applies to new backend connections only.
alter role blackstory_web_runtime set statement_timeout = '10s';
