-- Company branding and profile, edited in Admin > Content > Companies.
--
-- brand_color: a dark-enough hex (#RRGGBB) that white text on it passes WCAG AA; engineers see a
-- monogram mark in this colour. publication: DRAFT companies are built by admins and never shown to
-- engineers or used by onboarding. Existing companies are live.

ALTER TABLE companies
    ADD COLUMN tagline VARCHAR(160),
    ADD COLUMN brand_color VARCHAR(7),
    ADD COLUMN headquarters VARCHAR(120),
    ADD COLUMN founded_year INTEGER,
    ADD COLUMN employee_count VARCHAR(40),
    ADD COLUMN stage VARCHAR(40),
    ADD COLUMN customers TEXT,
    ADD COLUMN tech_stack TEXT,
    ADD COLUMN company_values TEXT,
    ADD COLUMN publication VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN updated_at TIMESTAMP,
    ADD CONSTRAINT companies_publication_check CHECK (publication IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    ADD CONSTRAINT companies_brand_color_check CHECK (brand_color IS NULL OR brand_color ~ '^#[0-9A-Fa-f]{6}$'),
    ADD CONSTRAINT companies_founded_year_check CHECK (founded_year IS NULL OR founded_year BETWEEN 1900 AND 2100);

CREATE UNIQUE INDEX companies_name_unique ON companies (lower(name));

-- Onboarding matches the engineer's chosen industries against companies.industry, and offers
-- "Media", not "Media Platform".
UPDATE companies SET industry = 'Media' WHERE id = '00000000-0000-0000-0000-000000000002';

UPDATE companies SET
    tagline = 'Payments infrastructure that never charges twice.',
    brand_color = '#1D4ED8',
    headquarters = 'Lagos, Nigeria',
    founded_year = 2018,
    employee_count = '201-500',
    stage = 'Series B',
    customers = 'Online merchants, marketplaces and subscription businesses that take card and bank-transfer payments.',
    tech_stack = 'Java 21, Spring Boot, PostgreSQL, Kafka, Redis, Kubernetes',
    company_values = E'Correctness before speed\nOwn every incident\nWrite down the trade-off'
WHERE id = '00000000-0000-0000-0000-000000000001';

UPDATE companies SET
    tagline = 'Every stream starts in under a second.',
    brand_color = '#9F1239',
    headquarters = 'Nairobi, Kenya',
    founded_year = 2016,
    employee_count = '501-1000',
    stage = 'Series C',
    customers = 'Viewers watching live sport, series and creator video on phones and smart TVs.',
    tech_stack = 'Go, Gin, Redis, Cassandra, Envoy, Kubernetes',
    company_values = E'Latency is a feature\nFail locally, recover globally\nEveryone is on call'
WHERE id = '00000000-0000-0000-0000-000000000002';

UPDATE companies SET
    tagline = 'A marketplace where every order completes exactly once.',
    brand_color = '#B45309',
    headquarters = 'Accra, Ghana',
    founded_year = 2017,
    employee_count = '201-500',
    stage = 'Series B',
    customers = 'Independent sellers and the shoppers who buy from them, from flash sales to everyday orders.',
    tech_stack = 'TypeScript, NestJS, PostgreSQL, Redis, RabbitMQ, AWS',
    company_values = E'Move fast, own the mistake\nMoney paths get the strictest review\nLoad test before you ship'
WHERE id = '00000000-0000-0000-0000-000000000003';
