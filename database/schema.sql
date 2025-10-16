-- STM Taxi App Database Schema
-- PostgreSQL com extensões geográficas

-- Habilitar extensão PostGIS para operações geográficas
CREATE EXTENSION IF NOT EXISTS postgis;

-- Tabela de usuários
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) UNIQUE,
    email VARCHAR(255) UNIQUE,
    password VARCHAR(255) NOT NULL,
    user_type VARCHAR(20) NOT NULL CHECK (user_type IN ('passenger', 'driver')),
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    -- Garantir que pelo menos um método de login seja fornecido
    CONSTRAINT check_login_method CHECK (phone IS NOT NULL OR email IS NOT NULL)
);

-- Tabela de motoristas
CREATE TABLE drivers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'offline' CHECK (status IN ('available', 'busy', 'offline')),
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    rating DECIMAL(3, 2) DEFAULT 0.00,
    total_trips INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Tabela de corridas
CREATE TABLE trips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    passenger_id UUID REFERENCES users(id) ON DELETE CASCADE,
    driver_id UUID REFERENCES drivers(id) ON DELETE SET NULL,
    origin_address TEXT NOT NULL,
    origin_latitude DECIMAL(10, 8) NOT NULL,
    origin_longitude DECIMAL(11, 8) NOT NULL,
    destination_address TEXT NOT NULL,
    destination_latitude DECIMAL(10, 8) NOT NULL,
    destination_longitude DECIMAL(11, 8) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'in_progress', 'completed', 'cancelled')),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Tabela de histórico de localizações (para fallback)
CREATE TABLE driver_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID REFERENCES drivers(id) ON DELETE CASCADE,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    timestamp TIMESTAMP DEFAULT NOW()
);

-- Tabela de códigos de verificação (backup do Redis)
CREATE TABLE verification_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone VARCHAR(20) NOT NULL,
    code VARCHAR(10) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP NOT NULL
);

-- Índices para performance
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_type ON users(user_type);
CREATE INDEX idx_drivers_status ON drivers(status);
CREATE INDEX idx_drivers_location ON drivers(latitude, longitude);
CREATE INDEX idx_trips_status ON trips(status);
CREATE INDEX idx_trips_passenger ON trips(passenger_id);
CREATE INDEX idx_trips_driver ON trips(driver_id);
CREATE INDEX idx_driver_locations_driver ON driver_locations(driver_id);
CREATE INDEX idx_driver_locations_timestamp ON driver_locations(timestamp);
CREATE INDEX idx_verification_codes_phone ON verification_codes(phone);
CREATE INDEX idx_verification_codes_expires ON verification_codes(expires_at);

-- Índice geográfico para busca de motoristas próximos
CREATE INDEX idx_drivers_geo ON drivers USING GIST (
    ST_Point(longitude, latitude)::geography
);

-- Índice geográfico para histórico de localizações
CREATE INDEX idx_driver_locations_geo ON driver_locations USING GIST (
    ST_Point(longitude, latitude)::geography
);

-- Triggers para atualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_drivers_updated_at BEFORE UPDATE ON drivers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_trips_updated_at BEFORE UPDATE ON trips
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- View para motoristas disponíveis com localização
CREATE VIEW available_drivers AS
SELECT 
    d.id,
    d.user_id,
    u.name,
    u.phone,
    d.latitude,
    d.longitude,
    d.rating,
    d.total_trips,
    d.updated_at
FROM drivers d
JOIN users u ON d.user_id = u.id
WHERE d.status = 'available'
AND d.latitude IS NOT NULL
AND d.longitude IS NOT NULL;

-- Função para limpar dados antigos
CREATE OR REPLACE FUNCTION cleanup_old_data()
RETURNS void AS $$
BEGIN
    -- Limpar localizações antigas (mais de 30 dias)
    DELETE FROM driver_locations 
    WHERE timestamp < NOW() - INTERVAL '30 days';
    
    -- Limpar códigos de verificação expirados
    DELETE FROM verification_codes 
    WHERE expires_at < NOW();
    
    -- Log da limpeza
    RAISE NOTICE 'Limpeza de dados antigos concluída em %', NOW();
END;
$$ LANGUAGE plpgsql;

-- Comentários para documentação
COMMENT ON TABLE users IS 'Usuários do sistema (passageiros e motoristas)';
COMMENT ON TABLE drivers IS 'Informações específicas dos motoristas';
COMMENT ON TABLE trips IS 'Corridas solicitadas e realizadas';
COMMENT ON TABLE driver_locations IS 'Histórico de localizações dos motoristas (fallback)';
COMMENT ON TABLE verification_codes IS 'Códigos de verificação SMS (backup do Redis)';

COMMENT ON COLUMN drivers.status IS 'Status do motorista: available, busy, offline';
COMMENT ON COLUMN trips.status IS 'Status da corrida: pending, accepted, in_progress, completed, cancelled';
COMMENT ON COLUMN driver_locations.timestamp IS 'Timestamp da localização para ordenação';
