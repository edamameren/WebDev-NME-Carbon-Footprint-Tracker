-- Keep the raw EPA WARM import intact; curate only the factors shown by the app.
update public.emission_factors
set activity = 'Landfill trash'
where category = 'Waste'
  and activity = 'Mixed MSW - landfilled'
  and source = 'EPA GHG Emission Factors Hub (Table 9 / WARM v16)'
  and source_year = 2025;

update public.emission_factors
set activity = 'Aluminum cans'
where category = 'Waste'
  and activity = 'Aluminum cans - recycled'
  and source = 'EPA GHG Emission Factors Hub (Table 9 / WARM v16)'
  and source_year = 2025;

delete from public.emission_factors
where category = 'Waste'
  and activity in ('Aluminum cans - landfilled', 'Food waste - composted')
  and source = 'EPA GHG Emission Factors Hub (Table 9 / WARM v16)'
  and source_year = 2025;

-- EPA Table 9 reports 0.22 MT CO2e per short ton for mixed-plastics recycling:
-- 0.22 * 1000 kg/MT / 2000 lb/short ton = 0.11 kg CO2e/lb.
insert into public.emission_factors
  (category, activity, unit, kg_co2e_per_unit, source, source_year)
values
  ('Waste', 'Mixed plastics - recycled', 'lb', 0.11,
   'EPA GHG Emission Factors Hub (Table 9 / WARM v16)', 2025)
on conflict (category, activity, source) do nothing;
