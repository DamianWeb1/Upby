-- Founder funnel + retention.
-- Funnel: signup -> onboarding -> first log -> repeat logger, activation speed,
-- weekly/monthly loggers, never-logged and dormant counts, recap funnel (30d).
-- Retention: returned (any non-error product event) in the D1/D7/D30 windows
-- after signup, plus week-2 loggers after their first log. Denominators only
-- count users old enough for the full window to have passed.
-- Safe to re-run: replaces the dashboard function, touches no data.
create or replace function private.get_founder_dashboard_privileged()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requesting_user uuid := (select auth.uid());
  result jsonb;
begin
  if requesting_user is null or not exists (
    select 1 from public.app_admins where user_id = requesting_user
  ) then
    raise exception 'Founder access required' using errcode = '42501';
  end if;

  with first_logs as (
    select user_id, min(created_at) as first_log_at, max(created_at) as last_log_at,
           count(distinct created_at::date) as log_days
    from public.logs
    group by user_id
  ), signups as (
    select users.id, users.created_at as signed_up_at,
           (users.raw_user_meta_data ->> 'onboarding_complete' = 'true') as onboarded,
           first_logs.first_log_at, first_logs.last_log_at, coalesce(first_logs.log_days, 0) as log_days
    from auth.users users
    left join first_logs on first_logs.user_id = users.id
  )
  select jsonb_build_object(
    'totalUsers', (select count(*) from auth.users),
    'signupsToday', (select count(*) from auth.users where created_at >= now() - interval '24 hours'),
    'completedOnboarding', (select count(*) from auth.users where raw_user_meta_data ->> 'onboarding_complete' = 'true'),
    'activeToday', (select count(distinct user_id) from public.product_events where created_at >= now() - interval '24 hours'),
    'activeSevenDays', (select count(distinct user_id) from public.product_events where created_at >= now() - interval '7 days'),
    'totalLogs', (select count(*) from public.logs),
    'logsToday', (select count(*) from public.logs where created_at >= now() - interval '24 hours'),
    'errorsToday', (
      select count(*)
      from public.product_events
      where event_name = 'client_error'
        and created_at >= now() - interval '24 hours'
        and not (coalesce(metadata ->> 'message', '') ~* '(transport failure|socket closed|heartbeat timeout|token has expired)')
        and not private.error_is_fixed(created_at, metadata)
    ),
    'feedbackTotal', (select count(*) from public.feedback),
    'funnel', jsonb_build_object(
      'signups', (select count(*) from signups),
      'onboarded', (select count(*) from signups where onboarded),
      'firstLogUsers', (select count(*) from signups where first_log_at is not null),
      'repeatLoggers', (select count(*) from signups where log_days >= 2),
      'weeklyLoggers', (select count(distinct user_id) from public.logs where created_at >= now() - interval '7 days'),
      'monthlyLoggers', (select count(distinct user_id) from public.logs where created_at >= now() - interval '30 days'),
      'neverLogged', (select count(*) from signups where first_log_at is null),
      'dormantLoggers', (select count(*) from signups where last_log_at is not null and last_log_at < now() - interval '14 days'),
      'activated24h', (select count(*) from signups where signed_up_at <= now() - interval '24 hours' and first_log_at is not null and first_log_at <= signed_up_at + interval '24 hours'),
      'activationEligible24h', (select count(*) from signups where signed_up_at <= now() - interval '24 hours'),
      'activated7d', (select count(*) from signups where signed_up_at <= now() - interval '7 days' and first_log_at is not null and first_log_at <= signed_up_at + interval '7 days'),
      'activationEligible7d', (select count(*) from signups where signed_up_at <= now() - interval '7 days'),
      'medianHoursToFirstLog', (select percentile_cont(0.5) within group (order by extract(epoch from (first_log_at - signed_up_at)) / 3600) from signups where first_log_at is not null)
    ),
    'retention', jsonb_build_object(
      'd1Eligible', (select count(*) from signups where signed_up_at <= now() - interval '2 days'),
      'd1Returned', (select count(*) from signups where signed_up_at <= now() - interval '2 days' and exists (select 1 from public.product_events events where events.user_id = signups.id and events.event_name <> 'client_error' and events.created_at >= signups.signed_up_at + interval '1 day' and events.created_at < signups.signed_up_at + interval '2 days')),
      'd7Eligible', (select count(*) from signups where signed_up_at <= now() - interval '8 days'),
      'd7Returned', (select count(*) from signups where signed_up_at <= now() - interval '8 days' and exists (select 1 from public.product_events events where events.user_id = signups.id and events.event_name <> 'client_error' and events.created_at >= signups.signed_up_at + interval '7 days' and events.created_at < signups.signed_up_at + interval '8 days')),
      'd30Eligible', (select count(*) from signups where signed_up_at <= now() - interval '31 days'),
      'd30Returned', (select count(*) from signups where signed_up_at <= now() - interval '31 days' and exists (select 1 from public.product_events events where events.user_id = signups.id and events.event_name <> 'client_error' and events.created_at >= signups.signed_up_at + interval '30 days' and events.created_at < signups.signed_up_at + interval '31 days')),
      'week2Eligible', (select count(*) from signups where first_log_at is not null and first_log_at <= now() - interval '14 days'),
      'week2Returned', (select count(*) from signups where first_log_at is not null and first_log_at <= now() - interval '14 days' and exists (select 1 from public.logs logs where logs.user_id = signups.id and logs.created_at >= signups.first_log_at + interval '7 days' and logs.created_at < signups.first_log_at + interval '14 days'))
    ),
    'recap30d', jsonb_build_object(
      'openedUsers', (select count(distinct user_id) from public.product_events where event_name = 'recap_opened' and created_at >= now() - interval '30 days'),
      'completedUsers', (select count(distinct user_id) from public.product_events where event_name = 'recap_completed' and created_at >= now() - interval '30 days'),
      'sharedUsers', (select count(distinct user_id) from public.product_events where event_name = 'recap_shared' and created_at >= now() - interval '30 days')
    ),
    'dailyActivity', coalesce((
      select jsonb_agg(jsonb_build_object('day', day, 'users', users, 'events', events) order by day)
      from (
        select series.day::date as day, count(distinct events.user_id)::bigint as users, count(events.id)::bigint as events
        from generate_series(current_date - 6, current_date, interval '1 day') as series(day)
        left join public.product_events events on events.created_at >= series.day and events.created_at < series.day + interval '1 day'
        group by series.day
      ) activity
    ), '[]'::jsonb),
    'topFeatures', coalesce((
      select jsonb_agg(jsonb_build_object('event', event_name, 'count', event_count, 'users', user_count) order by event_count desc)
      from (
        select event_name, count(*)::bigint as event_count, count(distinct user_id)::bigint as user_count
        from public.product_events
        where created_at >= now() - interval '7 days' and event_name not in ('screen_view', 'client_error')
        group by event_name
        order by event_count desc
        limit 6
      ) features
    ), '[]'::jsonb),
    'userRegions', coalesce((
      select jsonb_agg(jsonb_build_object('country', country, 'users', users) order by users desc, country)
      from (
        select coalesce(nullif(profiles.country_code, ''), 'unknown') as country, count(*)::bigint as users
        from auth.users users
        left join public.profiles profiles on profiles.user_id = users.id
        group by coalesce(nullif(profiles.country_code, ''), 'unknown')
      ) regions
    ), '[]'::jsonb),
    'recentErrors', coalesce((
      select jsonb_agg(jsonb_build_object(
        'createdAt', created_at,
        'area', area,
        'code', coalesce(metadata ->> 'code', 'unknown_error'),
        'rawCode', coalesce(metadata ->> 'code', ''),
        'source', coalesce(metadata ->> 'source', area),
        'errorCode', coalesce(metadata ->> 'error_code', ''),
        'status', case when coalesce(metadata ->> 'status', '') ~ '^[0-9]+$' then (metadata ->> 'status')::int else 0 end,
        'message', coalesce(metadata ->> 'message', ''),
        'hint', coalesce(metadata ->> 'hint', '')
      ) order by created_at desc)
      from (
        select created_at, area, metadata
        from public.product_events
        where event_name = 'client_error'
          and created_at >= now() - interval '7 days'
          and not (coalesce(metadata ->> 'message', '') ~* '(transport failure|socket closed|heartbeat timeout|token has expired)')
          and not private.error_is_fixed(created_at, metadata)
        order by created_at desc
        limit 8
      ) errors
    ), '[]'::jsonb),
    'recentFeedback', coalesce((
      select jsonb_agg(jsonb_build_object('createdAt', created_at, 'name', display_name, 'type', type, 'message', message) order by created_at desc)
      from (
        select feedback.created_at, coalesce(profiles.display_name, 'UPBY member') as display_name, feedback.type, feedback.message
        from public.feedback feedback
        left join public.profiles profiles on profiles.user_id = feedback.user_id
        order by feedback.created_at desc
        limit 6
      ) messages
    ), '[]'::jsonb)
  ) into result;

  return result;
end;
$function$;

