package database

import (
	"context"
	"fmt"
)

func RunMigrations(ctx context.Context) error {
	_, err := Pool.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS transactions (
			id SERIAL PRIMARY KEY,
			reference TEXT NOT NULL UNIQUE,
			merchant TEXT NOT NULL,
			category TEXT NOT NULL DEFAULT 'Other',
			amount NUMERIC(14,2) NOT NULL,
			currency TEXT NOT NULL DEFAULT 'LKR',
			risk_score INT NOT NULL CHECK(risk_score BETWEEN 0 AND 100),
			status TEXT NOT NULL DEFAULT 'APPROVED',
			location TEXT NOT NULL DEFAULT '',
			card_last4 TEXT NOT NULL DEFAULT '',
			ip_address TEXT NOT NULL DEFAULT '',
			risk_factors TEXT[] NOT NULL DEFAULT '{}',
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			reviewed_by TEXT,
			review_note TEXT,
			reviewed_at TIMESTAMPTZ
		);

		ALTER TABLE transactions ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Other';
		ALTER TABLE transactions ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'LKR';
		ALTER TABLE transactions ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'APPROVED';
		ALTER TABLE transactions ADD COLUMN IF NOT EXISTS risk_factors TEXT[] NOT NULL DEFAULT '{}';
		ALTER TABLE transactions ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '';
		ALTER TABLE transactions ADD COLUMN IF NOT EXISTS card_last4 TEXT NOT NULL DEFAULT '';
		ALTER TABLE transactions ADD COLUMN IF NOT EXISTS ip_address TEXT NOT NULL DEFAULT '';
		ALTER TABLE transactions ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
		ALTER TABLE transactions ADD COLUMN IF NOT EXISTS review_note TEXT;
	`)
	if err != nil {
		return fmt.Errorf("create/alter transactions table: %w", err)
	}

	// If old review_reason column exists, copy values and drop it
	_, err = Pool.Exec(ctx, `
		DO $$
		BEGIN
			IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='transactions' AND column_name='review_reason') THEN
				UPDATE transactions SET review_note = review_reason WHERE review_note IS NULL;
				ALTER TABLE transactions DROP COLUMN review_reason;
			END IF;
		END $$;
	`)
	if err != nil {
		return fmt.Errorf("migrate transaction review notes: %w", err)
	}

	// Preserve existing reviewer values while normalizing the column type.
	_, err = Pool.Exec(ctx, `
		ALTER TABLE transactions ADD COLUMN IF NOT EXISTS reviewed_by TEXT;
		ALTER TABLE transactions ALTER COLUMN reviewed_by TYPE TEXT USING reviewed_by::text;
	`)
	if err != nil {
		return fmt.Errorf("migrate transaction reviewer: %w", err)
	}

	_, err = Pool.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS audit_log (
			id SERIAL PRIMARY KEY,
			transaction_id INT REFERENCES transactions(id) ON DELETE CASCADE,
			action TEXT NOT NULL,
			performed_by TEXT NOT NULL,
			note TEXT,
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);
		CREATE INDEX IF NOT EXISTS idx_audit_log_transaction_id ON audit_log(transaction_id);
	`)
	if err != nil {
		return fmt.Errorf("create audit_log table: %w", err)
	}

	_, err = Pool.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS users (
			id SERIAL PRIMARY KEY,
			first_name TEXT,
			last_name TEXT,
			email TEXT NOT NULL UNIQUE,
			password_hash TEXT NOT NULL,
			role TEXT NOT NULL DEFAULT 'ANALYST' CHECK (role IN ('ANALYST', 'ADMIN')),
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);

		CREATE TABLE IF NOT EXISTS password_reset_tokens (
			id SERIAL PRIMARY KEY,
			user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
			token TEXT NOT NULL UNIQUE,
			expires_at TIMESTAMPTZ NOT NULL
		);

		CREATE TABLE IF NOT EXISTS risk_rules (
			id SERIAL PRIMARY KEY,
			name TEXT NOT NULL,
			description TEXT NOT NULL DEFAULT '',
			condition_type TEXT NOT NULL DEFAULT 'AMOUNT_GT',
			threshold NUMERIC(14,2) NOT NULL DEFAULT 0,
			match_value TEXT NOT NULL DEFAULT '',
			score INT NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 100),
			enabled BOOLEAN NOT NULL DEFAULT TRUE,
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		);

		ALTER TABLE risk_rules ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
		ALTER TABLE risk_rules ADD COLUMN IF NOT EXISTS condition_type TEXT NOT NULL DEFAULT 'AMOUNT_GT';
		ALTER TABLE risk_rules ADD COLUMN IF NOT EXISTS threshold NUMERIC(14,2) NOT NULL DEFAULT 0;
		ALTER TABLE risk_rules ADD COLUMN IF NOT EXISTS match_value TEXT NOT NULL DEFAULT '';
		ALTER TABLE risk_rules ADD COLUMN IF NOT EXISTS score INT NOT NULL DEFAULT 0;
		ALTER TABLE risk_rules ADD COLUMN IF NOT EXISTS enabled BOOLEAN NOT NULL DEFAULT TRUE;
		ALTER TABLE risk_rules ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
		ALTER TABLE risk_rules ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

		DO $$
		BEGIN
			IF NOT EXISTS (SELECT 1 FROM risk_rules) THEN
				INSERT INTO risk_rules (name, description, condition_type, threshold, match_value, score, enabled) VALUES
					('High-value transaction', 'Flag transactions above LKR 50,000', 'AMOUNT_GT', 50000, '', 55, TRUE),
					('Very high-value transaction', 'Increase risk for transactions above LKR 150,000', 'AMOUNT_GT', 150000, '', 30, TRUE),
					('Crypto category', 'High-risk cryptocurrency merchant', 'CATEGORY', 0, 'Crypto', 50, TRUE),
					('Gambling category', 'High-risk gambling merchant', 'CATEGORY', 0, 'Gambling', 60, TRUE),
					('High-risk location', 'Transaction initiated from Moscow, RU', 'LOCATION', 0, 'Moscow, RU', 40, TRUE);
			END IF;
		END $$;

		CREATE TABLE IF NOT EXISTS blacklist (
			id SERIAL PRIMARY KEY,
			entity_type TEXT NOT NULL CHECK (entity_type IN ('CARD', 'MERCHANT', 'IP_ADDRESS')),
			entity_value TEXT NOT NULL,
			reason TEXT NOT NULL DEFAULT '',
			added_by TEXT NOT NULL DEFAULT 'admin',
			created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
			UNIQUE (entity_type, entity_value)
		);

		CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at DESC);
		CREATE INDEX IF NOT EXISTS idx_transactions_status_created_at ON transactions(status, created_at DESC);
	`)
	if err != nil {
		return fmt.Errorf("create users and risk_rules tables: %w", err)
	}

	return nil
}
