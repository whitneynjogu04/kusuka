-- 009: one view with every pilot metric, for the evaluation in November.
-- security_invoker: in the SQL Editor (as the project owner) you see every booking;
-- through the app, each person only ever sees their own rows.
create or replace view pilot_metrics with (security_invoker = true) as
select
  bk.id                                   as booking_id,
  bk.created_at,
  bk.status,
  bk.paid_at is not null                  as paid,
  bk.quoted_price_cents,
  bk.final_price_cents,
  bk.final_price_cents = bk.quoted_price_cents as quote_matched,
  round(extract(epoch from (bk.created_at - bk.search_started_at)) / 60, 1) as minutes_to_book,
  s.style,
  bk.location_type,
  br.onboarded_in_person,
  br.has_social_media,
  br.license_status,
  r.id is not null                        as reviewed,
  r.photo_url is not null                 as review_has_photo,
  r.client_texture,
  r.rating
from bookings bk
join braiders br on br.id = bk.braider_id
left join services s on s.id = bk.service_id
left join reviews r on r.booking_id = bk.id;

-- How to export for analysis: SQL Editor >  select * from pilot_metrics;  > Export > CSV
