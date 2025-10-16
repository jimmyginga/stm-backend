import { Pool } from 'pg';
import { User } from '../domain/User';
import { Driver } from '../domain/Driver';

export interface TripData {
  passengerId: string;
  origin: {
    address: string;
    latitude: number;
    longitude: number;
  };
  destination: {
    address: string;
    latitude: number;
    longitude: number;
  };
  price: number;
  status: string;
}

export class DatabaseAdapter {
  private pool: Pool;

  constructor() {
    this.pool = new Pool({
      connectionString: process.env['DATABASE_URL'],
      ssl: process.env['NODE_ENV'] === 'production' ? { rejectUnauthorized: false } : false
    });
  }

  // Métodos de usuário
  async findUserByPhone(phone: string): Promise<User | null> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM users WHERE phone = $1',
        [phone]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      console.error('Erro ao buscar usuário por telefone:', error);
      return null;
    }
  }

  async findUserByEmail(email: string): Promise<User | null> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM users WHERE email = $1',
        [email]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      console.error('Erro ao buscar usuário por email:', error);
      return null;
    }
  }

  async findUserByLogin(login: string): Promise<User | null> {
    try {
      // Buscar por telefone ou email
      const result = await this.pool.query(
        'SELECT * FROM users WHERE phone = $1 OR email = $1',
        [login]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      console.error('Erro ao buscar usuário por login:', error);
      return null;
    }
  }

  async findUserById(id: string): Promise<User | null> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM users WHERE id = $1',
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      console.error('Erro ao buscar usuário por ID:', error);
      return null;
    }
  }

  async createUser(userData: {
    name: string;
    phone?: string | undefined;
    email?: string | undefined;
    password: string;
    userType: 'passenger' | 'driver';
  }): Promise<User> {
    try {
      const result = await this.pool.query(
        `INSERT INTO users (name, phone, email, password, user_type, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
         RETURNING *`,
        [userData.name, userData.phone, userData.email, userData.password, userData.userType]
      );
      
      return result.rows[0];
    } catch (error) {
      console.error('Erro ao criar usuário:', error);
      throw error;
    }
  }

  async markPhoneAsVerified(phone: string): Promise<void> {
    try {
      await this.pool.query(
        'UPDATE users SET is_verified = true, updated_at = NOW() WHERE phone = $1',
        [phone]
      );
    } catch (error) {
      console.error('Erro ao marcar telefone como verificado:', error);
      throw error;
    }
  }

  async markEmailAsVerified(email: string): Promise<void> {
    try {
      await this.pool.query(
        'UPDATE users SET is_verified = true, updated_at = NOW() WHERE email = $1',
        [email]
      );
    } catch (error) {
      console.error('Erro ao marcar email como verificado:', error);
      throw error;
    }
  }

  // Métodos de localização com fallback
  async saveLocationHistory(driverId: string, latitude: number, longitude: number): Promise<void> {
    try {
      await this.pool.query(`
        INSERT INTO driver_locations (driver_id, latitude, longitude, timestamp)
        VALUES ($1, $2, $3, NOW())
      `, [driverId, latitude, longitude]);
    } catch (error) {
      console.error('Erro ao salvar histórico de localização:', error);
      throw error;
    }
  }

  async getNearbyDriversFromDB(latitude: number, longitude: number, radiusKm: number): Promise<Driver[]> {
    try {
      const result = await this.pool.query(`
        SELECT d.*, 
               ST_Distance(
                 ST_Point(d.longitude, d.latitude)::geography,
                 ST_Point($2, $1)::geography
               ) as distance
        FROM drivers d
        WHERE ST_DWithin(
          ST_Point(d.longitude, d.latitude)::geography,
          ST_Point($2, $1)::geography,
          $3 * 1000
        )
        AND d.status = 'available'
        ORDER BY distance
        LIMIT 20
      `, [latitude, longitude, radiusKm]);
      
      return result.rows;
    } catch (error) {
      console.error('Erro na busca geográfica do PostgreSQL:', error);
      return [];
    }
  }

  async getLastDriverLocation(driverId: string): Promise<{ latitude: number; longitude: number } | null> {
    try {
      const result = await this.pool.query(`
        SELECT latitude, longitude
        FROM driver_locations
        WHERE driver_id = $1
        ORDER BY timestamp DESC
        LIMIT 1
      `, [driverId]);
      
      return result.rows[0] || null;
    } catch (error) {
      console.error('Erro ao buscar última localização:', error);
      return null;
    }
  }

  // Métodos de limpeza
  async cleanupOldLocations(daysToKeep: number): Promise<{ deletedRows: number }> {
    try {
      const result = await this.pool.query(`
        DELETE FROM driver_locations 
        WHERE timestamp < NOW() - INTERVAL '${daysToKeep} days'
      `);
      
      return { deletedRows: result.rowCount || 0 };
    } catch (error) {
      console.error('Erro ao limpar localizações antigas:', error);
      return { deletedRows: 0 };
    }
  }

  async cleanupExpiredVerificationCodes(): Promise<{ deletedRows: number }> {
    try {
      // Limpar códigos de verificação expirados (mais de 1 hora)
      const result = await this.pool.query(`
        DELETE FROM verification_codes 
        WHERE created_at < NOW() - INTERVAL '1 hour'
      `);
      
      return { deletedRows: result.rowCount || 0 };
    } catch (error) {
      console.error('Erro ao limpar códigos de verificação:', error);
      return { deletedRows: 0 };
    }
  }

  // Métodos de motorista
  async findDriverById(id: string): Promise<Driver | null> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM drivers WHERE id = $1',
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      console.error('Erro ao buscar motorista por ID:', error);
      return null;
    }
  }

  async updateDriverLocation(driverId: string, latitude: number, longitude: number): Promise<void> {
    try {
      await this.pool.query(
        'UPDATE drivers SET latitude = $1, longitude = $2, updated_at = NOW() WHERE id = $3',
        [latitude, longitude, driverId]
      );
    } catch (error) {
      console.error('Erro ao atualizar localização do motorista:', error);
      throw error;
    }
  }

  async updateDriverStatus(driverId: string, status: string): Promise<void> {
    try {
      await this.pool.query(
        'UPDATE drivers SET status = $1, updated_at = NOW() WHERE id = $2',
        [status, driverId]
      );
    } catch (error) {
      console.error('Erro ao atualizar status do motorista:', error);
      throw error;
    }
  }

  // Métodos de corrida
  async createTrip(tripData: TripData): Promise<any> {
    try {
      const result = await this.pool.query(
        `INSERT INTO trips (passenger_id, origin_address, origin_latitude, origin_longitude,
                           destination_address, destination_latitude, destination_longitude,
                           price, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
         RETURNING *`,
        [
          tripData.passengerId,
          tripData.origin.address,
          tripData.origin.latitude,
          tripData.origin.longitude,
          tripData.destination.address,
          tripData.destination.latitude,
          tripData.destination.longitude,
          tripData.price,
          tripData.status
        ]
      );
      
      return result.rows[0];
    } catch (error) {
      console.error('Erro ao criar corrida:', error);
      throw error;
    }
  }

  async findTripById(id: string): Promise<any> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM trips WHERE id = $1',
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      console.error('Erro ao buscar corrida por ID:', error);
      return null;
    }
  }

  async updateTripStatus(tripId: string, status: string, driverId?: string): Promise<void> {
    try {
      if (driverId) {
        await this.pool.query(
          'UPDATE trips SET status = $1, driver_id = $2, updated_at = NOW() WHERE id = $3',
          [status, driverId, tripId]
        );
      } else {
        await this.pool.query(
          'UPDATE trips SET status = $1, updated_at = NOW() WHERE id = $2',
          [status, tripId]
        );
      }
    } catch (error) {
      console.error('Erro ao atualizar status da corrida:', error);
      throw error;
    }
  }

  async getTripHistory(userId: string, page: number, limit: number): Promise<{ trips: any[]; pagination: any }> {
    try {
      const offset = (page - 1) * limit;
      
      const result = await this.pool.query(
        `SELECT * FROM trips 
         WHERE passenger_id = $1 OR driver_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      );

      const countResult = await this.pool.query(
        'SELECT COUNT(*) FROM trips WHERE passenger_id = $1 OR driver_id = $1',
        [userId]
      );

      const total = parseInt(countResult.rows[0].count);
      const pages = Math.ceil(total / limit);

      return {
        trips: result.rows,
        pagination: {
          page,
          limit,
          total,
          pages
        }
      };
    } catch (error) {
      console.error('Erro ao buscar histórico de corridas:', error);
      return { trips: [], pagination: { page, limit, total: 0, pages: 0 } };
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
