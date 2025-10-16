# STM - App de Taxi Backend

Backend para aplicativo de taxi desenvolvido com Node.js, TypeScript, Express e Socket.IO.

## 🏗️ Arquitetura

O projeto segue os princípios da **Clean Architecture** com separação clara de responsabilidades:

```
src/
├── modules/                  # Módulos de Negócio (Contextos de Domínio)
│   ├── auth/                 # Autenticação, Login, Registro, JWT, SMS
│   ├── driver/               # Status, Disponibilidade, Rastreamento
│   └── trip/                 # Pedidos, Aceite, Preço, Finalização
├── shared/                   # Camadas de Infraestrutura e Código Comum
│   ├── adapters/             # Portas de Saída: Interfaces para o Mundo Exterior
│   │   ├── DatabaseAdapter.ts    # PostgreSQL (CRUD, ORM)
│   │   ├── RedisAdapter.ts        # Upstash Redis (GEOADD, Cache, SMS)
│   │   ├── GoogleMapsAdapter.ts   # Google Maps Platform (Rotas, Geocoding)
│   │   └── TwilioAdapter.ts       # Twilio (Envio de SMS)
│   ├── middleware/           # Funções de Interceptação
│   │   ├── ensureAuthenticated.ts # Validação JWT
│   │   └── errorHandler.ts       # Captura de erros globais
│   └── domain/               # Entidades Puras
│       ├── User.ts           # Entidade de Usuário/Passageiro
│       └── Driver.ts          # Entidade de Motorista
├── config/                   # Configurações Globais
│   └── index.ts              # Variáveis de ambiente
├── app.ts                    # Configuração Express e Middlewares
└── server.ts                 # Socket.IO e Servidor HTTP
```

## 🚀 Tecnologias

- **Node.js** - Runtime JavaScript
- **TypeScript** - Superset tipado do JavaScript
- **Express** - Framework web para Node.js
- **Socket.IO** - Comunicação em tempo real
- **PostgreSQL** - Banco de dados relacional
- **Redis** - Cache e geolocalização
- **Google Maps API** - Rotas e geocodificação
- **Twilio** - Envio de SMS
- **JWT** - Autenticação
- **bcrypt** - Hash de senhas

## 📦 Instalação

1. Clone o repositório:
```bash
git clone <repository-url>
cd stm-backend
```

2. Instale as dependências:
```bash
pnpm install
```

3. Configure as variáveis de ambiente:
```bash
cp .env.example .env
# Edite o arquivo .env com suas configurações
```

4. Execute o projeto em desenvolvimento:
```bash
pnpm dev
```

## 🔧 Configuração

### Variáveis de Ambiente

Crie um arquivo `.env` baseado no `.env.example`:

```env
# Servidor
NODE_ENV=development
PORT=3000
FRONTEND_URL=http://localhost:3000

# Banco de Dados
DATABASE_URL=postgresql://username:password@localhost:5432/stm_taxi_db

# Redis
REDIS_URL=redis://default:password@localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key

# Google Maps
GOOGLE_MAPS_API_KEY=your-google-maps-api-key

# Twilio
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=+1234567890
```

### Banco de Dados

Execute as migrações SQL para criar as tabelas necessárias:

```sql
-- Tabela de usuários
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    user_type VARCHAR(20) NOT NULL CHECK (user_type IN ('passenger', 'driver')),
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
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
```

## 🛠️ Scripts Disponíveis

```bash
# Desenvolvimento
pnpm dev                 # Executa com hot reload

# Produção
pnpm build              # Compila TypeScript
pnpm start              # Executa versão compilada

# Testes
pnpm test               # Executa testes
pnpm test:watch         # Executa testes em modo watch

# Linting
pnpm lint               # Verifica código
pnpm lint:fix           # Corrige problemas de lint
```

## 📡 API Endpoints

### Autenticação (`/api/auth`)
- `POST /login` - Login de usuário
- `POST /register` - Registro de usuário
- `POST /send-sms` - Enviar código SMS
- `POST /verify-sms` - Verificar código SMS

### Motorista (`/api/driver`)
- `POST /location` - Atualizar localização
- `PUT /status` - Atualizar status
- `GET /status` - Obter status do motorista
- `GET /nearby` - Buscar motoristas próximos

### Corridas (`/api/trips`)
- `POST /estimate` - Estimar preço da corrida
- `POST /request` - Solicitar corrida
- `POST /accept` - Aceitar corrida
- `POST /start` - Iniciar corrida
- `POST /complete` - Finalizar corrida
- `GET /:tripId/status` - Status da corrida
- `GET /history` - Histórico de corridas

## 🔌 Socket.IO Events

### Cliente → Servidor
- `driver:location` - Motorista atualiza localização
- `passenger:request-trip` - Passageiro solicita corrida
- `driver:accept-trip` - Motorista aceita corrida
- `trip:update-status` - Atualizar status da corrida

### Servidor → Cliente
- `trip:new-request` - Nova solicitação de corrida
- `trip:accepted` - Corrida aceita
- `trip:status-updated` - Status da corrida atualizado

## 🧪 Testes

```bash
# Executar todos os testes
pnpm test

# Executar testes em modo watch
pnpm test:watch

# Executar testes com coverage
pnpm test --coverage
```

## 📝 Linting e Formatação

```bash
# Verificar problemas de lint
pnpm lint

# Corrigir problemas automaticamente
pnpm lint:fix
```

## 🚀 Deploy

### Build para Produção

```bash
# Compilar TypeScript
pnpm build

# Executar em produção
NODE_ENV=production pnpm start
```

### Docker (Opcional)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

## 📚 Documentação Adicional

- [Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html)
- [Express.js](https://expressjs.com/)
- [Socket.IO](https://socket.io/)
- [TypeScript](https://www.typescriptlang.org/)
- [PostgreSQL](https://www.postgresql.org/)
- [Redis](https://redis.io/)

## 🤝 Contribuição

1. Fork o projeto
2. Crie uma branch para sua feature (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add some AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

## 📄 Licença

Este projeto está sob a licença ISC. Veja o arquivo `LICENSE` para mais detalhes.

## 👥 Equipe

- **STM Team** - Desenvolvimento e manutenção

## 📞 Suporte

Para suporte, entre em contato através de:
- Email: suporte@stm.com
- Issues: [GitHub Issues](https://github.com/stm/taxi-backend/issues)
