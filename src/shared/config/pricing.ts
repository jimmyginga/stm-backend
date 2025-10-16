// Configuração de preços para Angola (Kwanza - KZ)
export interface PricingConfig {
  currency: string;
  basePrice: number;
  pricePerKm: number;
  pricePerMinute: number;
  minimumPrice: number;
  maximumPrice: number;
  surgeMultiplier: number;
}

// Preços base para Angola
export const ANGOLA_PRICING: PricingConfig = {
  currency: 'KZ',
  basePrice: 500.0,        // Taxa base: 500 KZ
  pricePerKm: 150.0,        // Por quilômetro: 150 KZ/km
  pricePerMinute: 25.0,     // Por minuto: 25 KZ/min
  minimumPrice: 300.0,      // Preço mínimo: 300 KZ
  maximumPrice: 5000.0,     // Preço máximo: 5000 KZ
  surgeMultiplier: 1.5      // Multiplicador em horários de pico
};

// Preços por tipo de veículo
export const VEHICLE_PRICING = {
  standard: {
    name: 'Padrão',
    multiplier: 1.0,
    description: 'Carro padrão'
  },
  comfort: {
    name: 'Conforto',
    multiplier: 1.3,
    description: 'Carro mais confortável'
  },
  premium: {
    name: 'Premium',
    multiplier: 1.8,
    description: 'Carro de luxo'
  }
};

// Preços por horário (surge pricing)
export const TIME_PRICING = {
  normal: {
    name: 'Horário Normal',
    multiplier: 1.0,
    hours: '06:00-18:00'
  },
  peak: {
    name: 'Horário de Pico',
    multiplier: 1.5,
    hours: '18:00-22:00'
  },
  night: {
    name: 'Madrugada',
    multiplier: 2.0,
    hours: '22:00-06:00'
  }
};

// Função para calcular preço baseado na configuração
export function calculatePrice(
  distance: number, 
  duration: number, 
  vehicleType: keyof typeof VEHICLE_PRICING = 'standard',
  timeMultiplier: number = 1.0
): number {
  const config = ANGOLA_PRICING;
  
  // Preço base
  let price = config.basePrice;
  
  // Adicionar por distância
  price += distance * config.pricePerKm;
  
  // Adicionar por tempo
  price += duration * config.pricePerMinute;
  
  // Aplicar multiplicador do tipo de veículo
  price *= VEHICLE_PRICING[vehicleType].multiplier;
  
  // Aplicar multiplicador de horário
  price *= timeMultiplier;
  
  // Aplicar limites
  price = Math.max(price, config.minimumPrice);
  price = Math.min(price, config.maximumPrice);
  
  return Math.round(price * 100) / 100; // Arredondar para 2 casas decimais
}

// Função para obter multiplicador de horário
export function getTimeMultiplier(): number {
  const now = new Date();
  const hour = now.getHours();
  
  if (hour >= 22 || hour < 6) {
    return TIME_PRICING.night.multiplier; // 2.0
  } else if (hour >= 18 && hour < 22) {
    return TIME_PRICING.peak.multiplier;  // 1.5
  } else {
    return TIME_PRICING.normal.multiplier; // 1.0
  }
}

// Função para formatar preço para exibição
export function formatPrice(price: number): string {
  return `${price.toFixed(2)} KZ`;
}

// Função para obter descrição do preço
export function getPriceBreakdown(
  distance: number, 
  duration: number, 
  vehicleType: keyof typeof VEHICLE_PRICING = 'standard'
): {
  basePrice: number;
  distancePrice: number;
  timePrice: number;
  vehicleMultiplier: number;
  timeMultiplier: number;
  totalPrice: number;
} {
  const config = ANGOLA_PRICING;
  const timeMultiplier = getTimeMultiplier();
  
  const basePrice = config.basePrice;
  const distancePrice = distance * config.pricePerKm;
  const timePrice = duration * config.pricePerMinute;
  const vehicleMultiplier = VEHICLE_PRICING[vehicleType].multiplier;
  
  const subtotal = basePrice + distancePrice + timePrice;
  const totalPrice = subtotal * vehicleMultiplier * timeMultiplier;
  
  return {
    basePrice,
    distancePrice,
    timePrice,
    vehicleMultiplier,
    timeMultiplier,
    totalPrice: Math.round(totalPrice * 100) / 100
  };
}
