SHELL := /bin/bash

RUNTIME_BIN ?= mise exec --
BUNDLE_BIN ?= $(RUNTIME_BIN) bundle
DATABASE_URL ?= postgresql://postgres:postgres@127.0.0.1:5433/app_test
REDIS_URL ?= redis://127.0.0.1:6380/1
CASSANDRA_HOST ?= 127.0.0.1
CASSANDRA_PORT ?= 9042
CASSANDRA_KEYSPACE ?= app

.PHONY: doctor bootstrap up up-d wait down logs seed smoke check web-check api-check \
	web-test api-test security build-demo smoke-demo smoke-production-demo \
	smoke-public e2e-api e2e-demo e2e a11y visual performance validate-actions full-check \
	measurement-check experiment-check growth-check kit-check portfolio-check api-shell web-shell psql cqlsh

doctor:
	bash scripts/doctor.sh

bootstrap:
	bash scripts/bootstrap.sh

up:
	docker compose up --build

up-d:
	docker compose up -d --build --wait

wait:
	bash scripts/wait_for_stack.sh

down:
	docker compose down

logs:
	docker compose logs -f --tail=200

seed:
	docker compose exec -T api bundle exec rails db:seed

smoke:
	bash scripts/smoke.sh

check: web-check api-check

web-check:
	cd apps/web && APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo $(RUNTIME_BIN) npm run check

web-test:
	cd apps/web && $(RUNTIME_BIN) npm run test

api-check: api-test
	cd apps/api && $(BUNDLE_BIN) exec rubocop --fail-level E --display-only-fail-level-offenses
	cd apps/api && $(BUNDLE_BIN) exec brakeman --no-pager --no-exit-on-warn
	cd apps/api && $(BUNDLE_BIN) exec bundle-audit check --update

api-test:
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) CASSANDRA_HOST=$(CASSANDRA_HOST) CASSANDRA_PORT=$(CASSANDRA_PORT) CASSANDRA_KEYSPACE=$(CASSANDRA_KEYSPACE) RAILS_ENV=test $(BUNDLE_BIN) exec rails db:prepare
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) CASSANDRA_HOST=$(CASSANDRA_HOST) CASSANDRA_PORT=$(CASSANDRA_PORT) CASSANDRA_KEYSPACE=$(CASSANDRA_KEYSPACE) RAILS_ENV=test $(BUNDLE_BIN) exec rspec

security:
	cd apps/api && $(BUNDLE_BIN) exec brakeman --no-pager --no-exit-on-warn
	cd apps/api && $(BUNDLE_BIN) exec bundle-audit check --update

measurement-check:
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) CASSANDRA_HOST=$(CASSANDRA_HOST) CASSANDRA_PORT=$(CASSANDRA_PORT) CASSANDRA_KEYSPACE=$(CASSANDRA_KEYSPACE) RAILS_ENV=test $(BUNDLE_BIN) exec rails db:prepare
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) CASSANDRA_HOST=$(CASSANDRA_HOST) CASSANDRA_PORT=$(CASSANDRA_PORT) CASSANDRA_KEYSPACE=$(CASSANDRA_KEYSPACE) RAILS_ENV=test $(BUNDLE_BIN) exec rspec spec/services/measurement spec/services/metrics spec/services/rollups spec/services/event_store spec/jobs/ingest_event_job_spec.rb spec/requests/measurement_spec.rb

experiment-check:
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) RAILS_ENV=test $(BUNDLE_BIN) exec rails db:prepare
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) RAILS_ENV=test $(BUNDLE_BIN) exec rspec spec/models/experiment_spec.rb spec/services/experiments spec/services/feature_flags spec/requests/experiments_spec.rb spec/controllers/private_controller_contract_spec.rb
	cd apps/web && APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo $(RUNTIME_BIN) npm run test -- components/experiments lib/demo/store.test.ts

growth-check:
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) RAILS_ENV=test $(BUNDLE_BIN) exec rails db:prepare
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) RAILS_ENV=test $(BUNDLE_BIN) exec rspec spec/services/growth spec/requests/growth_command_center_spec.rb spec/controllers/private_controller_contract_spec.rb
	cd apps/web && APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo $(RUNTIME_BIN) npm run test -- components/growth lib/demo/growth.test.ts

kit-check:
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) RAILS_ENV=test $(BUNDLE_BIN) exec rails db:prepare
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) RAILS_ENV=test $(BUNDLE_BIN) exec rspec spec/services/kit_api spec/requests/kit_fixture_api_spec.rb spec/controllers/private_controller_contract_spec.rb
	cd apps/web && APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo $(RUNTIME_BIN) npm run test -- components/integrations/KitFixtureExplorer.test.tsx lib/demo/kitFixtures.test.ts

portfolio-check:
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) RAILS_ENV=test $(BUNDLE_BIN) exec rails db:prepare
	cd apps/api && DATABASE_URL=$(DATABASE_URL) REDIS_URL=$(REDIS_URL) RAILS_ENV=test $(BUNDLE_BIN) exec rspec spec/services/experiments spec/services/billing spec/requests/portfolio_reuse_spec.rb spec/requests/experiments_spec.rb spec/controllers/private_controller_contract_spec.rb
	cd apps/web && APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo $(RUNTIME_BIN) npm run test -- components/growth/PortfolioReuseLab.test.tsx components/experiments
	bash scripts/check_performance_budgets.sh

build-demo:
	cd apps/web && APP_RUNTIME=demo NEXT_PUBLIC_APP_RUNTIME=demo $(RUNTIME_BIN) npm run build

smoke-demo:
	cd apps/web && $(RUNTIME_BIN) npm run test -- lib/demo lib/services

smoke-production-demo:
	bash scripts/smoke_production_demo.sh

smoke-public:
	@test -n "$(URL)" || (echo "Usage: make smoke-public URL=https://deployment.example" >&2; exit 1)
	bash scripts/smoke_public_demo.sh "$(URL)"

e2e-api:
	cd apps/web && E2E_RUNTIME=api $(RUNTIME_BIN) npm run test:e2e

e2e-demo:
	cd apps/web && E2E_RUNTIME=demo $(RUNTIME_BIN) npm run test:e2e

e2e: e2e-api e2e-demo

a11y:
	cd apps/web && E2E_RUNTIME=demo $(RUNTIME_BIN) npm run test:e2e -- --grep @a11y

visual:
	cd apps/web && E2E_RUNTIME=demo $(RUNTIME_BIN) npm run test:e2e -- --grep @visual

performance:
	bash scripts/check_performance_budgets.sh

validate-actions:
	bash scripts/validate_actions.sh

full-check: check e2e a11y validate-actions

api-shell:
	docker compose exec api bash

web-shell:
	docker compose exec web bash

psql:
	docker compose exec postgres psql -U $$POSTGRES_USER -d $$POSTGRES_DB

cqlsh:
	docker compose exec cassandra cqlsh
