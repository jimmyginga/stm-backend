export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Route {
  distance: number; // em quilômetros
  duration: number; // em minutos
}

export class GoogleMapsAdapter {
  private apiKey: string;
  private baseUrl: string;

  constructor() {
    this.apiKey = process.env['GOOGLE_MAPS_API_KEY']!;
    this.baseUrl = 'https://maps.googleapis.com/maps/api';
  }

  async geocode(address: string): Promise<Coordinates | null> {
    try {
      const response = await fetch(
        `${this.baseUrl}/geocode/json?address=${encodeURIComponent(address)}&key=${this.apiKey}`
      );
      
      const data = await response.json() as any;
      
      if (data.status === 'OK' && data.results.length > 0) {
        const location = data.results[0].geometry.location;
        return {
          latitude: location.lat,
          longitude: location.lng
        };
      }
      
      return null;
    } catch (error) {
      console.error('Erro ao geocodificar endereço:', error);
      return null;
    }
  }

  async reverseGeocode(latitude: number, longitude: number): Promise<string | null> {
    try {
      const response = await fetch(
        `${this.baseUrl}/geocode/json?latlng=${latitude},${longitude}&key=${this.apiKey}`
      );
      
      const data = await response.json() as any;
      
      if (data.status === 'OK' && data.results.length > 0) {
        return data.results[0].formatted_address;
      }
      
      return null;
    } catch (error) {
      console.error('Erro ao fazer geocodificação reversa:', error);
      return null;
    }
  }

  async getRoute(origin: Coordinates, destination: Coordinates): Promise<Route | null> {
    try {
      const response = await fetch(
        `${this.baseUrl}/directions/json?origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}&key=${this.apiKey}`
      );
      
      const data = await response.json() as any;
      
      if (data.status === 'OK' && data.routes.length > 0) {
        const route = data.routes[0].legs[0];
        return {
          distance: route.distance.value / 1000, // Converter metros para quilômetros
          duration: route.duration.value / 60 // Converter segundos para minutos
        };
      }
      
      return null;
    } catch (error) {
      console.error('Erro ao calcular rota:', error);
      return null;
    }
  }

  async getDistanceMatrix(origins: Coordinates[], destinations: Coordinates[]): Promise<any> {
    try {
      const originsStr = origins.map(coord => `${coord.latitude},${coord.longitude}`).join('|');
      const destinationsStr = destinations.map(coord => `${coord.latitude},${coord.longitude}`).join('|');
      
      const response = await fetch(
        `${this.baseUrl}/distancematrix/json?origins=${originsStr}&destinations=${destinationsStr}&key=${this.apiKey}`
      );
      
      const data = await response.json() as any;
      
      if (data.status === 'OK') {
        return data.rows;
      }
      
      return null;
    } catch (error) {
      console.error('Erro ao calcular matriz de distância:', error);
      return null;
    }
  }

  async getPlaceDetails(placeId: string): Promise<any> {
    try {
      const response = await fetch(
        `${this.baseUrl}/place/details/json?place_id=${placeId}&key=${this.apiKey}`
      );
      
      const data = await response.json() as any;
      
      if (data.status === 'OK') {
        return data.result;
      }
      
      return null;
    } catch (error) {
      console.error('Erro ao buscar detalhes do local:', error);
      return null;
    }
  }

  async searchPlaces(query: string, location?: Coordinates, radius?: number): Promise<any[]> {
    try {
      let url = `${this.baseUrl}/place/textsearch/json?query=${encodeURIComponent(query)}&key=${this.apiKey}`;
      
      if (location && radius) {
        url += `&location=${location.latitude},${location.longitude}&radius=${radius}`;
      }
      
      const response = await fetch(url);
      const data = await response.json() as any;
      
      if (data.status === 'OK') {
        return data.results;
      }
      
      return [];
    } catch (error) {
      console.error('Erro ao buscar lugares:', error);
      return [];
    }
  }
}
