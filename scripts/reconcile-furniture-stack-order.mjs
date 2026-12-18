import { readFileSync } from 'node:fs';

// Generate SQL only. Never expose the old four-argument RPC between migrations.
const migration = name => readFileSync(new URL(`../supabase/migrations/${name}.sql`, import.meta.url), 'utf8');
const catalog = migration('20261216110000_stabilize_furniture_catalog');
const stack = migration('20261218120000_add_furniture_stack_order');
const signature = 'create or replace function public.save_furniture_layout(p_room_id uuid, p_updated_at timestamptz, p_items jsonb, p_removed_ids uuid[])';
const start = stack.indexOf(signature);
if (start < 0 || !catalog.includes(signature)) throw new Error('Unexpected furniture migration signature');

// Skip the column creation and backfill. Replaying them would discard user edits.
console.log(`begin;
select stack_order from public.furniture limit 0;
${catalog}
${stack.slice(start)}
commit;`);
