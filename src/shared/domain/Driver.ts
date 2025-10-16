export interface Driver {
  id: string;
  name: string;
  phone: string;
  status: 'available' | 'busy' | 'offline';
  latitude: number;
  longitude: number;
  rating: number;
  totalTrips: number;
  createdAt: Date;
  updatedAt: Date;
  distance?: number; // Distância em km (opcional, usado em buscas)
}

export class DriverEntity {
  private _id: string;
  private _name: string;
  private _phone: string;
  private _status: 'available' | 'busy' | 'offline';
  private _latitude: number;
  private _longitude: number;
  private _rating: number;
  private _totalTrips: number;
  private _createdAt: Date;
  private _updatedAt: Date;

  constructor(data: Driver) {
    this._id = data.id;
    this._name = data.name;
    this._phone = data.phone;
    this._status = data.status;
    this._latitude = data.latitude;
    this._longitude = data.longitude;
    this._rating = data.rating;
    this._totalTrips = data.totalTrips;
    this._createdAt = data.createdAt;
    this._updatedAt = data.updatedAt;
  }

  // Getters
  get id(): string {
    return this._id;
  }

  get name(): string {
    return this._name;
  }

  get phone(): string {
    return this._phone;
  }

  get status(): 'available' | 'busy' | 'offline' {
    return this._status;
  }

  get latitude(): number {
    return this._latitude;
  }

  get longitude(): number {
    return this._longitude;
  }

  get rating(): number {
    return this._rating;
  }

  get totalTrips(): number {
    return this._totalTrips;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  // Métodos de negócio
  public isAvailable(): boolean {
    return this._status === 'available';
  }

  public isBusy(): boolean {
    return this._status === 'busy';
  }

  public isOffline(): boolean {
    return this._status === 'offline';
  }

  public canAcceptTrip(): boolean {
    return this._status === 'available';
  }

  public updateLocation(latitude: number, longitude: number): void {
    if (latitude < -90 || latitude > 90) {
      throw new Error('Latitude deve estar entre -90 e 90');
    }
    if (longitude < -180 || longitude > 180) {
      throw new Error('Longitude deve estar entre -180 e 180');
    }
    
    this._latitude = latitude;
    this._longitude = longitude;
    this._updatedAt = new Date();
  }

  public updateStatus(status: 'available' | 'busy' | 'offline'): void {
    this._status = status;
    this._updatedAt = new Date();
  }

  public goOnline(): void {
    this._status = 'available';
    this._updatedAt = new Date();
  }

  public goOffline(): void {
    this._status = 'offline';
    this._updatedAt = new Date();
  }

  public startTrip(): void {
    if (this._status !== 'available') {
      throw new Error('Motorista não está disponível para iniciar uma corrida');
    }
    this._status = 'busy';
    this._updatedAt = new Date();
  }

  public completeTrip(): void {
    if (this._status !== 'busy') {
      throw new Error('Motorista não está em uma corrida');
    }
    this._status = 'available';
    this._totalTrips += 1;
    this._updatedAt = new Date();
  }

  public updateRating(newRating: number): void {
    if (newRating < 1 || newRating > 5) {
      throw new Error('Avaliação deve estar entre 1 e 5');
    }
    
    // Calcular média ponderada
    const totalRating = this._rating * this._totalTrips;
    this._rating = (totalRating + newRating) / (this._totalTrips + 1);
    this._updatedAt = new Date();
  }

  public getDistanceFrom(latitude: number, longitude: number): number {
    // Fórmula de Haversine para calcular distância entre dois pontos
    const R = 6371; // Raio da Terra em quilômetros
    const dLat = this.toRadians(latitude - this._latitude);
    const dLon = this.toRadians(longitude - this._longitude);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(this.toRadians(this._latitude)) * Math.cos(this.toRadians(latitude)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    return distance;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  public isNearby(latitude: number, longitude: number, radiusKm: number): boolean {
    return this.getDistanceFrom(latitude, longitude) <= radiusKm;
  }

  public toJSON(): Driver {
    return {
      id: this._id,
      name: this._name,
      phone: this._phone,
      status: this._status,
      latitude: this._latitude,
      longitude: this._longitude,
      rating: this._rating,
      totalTrips: this._totalTrips,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt
    };
  }

  public static create(data: Omit<Driver, 'id' | 'createdAt' | 'updatedAt'>): DriverEntity {
    const now = new Date();
    const driver = new DriverEntity({
      ...data,
      id: '', // Será definido pelo banco de dados
      createdAt: now,
      updatedAt: now
    });

    return driver;
  }
}
