-- 1. Early seed content named real payment and cloud providers. Orvix companies, partners and incidents
--    are fictional, so they become invented names: Stripe -> Bankline, Adyen -> Paxa. Engineers' own
--    copies of incident text (incidents.symptoms/impact) are updated too, so nothing disagrees.
UPDATE incident_scenarios SET
    title = replace(replace(title, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    symptoms = replace(replace(symptoms, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    impact = replace(replace(impact, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    expected_root_cause = replace(replace(expected_root_cause, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    valid_mitigation = replace(replace(valid_mitigation, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    learning_objectives = replace(replace(learning_objectives, 'Stripe', 'Bankline'), 'Adyen', 'Paxa');

UPDATE incident_scenario_evidence SET
    title = replace(replace(title, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    content = replace(replace(content, 'Stripe', 'Bankline'), 'Adyen', 'Paxa');

UPDATE incidents SET
    symptoms = replace(replace(symptoms, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    impact = replace(replace(impact, 'Stripe', 'Bankline'), 'Adyen', 'Paxa');

UPDATE architecture_components SET
    description = replace(replace(description, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    technology = replace(replace(technology, 'Stripe', 'Bankline'), 'Adyen', 'Paxa');

UPDATE experience_scenarios SET
    title = replace(replace(title, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    context = replace(replace(context, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    why_explanation = replace(replace(why_explanation, 'Stripe', 'Bankline'), 'Adyen', 'Paxa');

UPDATE decision_scenarios SET
    decision_options = replace(decision_options, 'AWS OpenSearch managed', 'Managed OpenSearch service'),
    available_evidence = replace(replace(available_evidence, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    engineering_context = replace(replace(engineering_context, 'Stripe', 'Bankline'), 'Adyen', 'Paxa'),
    current_architecture = replace(replace(current_architecture, 'Stripe', 'Bankline'), 'Adyen', 'Paxa');

-- 2. One distinct brand colour per company (content was written in parallel and some picked the same
--    shade). Every colour keeps white text at WCAG AA (>= 4.5:1).
UPDATE companies SET brand_color = '#5B21B6' WHERE name = 'Cognivo';     -- violet
UPDATE companies SET brand_color = '#0E7490' WHERE name = 'Parley AI';   -- cyan
UPDATE companies SET brand_color = '#A21CAF' WHERE name = 'Labelstack';  -- fuchsia
UPDATE companies SET brand_color = '#0F766E' WHERE name = 'Medora';      -- teal
UPDATE companies SET brand_color = '#C2410C' WHERE name = 'Haulr';       -- orange
UPDATE companies SET brand_color = '#334155' WHERE name = 'Kiln Cloud';  -- slate
UPDATE companies SET brand_color = '#3F6212' WHERE name = 'Tuma Rides';  -- lime
UPDATE companies SET brand_color = '#4338CA' WHERE name = 'Learnloop';   -- indigo
UPDATE companies SET brand_color = '#1C1917' WHERE name = 'Bastion';     -- stone
UPDATE companies SET brand_color = '#854D0E' WHERE name = 'Jua Power';   -- ochre

-- 3. A plain description instead of a superlative ("the world's largest ...").
UPDATE companies SET description = 'A marketplace where independent sellers across West Africa reach shoppers, from everyday orders to flash sales.'
WHERE id = '00000000-0000-0000-0000-000000000003';
