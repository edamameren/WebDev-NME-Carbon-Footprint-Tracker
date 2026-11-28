create table public.meal_analysis_usage (
  user_id uuid primary key references auth.users (id) on delete cascade,
  request_date date not null,
  request_count smallint not null check (request_count between 1 and 10)
);

alter table public.meal_analysis_usage enable row level security;
revoke all on table public.meal_analysis_usage from anon, authenticated;

create function public.consume_meal_analysis_quota()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  used_count smallint;
begin
  if current_user_id is null then
    return false;
  end if;

  insert into public.meal_analysis_usage as existing_usage
    (user_id, request_date, request_count)
  values
    (current_user_id, current_date, 1)
  on conflict (user_id) do update
    set request_date = current_date,
        request_count = case
          when existing_usage.request_date = current_date then existing_usage.request_count + 1
          else 1
        end
    where existing_usage.request_date <> current_date or existing_usage.request_count < 10
  returning request_count into used_count;

  return found;
end;
$$;

revoke all on function public.consume_meal_analysis_quota() from public, anon;
grant execute on function public.consume_meal_analysis_quota() to authenticated;
