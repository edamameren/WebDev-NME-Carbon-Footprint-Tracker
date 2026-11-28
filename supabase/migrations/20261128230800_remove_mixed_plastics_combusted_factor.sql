delete from public.emission_factors
where category = 'Waste'
  and activity = 'Mixed plastics - combusted'
  and source = 'EPA GHG Emission Factors Hub (Table 9 / WARM v16)'
  and source_year = 2025;
