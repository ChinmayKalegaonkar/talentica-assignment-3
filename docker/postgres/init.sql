-- Initialize Payment Database
CREATE DATABASE payment_db;

-- Create user and grant permissions
CREATE USER payment_user WITH PASSWORD 'payment_password';
GRANT ALL PRIVILEGES ON DATABASE payment_db TO payment_user;

-- Connect to payment_db
\c payment_db;

-- Create payment transactions table
CREATE TABLE IF NOT EXISTS payment_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    correlation_id VARCHAR(36),
    transaction_id VARCHAR(100) UNIQUE,
    transaction_type VARCHAR(20) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    card_type VARCHAR(20),
    card_last_four VARCHAR(4),
    status VARCHAR(20) NOT NULL,
    auth_code VARCHAR(20),
    error_code VARCHAR(10),
    error_message TEXT,
    customer_email VARCHAR(255),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id VARCHAR(100) UNIQUE,
    customer_profile_id VARCHAR(100),
    payment_profile_id VARCHAR(100),
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    interval_length INTEGER NOT NULL,
    interval_unit VARCHAR(10) DEFAULT 'months',
    start_date DATE NOT NULL,
    total_occurrences INTEGER,
    status VARCHAR(20) NOT NULL,
    customer_email VARCHAR(255),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create webhook events table
CREATE TABLE IF NOT EXISTS webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notification_id VARCHAR(100) UNIQUE,
    webhook_id VARCHAR(100),
    event_type VARCHAR(100) NOT NULL,
    event_date TIMESTAMP NOT NULL,
    transaction_id VARCHAR(100),
    processing_status VARCHAR(20) DEFAULT 'pending',
    retry_count INTEGER DEFAULT 0,
    payload JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX idx_transactions_correlation_id ON payment_transactions(correlation_id);
CREATE INDEX idx_transactions_transaction_id ON payment_transactions(transaction_id);
CREATE INDEX idx_transactions_created_at ON payment_transactions(created_at);
CREATE INDEX idx_transactions_status ON payment_transactions(status);

CREATE INDEX idx_subscriptions_customer_email ON subscriptions(customer_email);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_created_at ON subscriptions(created_at);

CREATE INDEX idx_webhook_events_event_type ON webhook_events(event_type);
CREATE INDEX idx_webhook_events_processing_status ON webhook_events(processing_status);
CREATE INDEX idx_webhook_events_created_at ON webhook_events(created_at);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_payment_transactions_updated_at 
    BEFORE UPDATE ON payment_transactions 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at 
    BEFORE UPDATE ON subscriptions 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Grant permissions to payment_user
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO payment_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO payment_user;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO payment_user;