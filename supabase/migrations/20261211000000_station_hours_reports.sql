-- Students can report station or sub-menu hours that differ from the official pages
-- (e.g. a station that closes earlier than its location). Moderators verify them
-- before they are added to data/station-hours-overrides.json.
alter type public.report_kind add value if not exists 'station_hours';
